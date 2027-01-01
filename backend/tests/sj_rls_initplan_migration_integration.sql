-- Verify migration 015 leaves all expected owner/tenant policies present and
-- removes direct per-row auth.uid() calls from exposed public-schema policies.
do $verify$
declare
  remaining_count integer;
  expected_policy_count integer;
begin
  select count(*)
    into remaining_count
    from pg_policies
   where schemaname = 'public'
     and (
       (coalesce(qual, '') ~* 'auth\\.uid\\(\\)'
        and coalesce(qual, '') !~* 'select[[:space:]]+auth\\.uid\\(\\)')
       or
       (coalesce(with_check, '') ~* 'auth\\.uid\\(\\)'
        and coalesce(with_check, '') !~* 'select[[:space:]]+auth\\.uid\\(\\)')
     );

  if remaining_count <> 0 then
    raise exception 'RLS initplan migration left % direct auth.uid() policies', remaining_count;
  end if;

  select count(*)
    into expected_policy_count
    from (values
      ('sj_device_registrations','sj_devices_delete_own'),
      ('sj_device_registrations','sj_devices_insert_own'),
      ('sj_device_registrations','sj_devices_select_own'),
      ('sj_device_registrations','sj_devices_update_own'),
      ('sj_diagnostic_sessions','sj_diag_sessions_insert_operator'),
      ('sj_entitlements','sj_entitlements_read_owner'),
      ('sj_maintenance_reminders','sj_reminders_insert_operator'),
      ('sj_payment_orders','sj_payment_orders_read_owner'),
      ('sj_profiles','sj_profiles_insert_own'),
      ('sj_profiles','sj_profiles_select_own'),
      ('sj_profiles','sj_profiles_update_own'),
      ('sj_service_records','sj_services_insert_operator'),
      ('sj_subscriptions','sj_subscriptions_read_owner'),
      ('sj_technical_documents','sj_technical_docs_insert_operator'),
      ('sj_user_backups','delete own backup'),
      ('sj_user_backups','insert own backup'),
      ('sj_user_backups','read own backup'),
      ('sj_user_backups','update own backup'),
      ('sj_vehicle_inspections','sj_inspections_insert_technician'),
      ('sj_vehicles','sj_vehicles_insert_operator')
    ) as expected(tablename, policyname)
    join pg_policies actual
      on actual.schemaname = 'public'
     and actual.tablename = expected.tablename
     and actual.policyname = expected.policyname
     and actual.roles = array['authenticated']::name[]
     and actual.permissive = 'PERMISSIVE';

  if expected_policy_count <> 20 then
    raise exception 'Expected all 20 authenticated owner/tenant policies to remain; found %',
      expected_policy_count;
  end if;

  if (select count(*) from pg_tables where schemaname='public' and tablename like 'sj_%'
        and rowsecurity) = 0 then
    raise exception 'SJ tables unexpectedly have no RLS-enabled tables';
  end if;
end
$verify$;
