-- 012: Scheduled, opt-in maintenance notifications.
-- User reminders are sourced from the encrypted-account backup JSON currently used by the app.
begin;

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create schema if not exists sj_private;
revoke all on schema sj_private from public, anon, authenticated;

create or replace function sj_private.safe_nonnegative_numeric(value text)
returns numeric
language sql
immutable
strict
set search_path = pg_catalog
as $$
  select case
    when value ~ '^[0-9]{1,10}([.][0-9]{1,2})?$'
      then value::numeric
    else null
  end
$$;
revoke all on function sj_private.safe_nonnegative_numeric(text) from public, anon, authenticated;

create table if not exists public.sj_notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email_enabled boolean not null default false,
  push_enabled boolean not null default false,
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create or replace function sj_private.validate_notification_timezone()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $sj$
begin
  if not exists (select 1 from pg_timezone_names where name = new.timezone) then
    raise exception 'invalid IANA timezone' using errcode = '22023';
  end if;
  return new;
end;
$sj$;
revoke all on function sj_private.validate_notification_timezone() from public, anon, authenticated;
drop trigger if exists sj_notification_preferences_timezone_guard on public.sj_notification_preferences;
create trigger sj_notification_preferences_timezone_guard
before insert or update of timezone on public.sj_notification_preferences
for each row execute function sj_private.validate_notification_timezone();

alter table public.sj_notification_preferences enable row level security;
drop policy if exists sj_notification_preferences_select_own on public.sj_notification_preferences;
create policy sj_notification_preferences_select_own on public.sj_notification_preferences
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists sj_notification_preferences_insert_own on public.sj_notification_preferences;
create policy sj_notification_preferences_insert_own on public.sj_notification_preferences
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists sj_notification_preferences_update_own on public.sj_notification_preferences;
create policy sj_notification_preferences_update_own on public.sj_notification_preferences
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists sj_notification_preferences_delete_own on public.sj_notification_preferences;
create policy sj_notification_preferences_delete_own on public.sj_notification_preferences
  for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.sj_notification_preferences to authenticated;
revoke all on public.sj_notification_preferences from anon;

create table if not exists public.sj_notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reminder_id text not null,
  event_key text not null,
  channel text not null check (channel in ('email','push')),
  recipient_email text,
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  status text not null default 'queued' check (status in ('queued','processing','sent','failed')),
  attempts integer not null default 0 check (attempts between 0 and 5),
  next_attempt_at timestamptz not null default now(),
  locked_until timestamptz,
  provider_message_id text,
  last_error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz,
  constraint sj_notification_deliveries_unique unique (user_id, reminder_id, event_key, channel),
  constraint sj_notification_deliveries_email_required check (channel <> 'email' or recipient_email is not null)
);
create index if not exists sj_notification_deliveries_claim_idx
  on public.sj_notification_deliveries(channel, status, next_attempt_at, created_at)
  where status in ('queued','processing');
alter table public.sj_notification_deliveries enable row level security;
revoke all on public.sj_notification_deliveries from public, anon, authenticated;
grant all on public.sj_notification_deliveries to service_role;

create table if not exists public.sj_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_secret text not null,
  expiration_time bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_success_at timestamptz,
  revoked_at timestamptz,
  constraint sj_push_subscriptions_endpoint_https check (endpoint ~ '^https://'),
  constraint sj_push_subscriptions_keys check (length(p256dh) between 40 and 200 and length(auth_secret) between 16 and 100)
);
create index if not exists sj_push_subscriptions_user_active_idx
  on public.sj_push_subscriptions(user_id) where revoked_at is null;
alter table public.sj_push_subscriptions enable row level security;
revoke all on public.sj_push_subscriptions from public, anon, authenticated;
grant all on public.sj_push_subscriptions to service_role;

-- Only the trusted worker can read/write the generated VAPID private key.
create table if not exists public.sj_notification_secrets (
  secret_name text primary key check (secret_name in ('vapid_public_key','vapid_private_key')),
  secret_value text not null,
  updated_at timestamptz not null default now()
);
alter table public.sj_notification_secrets enable row level security;
revoke all on public.sj_notification_secrets from public, anon, authenticated;
grant all on public.sj_notification_secrets to service_role;

