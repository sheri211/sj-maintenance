-- 013: Re-check current user consent before claiming or dispatching queued reminders.
begin;

alter table public.sj_notification_deliveries
  drop constraint if exists sj_notification_deliveries_status_check;
alter table public.sj_notification_deliveries
  add constraint sj_notification_deliveries_status_check
  check (status in ('queued','processing','sent','failed','cancelled'));

create or replace function public.sj_is_reminder_notification_eligible(p_delivery_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $sj$
  select exists (
    select 1
    from public.sj_notification_deliveries d
    join public.sj_notification_preferences p on p.user_id=d.user_id
    where d.id=p_delivery_id
      and (
        (
          d.channel='email'
          and p.email_enabled
          and d.recipient_email is not null
          and exists (
            select 1 from auth.users u
            where u.id=d.user_id
              and u.email_confirmed_at is not null
              and lower(u.email)=lower(d.recipient_email)
          )
        )
        or
        (
          d.channel='push'
          and p.push_enabled
          and exists (
            select 1 from public.sj_push_subscriptions ps
            where ps.user_id=d.user_id and ps.revoked_at is null
          )
        )
      )
  );
$sj$;
revoke all on function public.sj_is_reminder_notification_eligible(uuid) from public, anon, authenticated;
grant execute on function public.sj_is_reminder_notification_eligible(uuid) to service_role;

create or replace function public.sj_cancel_reminder_notification(p_delivery_id uuid)
returns boolean
language sql
security definer
set search_path = pg_catalog, public
as $sj$
  with updated as (
    update public.sj_notification_deliveries
    set status='cancelled',
        attempts=5,
        locked_until=null,
        last_error_code='user_opted_out',
        updated_at=now()
    where id=p_delivery_id
      and status in ('queued','processing')
      and not public.sj_is_reminder_notification_eligible(id)
    returning 1
  )
  select exists(select 1 from updated);
$sj$;
revoke all on function public.sj_cancel_reminder_notification(uuid) from public, anon, authenticated;
grant execute on function public.sj_cancel_reminder_notification(uuid) to service_role;

-- Recheck preferences before claiming. Unsent queued deliveries that no longer
-- have current consent/verified recipient/active push subscription are terminally
-- cancelled, so re-enabling later does not unexpectedly send old notifications.
create or replace function public.sj_claim_reminder_notifications(
  p_limit integer default 25,
  p_channels text[] default array['email','push']
)
returns table(id uuid,user_id uuid,channel text,recipient_email text,payload jsonb,attempts integer)
language plpgsql
security definer
set search_path = pg_catalog, public
as $sj$
begin
  update public.sj_notification_deliveries d
  set status='cancelled',
      attempts=5,
      locked_until=null,
      last_error_code='user_opted_out',
      updated_at=now()
  where d.channel = any(p_channels)
    and (
      d.status='queued'
      or (d.status='processing' and d.locked_until < now())
    )
    and not public.sj_is_reminder_notification_eligible(d.id);

  return query
  with candidates as (
    select d.id
    from public.sj_notification_deliveries d
    where d.channel = any(p_channels)
      and d.attempts < 5
      and (
        (d.status='queued' and d.next_attempt_at <= now())
        or (d.status='processing' and d.locked_until < now())
      )
      and public.sj_is_reminder_notification_eligible(d.id)
    order by d.created_at
    for update skip locked
    limit least(greatest(coalesce(p_limit,25),1),100)
  ),
  claimed as (
    update public.sj_notification_deliveries d
    set status='processing',
        attempts=d.attempts+1,
        locked_until=now()+interval '10 minutes',
        updated_at=now()
    from candidates c
    where d.id=c.id
    returning d.id,d.user_id,d.channel,d.recipient_email,d.payload,d.attempts
  )
  select * from claimed;
end;
$sj$;
revoke all on function public.sj_claim_reminder_notifications(integer,text[]) from public, anon, authenticated;
grant execute on function public.sj_claim_reminder_notifications(integer,text[]) to service_role;

commit;
