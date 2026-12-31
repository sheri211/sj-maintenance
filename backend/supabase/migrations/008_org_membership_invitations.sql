-- Secure organization invitations and membership administration.
-- Invitations store only a SHA-256 token digest; raw tokens are returned once to the
-- authenticated owner/admin caller for delivery by a trusted email service.
begin;

create table if not exists public.sj_organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.sj_organizations(id) on delete cascade,
  invited_email text not null,
  role text not null,
  token_hash bytea not null unique,
  invited_by uuid not null references auth.users(id) on delete restrict,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint sj_org_invitations_email_normalized check (
    invited_email = lower(btrim(invited_email))
    and invited_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ),
  constraint sj_org_invitations_role check (role in ('admin','technician','fleet_manager','viewer')),
  constraint sj_org_invitations_expiry check (expires_at > created_at),
  constraint sj_org_invitations_terminal_state check (not (accepted_at is not null and revoked_at is not null))
);

create unique index if not exists sj_org_invitations_one_pending_email
  on public.sj_organization_invitations(organization_id, invited_email)
  where accepted_at is null and revoked_at is null;
create index if not exists sj_org_invitations_expiry_idx
  on public.sj_organization_invitations(expires_at)
  where accepted_at is null and revoked_at is null;

alter table public.sj_organization_invitations enable row level security;
revoke all on public.sj_organization_invitations from anon, authenticated;
grant all on public.sj_organization_invitations to service_role;

