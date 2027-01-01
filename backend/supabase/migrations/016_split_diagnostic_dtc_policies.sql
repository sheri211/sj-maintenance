-- 016: Avoid a duplicate permissive SELECT policy on diagnostic DTC events.
-- The former FOR ALL write policy is split by command. SELECT access remains
-- governed by sj_dtc_select_member; write predicates remain unchanged.

begin;

drop policy if exists sj_dtc_write_operator on public.sj_diagnostic_dtc_events;
drop policy if exists sj_dtc_insert_operator on public.sj_diagnostic_dtc_events;
drop policy if exists sj_dtc_update_operator on public.sj_diagnostic_dtc_events;
drop policy if exists sj_dtc_delete_operator on public.sj_diagnostic_dtc_events;

create policy sj_dtc_insert_operator
  on public.sj_diagnostic_dtc_events
  as permissive
  for insert
  to authenticated
  with check (public.sj_has_org_role(
    organization_id,
    array['owner'::text, 'admin'::text, 'technician'::text]
  ));

create policy sj_dtc_update_operator
  on public.sj_diagnostic_dtc_events
  as permissive
  for update
  to authenticated
  using (public.sj_has_org_role(
    organization_id,
    array['owner'::text, 'admin'::text, 'technician'::text]
  ))
  with check (public.sj_has_org_role(
    organization_id,
    array['owner'::text, 'admin'::text, 'technician'::text]
  ));

create policy sj_dtc_delete_operator
  on public.sj_diagnostic_dtc_events
  as permissive
  for delete
  to authenticated
  using (public.sj_has_org_role(
    organization_id,
    array['owner'::text, 'admin'::text, 'technician'::text]
  ));

commit;
