-- Verify DTC event read and write policies are command-scoped without
-- changing the organization-role predicate used for writes.
do $verify$
declare
  select_policy_count integer;
  insert_policy_count integer;
  update_policy_count integer;
  delete_policy_count integer;
begin
  if exists (
    select 1 from pg_policies
     where schemaname='public'
       and tablename='sj_diagnostic_dtc_events'
       and policyname='sj_dtc_write_operator'
  ) then
    raise exception 'legacy FOR ALL DTC write policy still exists';
  end if;

  select count(*) into select_policy_count
    from pg_policies
   where schemaname='public'
     and tablename='sj_diagnostic_dtc_events'
     and roles::text[] = array['authenticated']::text[]
     and permissive='PERMISSIVE'
     and cmd in ('SELECT','ALL');

  select count(*) into insert_policy_count
    from pg_policies
   where schemaname='public'
     and tablename='sj_diagnostic_dtc_events'
     and policyname='sj_dtc_insert_operator'
     and cmd='INSERT'
     and roles::text[] = array['authenticated']::text[]
     and permissive='PERMISSIVE'
     and qual is null
     and with_check ilike '%sj_has_org_role%'
     and with_check ilike '%owner%'
     and with_check ilike '%admin%'
     and with_check ilike '%technician%';

  select count(*) into update_policy_count
    from pg_policies
   where schemaname='public'
     and tablename='sj_diagnostic_dtc_events'
     and policyname='sj_dtc_update_operator'
     and cmd='UPDATE'
     and roles::text[] = array['authenticated']::text[]
     and permissive='PERMISSIVE'
     and qual ilike '%sj_has_org_role%'
     and with_check ilike '%sj_has_org_role%';

  select count(*) into delete_policy_count
    from pg_policies
   where schemaname='public'
     and tablename='sj_diagnostic_dtc_events'
     and policyname='sj_dtc_delete_operator'
     and cmd='DELETE'
     and roles::text[] = array['authenticated']::text[]
     and permissive='PERMISSIVE'
     and qual ilike '%sj_has_org_role%'
     and with_check is null;

  if select_policy_count <> 1 or insert_policy_count <> 1
     or update_policy_count <> 1 or delete_policy_count <> 1 then
    raise exception 'Unexpected DTC policy state: SELECT %, INSERT %, UPDATE %, DELETE %',
      select_policy_count, insert_policy_count, update_policy_count, delete_policy_count;
  end if;
end
$verify$;
