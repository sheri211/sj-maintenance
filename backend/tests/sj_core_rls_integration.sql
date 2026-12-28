-- RLS and tenant-isolation smoke test. Run after migrations 001 and 002.
\set ON_ERROR_STOP on
begin;
set role authenticated;

do $sj$
declare
  user_one uuid := '11111111-1111-4111-8111-111111111111';
  user_two uuid := '22222222-2222-4222-8222-222222222222';
  org_one uuid;
  vehicle_one uuid := gen_random_uuid();
  session_one uuid := gen_random_uuid();
  visible_count integer;
  remaining_vehicle_id uuid;
  remaining_org_id uuid;
  denied boolean := false;
begin
  perform set_config('request.jwt.claim.sub', user_one::text, true);
  org_one := public.sj_create_organization('SJ Workshop One');

  insert into public.sj_vehicles(id, organization_id, created_by, make, model, model_year)
  values (vehicle_one, org_one, user_one, 'BMW', '320i', 2020);

  insert into public.sj_diagnostic_sessions(id, organization_id, vehicle_id, created_by, status)
  values (session_one, org_one, vehicle_one, user_one, 'completed');

  select count(*) into visible_count from public.sj_vehicles where id = vehicle_one;
  if visible_count <> 1 then
    raise exception 'owner cannot read own vehicle through RLS';
  end if;

  perform set_config('request.jwt.claim.sub', user_two::text, true);
  select count(*) into visible_count from public.sj_vehicles where id = vehicle_one;
  if visible_count <> 0 then
    raise exception 'cross-tenant vehicle disclosure detected';
  end if;

  select count(*) into visible_count from public.sj_organizations where id = org_one;
  if visible_count <> 0 then
    raise exception 'cross-tenant organization disclosure detected';
  end if;

  begin
    insert into public.sj_vehicles(organization_id, created_by, make, model)
    values (org_one, user_two, 'Ford', 'Focus');
  exception when insufficient_privilege then
    denied := true;
  end;
  if not denied then
    raise exception 'cross-tenant vehicle insert was not denied';
  end if;

  denied := false;
  begin
    insert into public.sj_entitlements(user_id, feature_key)
    values (user_two, 'sj.vip');
  exception when insufficient_privilege then
    denied := true;
  end;
  if not denied then
    raise exception 'authenticated client was able to write its own VIP entitlement';
  end if;

  denied := false;
  begin
    insert into public.sj_payment_provider_events(provider_key, provider_event_id, event_type)
    values ('test-provider', 'evt-client-forbidden', 'payment.succeeded');
  exception when insufficient_privilege then
    denied := true;
  end;
  if not denied then
    raise exception 'authenticated client was able to write payment provider events';
  end if;

  perform set_config('request.jwt.claim.sub', user_one::text, true);
  delete from public.sj_vehicles where id = vehicle_one;

  select vehicle_id, organization_id
    into remaining_vehicle_id, remaining_org_id
    from public.sj_diagnostic_sessions where id = session_one;
  if remaining_vehicle_id is not null or remaining_org_id <> org_one then
    raise exception 'deleting a vehicle damaged diagnostic-session tenant history';
  end if;
end;
$sj$;

reset role;
rollback;
