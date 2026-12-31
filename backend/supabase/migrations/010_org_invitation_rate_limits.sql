-- Persistent invitation quotas. The BEFORE INSERT trigger protects every invitation
-- creation path, including the authenticated RPC, rather than relying on client throttling.
begin;

create table if not exists public.sj_org_invitation_rate_limits (
  organization_id uuid not null references public.sj_organizations(id) on delete cascade,
  scope_key text not null,
  window_start timestamptz not null,
  request_count integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (organization_id, scope_key, window_start),
  constraint sj_org_invitation_rate_scope check (
    scope_key = 'organization' or scope_key ~ '^actor:[0-9a-f-]{36}$'
  ),
  constraint sj_org_invitation_rate_count check (request_count > 0)
);

create index if not exists sj_org_invitation_rate_cleanup_idx
  on public.sj_org_invitation_rate_limits(window_start);

alter table public.sj_org_invitation_rate_limits enable row level security;
revoke all on public.sj_org_invitation_rate_limits from public, anon, authenticated;
grant all on public.sj_org_invitation_rate_limits to service_role;

create or replace function public.sj_enforce_org_invitation_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $sj$
declare
  actor_id uuid := auth.uid();
  hour_bucket timestamptz := date_trunc('hour', clock_timestamp());
  actor_count integer;
  organization_count integer;
begin
  if actor_id is null then
    raise exception 'authenticated invitation actor required' using errcode = '28000';
  end if;
  if not public.sj_has_org_role(new.organization_id, array['owner','admin']) then
    raise exception 'organization administrator access required' using errcode = '42501';
  end if;

  insert into public.sj_org_invitation_rate_limits(
    organization_id, scope_key, window_start, request_count, updated_at
  ) values (
    new.organization_id, 'actor:' || actor_id::text, hour_bucket, 1, now()
  )
  on conflict (organization_id, scope_key, window_start)
  do update set request_count = public.sj_org_invitation_rate_limits.request_count + 1,
                updated_at = now()
  returning request_count into actor_count;

  if actor_count > 10 then
    raise exception 'invitation sender hourly limit exceeded' using errcode = '54000';
  end if;

  insert into public.sj_org_invitation_rate_limits(
    organization_id, scope_key, window_start, request_count, updated_at
  ) values (
    new.organization_id, 'organization', hour_bucket, 1, now()
  )
  on conflict (organization_id, scope_key, window_start)
  do update set request_count = public.sj_org_invitation_rate_limits.request_count + 1,
                updated_at = now()
  returning request_count into organization_count;

  if organization_count > 50 then
    raise exception 'organization invitation hourly limit exceeded' using errcode = '54000';
  end if;

  -- Opportunistic bounded retention; no scheduled extension or external cron is required.
  delete from public.sj_org_invitation_rate_limits
   where window_start < hour_bucket - interval '48 hours';

  return new;
end;
$sj$;

revoke all on function public.sj_enforce_org_invitation_rate_limit() from public, anon, authenticated;

drop trigger if exists sj_org_invitation_rate_limit_guard on public.sj_organization_invitations;
create trigger sj_org_invitation_rate_limit_guard
before insert on public.sj_organization_invitations
for each row execute function public.sj_enforce_org_invitation_rate_limit();

comment on table public.sj_org_invitation_rate_limits is
  'Private hourly invitation counters: max 10 per owner/admin and 50 per organization. Client roles cannot read or modify counters.';
comment on function public.sj_enforce_org_invitation_rate_limit() is
  'Database-enforced invitation quotas. Runs on every invitation insert so clients cannot bypass the limits.';

commit;
