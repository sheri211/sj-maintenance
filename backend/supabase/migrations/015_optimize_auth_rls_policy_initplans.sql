-- 015: Evaluate auth.uid() as a statement initplan in RLS policies.
-- This preserves each policy's command, role set, permissive mode and ownership/tenant predicates.
-- Only policies containing direct auth.uid() calls are rebuilt; already optimized policies are untouched.

begin;

do $migration$
declare
  policy_row record;
  role_list text;
  using_expression text;
  check_expression text;
  create_statement text;
begin
  for policy_row in
    select schemaname, tablename, policyname, cmd, roles, permissive, qual, with_check
      from pg_policies
     where schemaname = 'public'
       and (
         (
           coalesce(qual, '') ~* 'auth\\.uid\\(\\)'
           and coalesce(qual, '') !~* 'select[[:space:]]+auth\\.uid\\(\\)'
         )
         or
         (
           coalesce(with_check, '') ~* 'auth\\.uid\\(\\)'
           and coalesce(with_check, '') !~* 'select[[:space:]]+auth\\.uid\\(\\)'
         )
       )
     order by tablename, policyname
  loop
    select string_agg(quote_ident(role_name::text), ', ' order by role_ordinality)
      into role_list
      from unnest(policy_row.roles) with ordinality as role_entry(role_name, role_ordinality);

    if role_list is null or role_list = '' then
      raise exception 'RLS policy % on %.% has no role targets',
        policy_row.policyname, policy_row.schemaname, policy_row.tablename;
    end if;

    using_expression := case
      when policy_row.qual is null then null
      else regexp_replace(policy_row.qual, 'auth\\.uid\\(\\)', '(select auth.uid())', 'gi')
    end;

    check_expression := case
      when policy_row.with_check is null then null
      else regexp_replace(policy_row.with_check, 'auth\\.uid\\(\\)', '(select auth.uid())', 'gi')
    end;

    execute format('drop policy %I on %I.%I',
      policy_row.policyname, policy_row.schemaname, policy_row.tablename);

    create_statement := format(
      'create policy %I on %I.%I as %s for %s to %s',
      policy_row.policyname,
      policy_row.schemaname,
      policy_row.tablename,
      policy_row.permissive,
      policy_row.cmd,
      role_list
    );

    if using_expression is not null then
      create_statement := create_statement || format(' using (%s)', using_expression);
    end if;

    if check_expression is not null then
      create_statement := create_statement || format(' with check (%s)', check_expression);
    end if;

    execute create_statement;
  end loop;
end
$migration$;

commit;
