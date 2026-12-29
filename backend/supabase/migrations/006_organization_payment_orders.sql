-- Extend payment orders to support both individual and organization purchases.
-- Existing user-owned orders remain valid; new rows must have exactly one owner.
begin;

alter table public.sj_payment_orders
  alter column user_id drop not null;

alter table public.sj_payment_orders
  add column if not exists organization_id uuid
    references public.sj_organizations(id) on delete restrict;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.sj_payment_orders'::regclass
      and conname = 'sj_payment_orders_exactly_one_owner'
  ) then
    alter table public.sj_payment_orders
      add constraint sj_payment_orders_exactly_one_owner
      check (num_nonnulls(user_id, organization_id) = 1) not valid;
  end if;
end;
$$;

create index if not exists sj_payment_orders_org_created_idx
  on public.sj_payment_orders(organization_id, created_at desc)
  where organization_id is not null;

drop policy if exists sj_payment_orders_read_owner on public.sj_payment_orders;
create policy sj_payment_orders_read_owner on public.sj_payment_orders
  for select to authenticated
  using (
    user_id = auth.uid()
    or (
      organization_id is not null
      and public.sj_has_org_role(organization_id, array['owner','admin'])
    )
  );

comment on constraint sj_payment_orders_exactly_one_owner on public.sj_payment_orders
  is 'Each payment order belongs to exactly one user or one organization.';
comment on column public.sj_payment_orders.organization_id
  is 'Organization purchaser; visible only to organization owners and admins.';

commit;
