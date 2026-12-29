-- Entitlement and payment-order authorization integration test. Run after migrations 001 through 006.
\set ON_ERROR_STOP on
begin;

-- Create a real tenant using the authenticated owner flow and retain its ID
-- in a transaction-local setting so later role switches do not need table SELECT.
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select set_config(
  'sj.test_org_id',
  public.sj_create_organization('Entitlement Test Org')::text,
  true
);
reset role;

-- Seed paid state and payment orders as the trusted backend role only.
set role service_role;
do $sj$
declare
  user_one uuid := '11111111-1111-4111-8111-111111111111';
  org_one uuid := current_setting('sj.test_org_id')::uuid;
  sub_id uuid := gen_random_uuid();
begin
  insert into public.sj_subscriptions(id,user_id,plan_key,provider_key,status,current_period_end)
    values(sub_id,user_one,'plus','test-provider','active',now()+interval '30 days');
  insert into public.sj_entitlements(user_id,feature_key,source_subscription_id,expires_at)
    values(user_one,'cloud.backup',sub_id,now()+interval '30 days');
  insert into public.sj_entitlements(organization_id,feature_key,expires_at)
    values(org_one,'workshop.multi_user',now()+interval '30 days');

  insert into public.sj_payment_orders(user_id,plan_key,amount_minor,currency,status,provider_key)
    values(user_one,'plus',999,'EUR','pending','test-provider');
  insert into public.sj_payment_orders(organization_id,plan_key,amount_minor,currency,status,provider_key)
    values(org_one,'workshop',4999,'EUR','pending','test-provider');

  -- Exactly one owner is mandatory for every new subscription and entitlement.
  begin
    insert into public.sj_subscriptions(user_id,organization_id,plan_key,provider_key,status)
      values(user_one,org_one,'invalid','test-provider','active');
    raise exception 'subscription with two owners was accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.sj_subscriptions(plan_key,provider_key,status)
      values('invalid','test-provider','active');
    raise exception 'subscription without an owner was accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.sj_entitlements(user_id,organization_id,feature_key)
      values(user_one,org_one,'invalid.feature');
    raise exception 'entitlement with two owners was accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.sj_entitlements(feature_key)
      values('invalid.feature');
    raise exception 'entitlement without an owner was accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.sj_payment_orders(user_id,organization_id,plan_key,amount_minor,currency,provider_key)
      values(user_one,org_one,'invalid',100,'EUR','test-provider');
    raise exception 'payment order with two owners was accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.sj_payment_orders(plan_key,amount_minor,currency,provider_key)
      values('invalid',100,'EUR','test-provider');
    raise exception 'payment order without an owner was accepted';
  exception when check_violation then null;
  end;
end;
$sj$;

set role authenticated;
do $sj$
declare
  user_one uuid := '11111111-1111-4111-8111-111111111111';
  user_two uuid := '22222222-2222-4222-8222-222222222222';
  org_one uuid := current_setting('sj.test_org_id')::uuid;
begin
  perform set_config('request.jwt.claim.sub', user_one::text, true);
  if not public.sj_has_entitlement('cloud.backup', null) then
    raise exception 'active user entitlement was not granted';
  end if;
  if not public.sj_has_entitlement('workshop.multi_user', org_one) then
    raise exception 'organization member entitlement was not granted';
  end if;
  if public.sj_has_entitlement('workshop.multi_user', null) then
    raise exception 'organization entitlement leaked into user scope';
  end if;
  if (select count(*) from public.sj_payment_orders where organization_id = org_one) <> 1 then
    raise exception 'organization owner could not read its payment order';
  end if;
  if (select count(*) from public.sj_payment_orders where user_id = user_one) <> 1 then
    raise exception 'user could not read their own payment order';
  end if;

  perform set_config('request.jwt.claim.sub', user_two::text, true);
  if public.sj_has_entitlement('cloud.backup', null) then
    raise exception 'user entitlement leaked across accounts';
  end if;
  if public.sj_has_entitlement('workshop.multi_user', org_one) then
    raise exception 'organization entitlement leaked across tenants';
  end if;
  if public.sj_has_entitlement('unknown.feature', null) then
    raise exception 'unknown feature was not denied by default';
  end if;
  if exists (select 1 from public.sj_payment_orders where organization_id = org_one) then
    raise exception 'organization payment order leaked to a non-member';
  end if;
  if exists (select 1 from public.sj_payment_orders where user_id = user_one) then
    raise exception 'user payment order leaked to another account';
  end if;
end;
$sj$;

reset role;
rollback;