create or replace function public.sj_create_org_invitation(
  target_organization_id uuid,
  invited_email text,
  requested_role text,
  validity interval default interval '7 days'
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, extensions, auth, pg_temp
as $sj$
declare
  actor_id uuid := auth.uid();
  clean_email text := lower(btrim(coalesce(invited_email,'')));
  clean_role text := lower(btrim(coalesce(requested_role,'')));
  raw_token text;
  invitation_id uuid;
  invitation_expiry timestamptz;
begin
  if actor_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if not public.sj_has_org_role(target_organization_id, array['owner','admin']) then
    raise exception 'organization administrator access required' using errcode = '42501';
  end if;
  if clean_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'a valid invitation email is required' using errcode = '22023';
  end if;
  if clean_role not in ('admin','technician','fleet_manager','viewer') then
    raise exception 'unsupported organization role' using errcode = '22023';
  end if;
  if clean_role = 'admin'
     and not public.sj_has_org_role(target_organization_id, array['owner']) then
    raise exception 'only the organization owner may invite an admin' using errcode = '42501';
  end if;
  if validity is null or validity < interval '1 hour' or validity > interval '30 days' then
    raise exception 'invitation validity must be between 1 hour and 30 days' using errcode = '22023';
  end if;
  if exists (
    select 1
    from public.sj_organization_members m
    join auth.users u on u.id = m.user_id
    where m.organization_id = target_organization_id
      and lower(u.email) = clean_email
  ) then
    raise exception 'this account is already an organization member' using errcode = '23505';
  end if;

  update public.sj_organization_invitations as existing_invitation
     set revoked_at = now()
   where existing_invitation.organization_id = target_organization_id
     and existing_invitation.invited_email = clean_email
     and existing_invitation.accepted_at is null
     and existing_invitation.revoked_at is null;

  raw_token := encode(gen_random_bytes(32), 'hex');
  invitation_expiry := now() + validity;
  insert into public.sj_organization_invitations(
    organization_id, invited_email, role, token_hash, invited_by, expires_at
  ) values (
    target_organization_id, clean_email, clean_role,
    digest(raw_token, 'sha256'), actor_id, invitation_expiry
  ) returning id into invitation_id;
  insert into public.sj_audit_events(actor_user_id,organization_id,action,resource_type,resource_id,result,redacted_metadata)
  values(actor_id,target_organization_id,'organization.invitation_created','organization_invitation',
    invitation_id::text,'success',jsonb_build_object('email',clean_email,'role',clean_role,'expires_at',invitation_expiry));
  return jsonb_build_object('invitation_id', invitation_id, 'token', raw_token,
    'email', clean_email, 'role', clean_role, 'expires_at', invitation_expiry);
end;
$sj$;

create or replace function public.sj_accept_org_invitation(invitation_token text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, extensions, auth, pg_temp
as $sj$
declare
  actor_id uuid := auth.uid();
  account_email text;
  email_confirmed_at timestamptz;
  invitation public.sj_organization_invitations%rowtype;
begin
  if actor_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if invitation_token is null or invitation_token !~ '^[a-f0-9]{64}$' then
    raise exception 'invalid or expired invitation' using errcode = '22023';
  end if;
  select lower(btrim(email)), auth.users.email_confirmed_at
    into account_email, email_confirmed_at
    from auth.users where id = actor_id;
  if account_email is null or account_email = '' or email_confirmed_at is null then
    raise exception 'a confirmed account email is required' using errcode = '42501';
  end if;

  select * into invitation
    from public.sj_organization_invitations
   where token_hash = digest(invitation_token, 'sha256')
   for update;
  if not found or invitation.accepted_at is not null or invitation.revoked_at is not null
     or invitation.expires_at <= now() then
    raise exception 'invalid or expired invitation' using errcode = '22023';
  end if;
  if invitation.invited_email <> account_email then
    raise exception 'invitation email does not match the signed-in account' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.sj_organization_members
     where organization_id = invitation.organization_id and user_id = actor_id
  ) then
    raise exception 'account is already an organization member' using errcode = '23505';
  end if;

  insert into public.sj_organization_members(organization_id,user_id,role,added_by)
  values(invitation.organization_id,actor_id,invitation.role,invitation.invited_by);
  update public.sj_organization_invitations
     set accepted_at = now()
   where id = invitation.id;
  insert into public.sj_audit_events(actor_user_id,organization_id,action,resource_type,resource_id,result,redacted_metadata)
  values(actor_id,invitation.organization_id,'organization.invitation_accepted','organization_member',
    actor_id::text,'success',jsonb_build_object('role',invitation.role,'invited_by',invitation.invited_by));
  return invitation.organization_id;
end;
$sj$;

create or replace function public.sj_revoke_org_invitation(invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $sj$
declare
  actor_id uuid := auth.uid();
  invitation public.sj_organization_invitations%rowtype;
begin
  if actor_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  select * into invitation from public.sj_organization_invitations
   where id = invitation_id for update;
  if not found or invitation.accepted_at is not null or invitation.revoked_at is not null then
    raise exception 'pending invitation not found' using errcode = 'P0002';
  end if;
  if not public.sj_has_org_role(invitation.organization_id, array['owner','admin']) then
    raise exception 'organization administrator access required' using errcode = '42501';
  end if;
  if invitation.role = 'admin'
     and not public.sj_has_org_role(invitation.organization_id, array['owner']) then
    raise exception 'only the organization owner may revoke an admin invitation' using errcode = '42501';
  end if;
  update public.sj_organization_invitations set revoked_at = now() where id = invitation.id;
  insert into public.sj_audit_events(actor_user_id,organization_id,action,resource_type,resource_id,result,redacted_metadata)
  values(actor_id,invitation.organization_id,'organization.invitation_revoked','organization_invitation',
    invitation.id::text,'success',jsonb_build_object('role',invitation.role));
end;
$sj$;

create or replace function public.sj_set_org_member_role(
  target_organization_id uuid,
  target_user_id uuid,
  requested_role text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $sj$
declare
  actor_role text;
  previous_role text;
  clean_role text := lower(btrim(coalesce(requested_role,'')));
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  select role into actor_role from public.sj_organization_members
   where organization_id = target_organization_id and user_id = auth.uid();
  if actor_role is null or actor_role not in ('owner','admin') then
    raise exception 'organization administrator access required' using errcode = '42501';
  end if;
  if clean_role not in ('admin','technician','fleet_manager','viewer') then
    raise exception 'unsupported organization role' using errcode = '22023';
  end if;
  select role into previous_role from public.sj_organization_members
   where organization_id = target_organization_id and user_id = target_user_id
   for update;
  if previous_role is null then
    raise exception 'organization member not found' using errcode = 'P0002';
  end if;
  if previous_role = 'owner' then
    raise exception 'owner role requires a separate audited ownership transfer' using errcode = '42501';
  end if;
  if actor_role = 'admin' and (previous_role = 'admin' or clean_role = 'admin') then
    raise exception 'only the organization owner may grant or change admin role' using errcode = '42501';
  end if;
  update public.sj_organization_members
     set role = clean_role
   where organization_id = target_organization_id and user_id = target_user_id;
  insert into public.sj_audit_events(actor_user_id,organization_id,action,resource_type,resource_id,result,redacted_metadata)
  values(auth.uid(),target_organization_id,'organization.member_role_changed','organization_member',
    target_user_id::text,'success',jsonb_build_object('previous_role',previous_role,'new_role',clean_role));
end;
$sj$;

create or replace function public.sj_remove_org_member(
  target_organization_id uuid,
  target_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $sj$
declare
  actor_id uuid := auth.uid();
  actor_role text;
  target_role text;
begin
  if actor_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  select role into actor_role from public.sj_organization_members
   where organization_id = target_organization_id and user_id = actor_id;
  if actor_role is null or actor_role not in ('owner','admin') then
    raise exception 'organization administrator access required' using errcode = '42501';
  end if;
  select role into target_role from public.sj_organization_members
   where organization_id = target_organization_id and user_id = target_user_id
   for update;
  if target_role is null then
    raise exception 'organization member not found' using errcode = 'P0002';
  end if;
  if target_role = 'owner' then
    raise exception 'owner membership cannot be removed; use an audited ownership transfer' using errcode = '42501';
  end if;
  if actor_role = 'admin' and target_role = 'admin' then
    raise exception 'admins cannot remove another admin' using errcode = '42501';
  end if;
  delete from public.sj_organization_members
   where organization_id = target_organization_id and user_id = target_user_id;
  insert into public.sj_audit_events(actor_user_id,organization_id,action,resource_type,resource_id,result,redacted_metadata)
  values(actor_id,target_organization_id,'organization.member_removed','organization_member',
    target_user_id::text,'success',jsonb_build_object('previous_role',target_role));
end;
$sj$;

revoke all on function public.sj_create_org_invitation(uuid,text,text,interval) from public, anon;
revoke all on function public.sj_accept_org_invitation(text) from public, anon;
revoke all on function public.sj_revoke_org_invitation(uuid) from public, anon;
revoke all on function public.sj_remove_org_member(uuid,uuid) from public, anon;
revoke all on function public.sj_set_org_member_role(uuid,uuid,text) from public, anon;
grant execute on function public.sj_create_org_invitation(uuid,text,text,interval) to authenticated;
grant execute on function public.sj_accept_org_invitation(text) to authenticated;
grant execute on function public.sj_revoke_org_invitation(uuid) to authenticated;
grant execute on function public.sj_remove_org_member(uuid,uuid) to authenticated;
grant execute on function public.sj_set_org_member_role(uuid,uuid,text) to authenticated;

create or replace function public.sj_list_org_invitations(target_organization_id uuid)
returns table (
  invitation_id uuid,
  invited_email text,
  invited_role text,
  invited_by uuid,
  expires_at timestamptz,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $sj$
begin
  if auth.uid() is null or not public.sj_has_org_role(target_organization_id, array['owner','admin']) then
    raise exception 'organization administrator access required' using errcode = '42501';
  end if;
  return query
    select i.id, i.invited_email, i.role, i.invited_by, i.expires_at, i.created_at
      from public.sj_organization_invitations i
     where i.organization_id = target_organization_id
       and i.accepted_at is null and i.revoked_at is null
     order by i.created_at desc;
end;
$sj$;

revoke all on function public.sj_list_org_invitations(uuid) from public, anon;
grant execute on function public.sj_list_org_invitations(uuid) to authenticated;

comment on table public.sj_organization_invitations is
  'Pending organization invitations; only a SHA-256 token digest is stored and clients have no direct table access.';
comment on function public.sj_accept_org_invitation(text) is
  'Accepts a single-use invitation only when the authenticated account email matches the invited address.';
comment on function public.sj_remove_org_member(uuid,uuid) is
  'Owner/admin membership removal with admin hierarchy checks; owner removal requires a separate audited transfer flow.';

commit;