-- Generate a dedicated random scheduler credential in Vault, never reuse Supabase API keys.
do $sj$
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'sj_reminder_cron_token') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'sj_reminder_cron_token',
      'Dedicated credential for the SJ Maintenance scheduled notification worker');
  end if;
end
$sj$;

create or replace function public.sj_verify_reminder_cron_token(candidate text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, vault
as $sj$
  select candidate is not null
    and length(candidate) >= 48
    and candidate = (
      select decrypted_secret from vault.decrypted_secrets
      where name = 'sj_reminder_cron_token'
      limit 1
    );
$sj$;
revoke all on function public.sj_verify_reminder_cron_token(text) from public, anon, authenticated;
grant execute on function public.sj_verify_reminder_cron_token(text) to service_role;

-- Read-only scanner over the account backup format currently synced by the app.
-- A reminder is due when its date OR its odometer threshold has been reached.
create or replace function public.sj_enqueue_due_reminder_notifications()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, auth, sj_private
as $sj$
declare
  inserted_count integer := 0;
begin
  with backup_reminders as (
    select
      b.user_id,
      r.value as reminder,
      v.value as vehicle,
      p.timezone,
      u.email,
      coalesce(p.email_enabled, false) as email_enabled,
      coalesce(p.push_enabled, false) as push_enabled,
      greatest(
        coalesce(sj_private.safe_nonnegative_numeric(v.value->>'odometer'), 0),
        coalesce((select max(sj_private.safe_nonnegative_numeric(s.value->>'odometer'))
          from jsonb_array_elements(case when jsonb_typeof(b.payload->'services')='array' then b.payload->'services' else '[]'::jsonb end) s
          where s.value->>'vehicleId'=r.value->>'vehicleId'),0),
        coalesce((select max(sj_private.safe_nonnegative_numeric(i.value->>'odometer'))
          from jsonb_array_elements(case when jsonb_typeof(b.payload->'inspections')='array' then b.payload->'inspections' else '[]'::jsonb end) i
          where i.value->>'vehicleId'=r.value->>'vehicleId'),0),
        coalesce((select max(sj_private.safe_nonnegative_numeric(f.value->>'odometer'))
          from jsonb_array_elements(case when jsonb_typeof(b.payload->'fuel')='array' then b.payload->'fuel' else '[]'::jsonb end) f
          where f.value->>'vehicleId'=r.value->>'vehicleId'),0)
      ) as current_odometer_km
    from public.sj_user_backups b
    join public.sj_notification_preferences p on p.user_id=b.user_id
    join auth.users u on u.id=b.user_id
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(b.payload->'reminders')='array' then b.payload->'reminders' else '[]'::jsonb end
    ) r(value)
    join lateral jsonb_array_elements(
      case when jsonb_typeof(b.payload->'vehicles')='array' then b.payload->'vehicles' else '[]'::jsonb end
    ) v(value) on v.value->>'id'=r.value->>'vehicleId'
    where r.value->>'done' is distinct from 'true'
      and u.email is not null
      and u.email_confirmed_at is not null
  ),
  due as (
    select *,
      (
        pg_input_is_valid(reminder->>'dueDate','date')
        and (reminder->>'dueDate')::date <= (now() at time zone timezone)::date
      ) as date_due,
      (
        sj_private.safe_nonnegative_numeric(reminder->>'dueKm') > 0
        and current_odometer_km >= sj_private.safe_nonnegative_numeric(reminder->>'dueKm')
      ) as km_due,
      md5(concat_ws('|',
        coalesce(reminder->>'dueDate',''),
        coalesce(reminder->>'dueKm',''),
        coalesce(reminder->>'intervalDays',''),
        coalesce(reminder->>'intervalKm','')
      )) as due_event_key
    from backup_reminders
  ),
  inserted as (
    insert into public.sj_notification_deliveries
      (user_id, reminder_id, event_key, channel, recipient_email, payload)
    select user_id, reminder->>'id', due_event_key, 'email', email,
      jsonb_build_object(
        'title', reminder->>'title',
        'vehicle', concat_ws(' ', vehicle->>'make', vehicle->>'model'),
        'due_date', reminder->>'dueDate',
        'due_odometer_km', reminder->>'dueKm',
        'current_odometer_km', current_odometer_km,
        'date_due', date_due,
        'km_due', km_due,
        'locale', coalesce((select locale from public.sj_profiles where user_id=due.user_id),'en')
      )
    from due
    where email_enabled and (date_due or km_due)
    on conflict (user_id, reminder_id, event_key, channel) do nothing
    returning id
  )
  select count(*) into inserted_count from inserted;

  with backup_reminders as (
    select
      b.user_id, r.value as reminder, v.value as vehicle, p.timezone,
      coalesce(p.push_enabled,false) as push_enabled,
      greatest(
        coalesce(sj_private.safe_nonnegative_numeric(v.value->>'odometer'),0),
        coalesce((select max(sj_private.safe_nonnegative_numeric(s.value->>'odometer'))
          from jsonb_array_elements(case when jsonb_typeof(b.payload->'services')='array' then b.payload->'services' else '[]'::jsonb end) s
          where s.value->>'vehicleId'=r.value->>'vehicleId'),0),
        coalesce((select max(sj_private.safe_nonnegative_numeric(i.value->>'odometer'))
          from jsonb_array_elements(case when jsonb_typeof(b.payload->'inspections')='array' then b.payload->'inspections' else '[]'::jsonb end) i
          where i.value->>'vehicleId'=r.value->>'vehicleId'),0),
        coalesce((select max(sj_private.safe_nonnegative_numeric(f.value->>'odometer'))
          from jsonb_array_elements(case when jsonb_typeof(b.payload->'fuel')='array' then b.payload->'fuel' else '[]'::jsonb end) f
          where f.value->>'vehicleId'=r.value->>'vehicleId'),0)
      ) as current_odometer_km
    from public.sj_user_backups b
    join public.sj_notification_preferences p on p.user_id=b.user_id
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(b.payload->'reminders')='array' then b.payload->'reminders' else '[]'::jsonb end
    ) r(value)
    join lateral jsonb_array_elements(
      case when jsonb_typeof(b.payload->'vehicles')='array' then b.payload->'vehicles' else '[]'::jsonb end
    ) v(value) on v.value->>'id'=r.value->>'vehicleId'
    where r.value->>'done' is distinct from 'true'
  ),
  due as (
    select *,
      (
        pg_input_is_valid(reminder->>'dueDate','date')
        and (reminder->>'dueDate')::date <= (now() at time zone timezone)::date
      ) as date_due,
      (
        sj_private.safe_nonnegative_numeric(reminder->>'dueKm') > 0
        and current_odometer_km >= sj_private.safe_nonnegative_numeric(reminder->>'dueKm')
      ) as km_due,
      md5(concat_ws('|',coalesce(reminder->>'dueDate',''),coalesce(reminder->>'dueKm',''),
        coalesce(reminder->>'intervalDays',''),coalesce(reminder->>'intervalKm',''))) as due_event_key
    from backup_reminders
  ),
  inserted as (
    insert into public.sj_notification_deliveries
      (user_id, reminder_id, event_key, channel, payload)
    select user_id, reminder->>'id', due_event_key, 'push',
      jsonb_build_object(
        'title', reminder->>'title',
        'vehicle', concat_ws(' ',vehicle->>'make',vehicle->>'model'),
        'due_date', reminder->>'dueDate',
        'due_odometer_km', reminder->>'dueKm',
        'current_odometer_km', current_odometer_km,
        'date_due', date_due,
        'km_due', km_due,
        'locale', coalesce((select locale from public.sj_profiles where user_id=due.user_id),'en')
      )
    from due
    where push_enabled and (date_due or km_due)
      and exists (select 1 from public.sj_push_subscriptions ps where ps.user_id=due.user_id and ps.revoked_at is null)
    on conflict (user_id, reminder_id, event_key, channel) do nothing
    returning id
  )
  select inserted_count + count(*) into inserted_count from inserted;

  return inserted_count;
