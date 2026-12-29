-- Enforce exactly one billing/entitlement owner.
-- NOT VALID preserves upgrade safety for any pre-existing rows while enforcing
-- the constraint for all new and updated rows immediately. Existing violations
-- must be reviewed before a later VALIDATE CONSTRAINT operation.
begin;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.sj_subscriptions'::regclass
      and conname = 'sj_subscriptions_exactly_one_owner'
  ) then
    alter table public.sj_subscriptions
      add constraint sj_subscriptions_exactly_one_owner
      check (num_nonnulls(user_id, organization_id) = 1) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.sj_entitlements'::regclass
      and conname = 'sj_entitlements_exactly_one_owner'
  ) then
    alter table public.sj_entitlements
      add constraint sj_entitlements_exactly_one_owner
      check (num_nonnulls(user_id, organization_id) = 1) not valid;
  end if;
end;
$$;

comment on constraint sj_subscriptions_exactly_one_owner on public.sj_subscriptions
  is 'Each subscription belongs to exactly one user or one organization.';
comment on constraint sj_entitlements_exactly_one_owner on public.sj_entitlements
  is 'Each entitlement belongs to exactly one user or one organization.';

commit;
