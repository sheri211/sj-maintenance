-- Admin-only organization member directory for the workshop team UI.
begin;

create or replace function public.sj_list_org_members(target_organization_id uuid)
returns table (
  member_user_id uuid,
  member_email text,
  member_role text,
  member_since timestamptz
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $sj$
begin
  if auth.uid() is null or not public.sj_has_org_role(target_organization_id, array['owner','admin']) then
    raise exception 'organization administrator access required' using errcode = '42501';
  end if;
  return query
    select m.user_id, lower(u.email), m.role, m.created_at
      from public.sj_organization_members m
      join auth.users u on u.id = m.user_id
     where m.organization_id = target_organization_id
     order by case m.role when 'owner' then 0 when 'admin' then 1 else 2 end,
              m.created_at, m.user_id;
end;
$sj$;

revoke all on function public.sj_list_org_members(uuid) from public, anon;
grant execute on function public.sj_list_org_members(uuid) to authenticated;

comment on function public.sj_list_org_members(uuid) is
  'Returns member emails only to authenticated organization owners/admins; regular members cannot enumerate the team directory.';

commit;
