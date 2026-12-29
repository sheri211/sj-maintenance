-- Server-authoritative entitlement evaluation. This migration does not integrate a payment provider.
begin;

create index if not exists sj_entitlements_org_feature_idx
  on public.sj_entitlements (organization_id, feature_key, expires_at)
  where organization_id is not null and revoked_at is null;

create index if not exists sj_entitlements_active_user_idx
  on public.sj_entitlements (user_id, feature_key, starts_at, expires_at)
  where user_id is not null and revoked_at is null;

create or replace function public.sj_has_entitlement(
  requested_feature_key text,
  requested_organization_id uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $sj$
  select
    auth.uid() is not null
    and requested_feature_key is not null
    and char_length(btrim(requested_feature_key)) between 1 and 120
    and exists (
      select 1
      from public.sj_entitlements e
      left join public.sj_subscriptions s on s.id = e.source_subscription_id
      where e.feature_key = requested_feature_key
        and e.revoked_at is null
        and e.starts_at <= now()
        and (e.expires_at is null or e.expires_at > now())
        and (
          (e.user_id = auth.uid() and e.organization_id is null)
          or (
            requested_organization_id is not null
            and e.organization_id = requested_organization_id
            and e.user_id is null
            and public.sj_is_org_member(e.organization_id)
          )
        )
        and (
          e.source_subscription_id is null
          or (
            s.id is not null
            and s.status in ('trialing','active')
            and (s.current_period_end is null or s.current_period_end > now())
          )
        )
    );
$sj$;

revoke all on function public.sj_has_entitlement(text, uuid) from public;
revoke all on function public.sj_has_entitlement(text, uuid) from anon;
grant execute on function public.sj_has_entitlement(text, uuid) to authenticated;

comment on function public.sj_has_entitlement(text, uuid) is
  'Server-authoritative feature check for the current authenticated user or an organization they belong to. Payment processing must write entitlements using trusted server credentials.';

commit;
