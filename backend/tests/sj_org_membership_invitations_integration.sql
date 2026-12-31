-- Invitation lifecycle, account-email binding and organization role hierarchy tests.
-- Run after migrations 001 through 008.
\set ON_ERROR_STOP on
begin;

insert into auth.users(id,email,email_confirmed_at) values
 ('33333333-3333-4333-8333-333333333333','tech-three@example.invalid',now()),
 ('44444444-4444-4444-8444-444444444444','viewer-four@example.invalid',now())
on conflict (id) do update set email=excluded.email,email_confirmed_at=excluded.email_confirmed_at;

set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select set_config('sj.test_org_id',public.sj_create_organization('Membership Invitation Test')::text,true);

-- Owner invites a second administrator. The raw token is returned once and never stored.
select set_config(
  'sj.test_admin_invite',
  public.sj_create_org_invitation(
    current_setting('sj.test_org_id')::uuid,
    'OWNER-TWO@example.invalid',
    'admin'
  )::text,
  true
);
select set_config('sj.test_admin_token',
  (current_setting('sj.test_admin_invite')::jsonb->>'token'),true);
select set_config('sj.test_admin_invitation_id',
  (current_setting('sj.test_admin_invite')::jsonb->>'invitation_id'),true);

do $sj$
begin
  if (select count(*) from public.sj_list_org_invitations(current_setting('sj.test_org_id')::uuid)) <> 1 then
    raise exception 'owner cannot list pending invitations';
  end if;
end;
$sj$;

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
select public.sj_accept_org_invitation(current_setting('sj.test_admin_token'));

do $sj$
begin
  if not exists (
    select 1 from public.sj_organization_members
     where organization_id=current_setting('sj.test_org_id')::uuid
       and user_id=auth.uid() and role='admin'
  ) then raise exception 'matching account did not receive invited admin role'; end if;

  if (select count(*) from public.sj_list_org_members(current_setting('sj.test_org_id')::uuid)) <> 2 then
    raise exception 'admin member directory did not return owner and admin';
  end if;
  if not exists (
    select 1 from public.sj_list_org_members(current_setting('sj.test_org_id')::uuid)
     where member_user_id=auth.uid() and member_email='owner-two@example.invalid' and member_role='admin'
  ) then raise exception 'member directory returned incorrect account identity or role'; end if;

  begin
    perform public.sj_create_org_invitation(
      current_setting('sj.test_org_id')::uuid,'other-admin@example.invalid','admin'
    );
    raise exception 'admin was able to invite another admin';
  exception when insufficient_privilege then null;
  end;

  begin
    perform public.sj_remove_org_member(
      current_setting('sj.test_org_id')::uuid,
      '11111111-1111-4111-8111-111111111111'
    );
    raise exception 'admin was able to remove the owner';
  exception when insufficient_privilege then null;
  end;
end;
$sj$;

-- An admin may invite a technician, but the invitation is bound to the exact account email.
select set_config(
  'sj.test_tech_invite',
  public.sj_create_org_invitation(
    current_setting('sj.test_org_id')::uuid,'tech-three@example.invalid','technician'
  )::text,
  true
);
select set_config('sj.test_tech_token',
  (current_setting('sj.test_tech_invite')::jsonb->>'token'),true);

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
do $sj$
begin
  begin
    perform public.sj_accept_org_invitation(current_setting('sj.test_tech_token'));
    raise exception 'invitation was accepted by an account with a different email';
  exception when insufficient_privilege then null;
  end;
end;
$sj$;

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',true);
select public.sj_accept_org_invitation(current_setting('sj.test_tech_token'));

do $sj$
begin
  begin
    perform public.sj_list_org_members(current_setting('sj.test_org_id')::uuid);
    raise exception 'technician was able to enumerate organization member emails';
  exception when insufficient_privilege then null;
  end;
end;
$sj$;

