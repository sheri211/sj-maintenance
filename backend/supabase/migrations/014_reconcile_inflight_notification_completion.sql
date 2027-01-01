-- 014: Keep delivery state truthful when consent is withdrawn during an in-flight provider request.
-- A provider-accepted request cannot be recalled. Record it as sent if the worker
-- receives provider acceptance after the opt-out trigger cancelled the processing row.
begin;

create or replace function public.sj_complete_reminder_notification(
  p_delivery_id uuid,
  p_provider_message_id text default null
)
returns boolean
language sql
security definer
set search_path = pg_catalog, public
as $sj$
  with updated as (
    update public.sj_notification_deliveries
    set status='sent',
        sent_at=now(),
        locked_until=null,
        provider_message_id=left(p_provider_message_id,200),
        last_error_code=null,
        updated_at=now()
    where id=p_delivery_id
      and (
        status='processing'
        or (
          status='cancelled'
          and last_error_code in ('user_opted_out','push_subscription_revoked')
        )
      )
    returning 1
  )
  select exists(select 1 from updated);
$sj$;
revoke all on function public.sj_complete_reminder_notification(uuid,text) from public, anon, authenticated;
grant execute on function public.sj_complete_reminder_notification(uuid,text) to service_role;

commit;