end;
$sj$;
revoke all on function public.sj_enqueue_due_reminder_notifications() from public, anon, authenticated;
grant execute on function public.sj_enqueue_due_reminder_notifications() to service_role;

create or replace function public.sj_claim_reminder_notifications(p_limit integer default 25, p_channels text[] default array['email','push'])
returns table(id uuid,user_id uuid,channel text,recipient_email text,payload jsonb,attempts integer)
language sql
security definer
set search_path = pg_catalog, public
as $sj$
  with candidates as (
    select d.id
    from public.sj_notification_deliveries d
    where d.channel = any(p_channels)
      and d.attempts < 5
      and (
        (d.status='queued' and d.next_attempt_at <= now())
        or (d.status='processing' and d.locked_until < now())
      )
    order by d.created_at
    for update skip locked
    limit least(greatest(coalesce(p_limit,25),1),100)
  ),
  claimed as (
    update public.sj_notification_deliveries d
    set status='processing', attempts=d.attempts+1,
        locked_until=now()+interval '10 minutes', updated_at=now()
    from candidates c
    where d.id=c.id
    returning d.id,d.user_id,d.channel,d.recipient_email,d.payload,d.attempts
  )
  select * from claimed;
$sj$;
revoke all on function public.sj_claim_reminder_notifications(integer,text[]) from public, anon, authenticated;
grant execute on function public.sj_claim_reminder_notifications(integer,text[]) to service_role;