do $sj$
begin
  begin
    perform public.sj_create_org_invitation(
      current_setting('sj.test_org_id')::uuid,'another-tech@example.invalid','technician'
    );
    raise exception 'technician was able to invite a new member';
  exception when insufficient_privilege then null;
  end;
end;
$sj$;

-- Owner revokes an outstanding invitation; revoked tokens must never be accepted.
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select set_config(
  'sj.test_viewer_invite',
  public.sj_create_org_invitation(
    current_setting('sj.test_org_id')::uuid,'viewer-four@example.invalid','viewer'
  )::text,
  true
);
select public.sj_revoke_org_invitation(
  (current_setting('sj.test_viewer_invite')::jsonb->>'invitation_id')::uuid
);

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
do $sj$
begin
  begin
    perform public.sj_accept_org_invitation(
      current_setting('sj.test_viewer_invite')::jsonb->>'token'
    );
    raise exception 'revoked invitation was accepted';
  exception when invalid_parameter_value then null;
  end;
end;
$sj$;

-- A fresh invitation can be issued after revocation and accepted exactly once.
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select set_config(
  'sj.test_viewer_invite_2',
  public.sj_create_org_invitation(
    current_setting('sj.test_org_id')::uuid,'viewer-four@example.invalid','viewer'
  )::text,
  true
);
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
select public.sj_accept_org_invitation(
  current_setting('sj.test_viewer_invite_2')::jsonb->>'token'
);

-- Admins may assign operational roles but cannot grant or alter administrator roles.
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $sj$
begin
  begin
    perform public.sj_set_org_member_role(
      current_setting('sj.test_org_id')::uuid,
      '44444444-4444-4444-8444-444444444444',
      'admin'
    );
    raise exception 'admin was able to grant admin role';
  exception when insufficient_privilege then null;
  end;
end;
$sj$;
select public.sj_set_org_member_role(
  current_setting('sj.test_org_id')::uuid,
  '44444444-4444-4444-8444-444444444444',
  'fleet_manager'
);

-- Only the owner may promote a member to admin or change an existing admin.
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select public.sj_set_org_member_role(
  current_setting('sj.test_org_id')::uuid,
  '44444444-4444-4444-8444-444444444444',
  'admin'
);
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $sj$
begin
  begin
    perform public.sj_set_org_member_role(
      current_setting('sj.test_org_id')::uuid,
      '44444444-4444-4444-8444-444444444444',
      'viewer'
    );
    raise exception 'admin was able to change another admin role';
  exception when insufficient_privilege then null;
  end;
end;
$sj$;

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select public.sj_set_org_member_role(
  current_setting('sj.test_org_id')::uuid,
  '44444444-4444-4444-8444-444444444444',
  'viewer'
);

do $sj$
begin
  if (select count(*) from public.sj_organization_members
       where organization_id=current_setting('sj.test_org_id')::uuid) <> 4 then
    raise exception 'expected owner, admin, technician and viewer memberships';
  end if;
  begin
    perform public.sj_accept_org_invitation(
      current_setting('sj.test_viewer_invite_2')::jsonb->>'token'
    );
    raise exception 'single-use invitation was accepted twice';
  exception when invalid_parameter_value then null;
  end;
end;
$sj$;

-- Owner can remove a technician; the owner membership itself is protected.
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select public.sj_remove_org_member(
  current_setting('sj.test_org_id')::uuid,
  '33333333-3333-4333-8333-333333333333'
);
do $sj$
begin
  if exists (select 1 from public.sj_organization_members
    where organization_id=current_setting('sj.test_org_id')::uuid
      and user_id='33333333-3333-4333-8333-333333333333') then
    raise exception 'removed technician still has organization access';
  end if;
  begin
    perform public.sj_remove_org_member(
      current_setting('sj.test_org_id')::uuid,
      '11111111-1111-4111-8111-111111111111'
    );
    raise exception 'owner membership was removable';
  exception when insufficient_privilege then null;
  end;
end;
$sj$;

reset role;
rollback;
