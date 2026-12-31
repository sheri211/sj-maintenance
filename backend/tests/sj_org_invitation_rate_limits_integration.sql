-- Persistent sender quota regression test. Run after migrations 001 through 010.
\set ON_ERROR_STOP on
begin;

insert into auth.users(id,email,email_confirmed_at)
values ('55555555-5555-4555-8555-555555555555','quota-owner@example.invalid',now())
on conflict (id) do update set email=excluded.email,email_confirmed_at=excluded.email_confirmed_at;

set role authenticated;
select set_config('request.jwt.claim.sub','55555555-5555-4555-8555-555555555555',true);
select set_config('sj.rate_limit_org_id',
  public.sj_create_organization('Invitation Rate Limit Test')::text,true);

do $sj$
declare
  attempt integer;
begin
  for attempt in 1..10 loop
    perform public.sj_create_org_invitation(
      current_setting('sj.rate_limit_org_id')::uuid,
      'quota-' || attempt::text || '@example.invalid',
      'viewer'
    );
  end loop;

  begin
    perform public.sj_create_org_invitation(
      current_setting('sj.rate_limit_org_id')::uuid,
      'quota-11@example.invalid',
      'viewer'
    );
    raise exception 'eleventh invitation in one hour was not rate limited';
  exception when program_limit_exceeded then
    null;
  end;
end;
$sj$;

reset role;
do $sj$
begin
  if (select count(*) from public.sj_organization_invitations
      where organization_id=current_setting('sj.rate_limit_org_id')::uuid) <> 10 then
    raise exception 'rate-limited invitation was persisted';
  end if;
  if not exists (
    select 1 from public.sj_org_invitation_rate_limits
     where organization_id=current_setting('sj.rate_limit_org_id')::uuid
       and scope_key='actor:55555555-5555-4555-8555-555555555555'
       and request_count=10
  ) then
    raise exception 'sender quota counter did not record exactly ten successful invitations';
  end if;
end;
$sj$;

rollback;