create or replace function public.sj_complete_reminder_notification(p_delivery_id uuid,p_provider_message_id text default null)
returns boolean
language sql
security definer
set search_path = pg_catalog, public
as $sj$
  with updated as (
    update public.sj_notification_deliveries
    set status='sent', sent_at=now(), locked_until=null,
        provider_message_id=left(p_provider_message_id,200), last_error_code=null, updated_at=now()
    where id=p_delivery_id and status='processing'
    returning 1
  ) select exists(select 1 from updated);
$sj$;
revoke all on function public.sj_complete_reminder_notification(uuid,text) from public, anon, authenticated;
grant execute on function public.sj_complete_reminder_notification(uuid,text) to service_role;

create or replace function public.sj_fail_reminder_notification(p_delivery_id uuid,p_error_code text)
returns boolean
language sql
security definer
set search_path = pg_catalog, public
as $sj$
  with updated as (
    update public.sj_notification_deliveries
    set status=case when attempts>=5 then 'failed' else 'queued' end,
        next_attempt_at=now()+make_interval(mins => least(360,5 * (2 ^ greatest(attempts-1,0))::integer)),
        locked_until=null, last_error_code=left(coalesce(p_error_code,'delivery_failed'),80), updated_at=now()
    where id=p_delivery_id and status='processing'
    returning 1
  ) select exists(select 1 from updated);
$sj$;
revoke all on function public.sj_fail_reminder_notification(uuid,text) from public, anon, authenticated;
grant execute on function public.sj_fail_reminder_notification(uuid,text) to service_role;

-- Schedule the worker every five minutes. The dedicated Vault token is not a Supabase API key.
do $sj$
declare existing_job bigint;
begin
  select jobid into existing_job from cron.job where jobname='sj-maintenance-reminder-worker' limit 1;
  if existing_job is not null then perform cron.unschedule(existing_job); end if;
  perform cron.schedule(
    'sj-maintenance-reminder-worker',
    '*/5 * * * *',
    $job$
      select net.http_post(
        url := 'https://fnvqddktjvtsxfjfukmx.supabase.co/functions/v1/sj-reminder-worker',
        headers := jsonb_build_object(
          'Content-Type','application/json',
          'x-sj-cron-token',(select decrypted_secret from vault.decrypted_secrets where name='sj_reminder_cron_token' limit 1)
        ),
        body := '{"trigger":"schedule"}'::jsonb,
        timeout_milliseconds := 10000
      );
    $job$
  );
end
$sj$;

commit;
