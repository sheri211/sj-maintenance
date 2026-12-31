-- Explicitly remove anonymous execution from organization authorization helpers.
-- These SECURITY DEFINER helpers are intended for authenticated RLS evaluation only.
begin;
revoke all on function public.sj_create_organization(text) from anon;
revoke all on function public.sj_has_org_role(uuid, text[]) from anon;
revoke all on function public.sj_is_org_member(uuid) from anon;
commit;
