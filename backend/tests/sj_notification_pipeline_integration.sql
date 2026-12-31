-- Run only against a Supabase project with migrations 001 and 012 applied.
-- This test creates one temporary confirmed user, runs the due scanner twice,
-- verifies exactly one email delivery was queued, and rolls everything back.
begin;

do $test$
declare
  test_user uuid := gen_random_uuid();
  test_vehicle uuid := gen_random_uuid();
  test_reminder uuid := gen_random_uuid();
  first_count integer;
  second_count integer;
  queued_count integer;
begin
  insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at)
  values(test_user,'authenticated','authenticated',
    'notification-pipeline-test-' || replace(test_user::text,'-','') || '@example.invalid',
    now(),now(),now());

  insert into public.sj_notification_preferences(user_id,email_enabled,push_enabled,timezone)
  values(test_user,true,false,'Europe/Berlin');

  insert into public.sj_user_backups(user_id,payload,updated_at)
  values(test_user,jsonb_build_object(
    'vehicles',jsonb_build_array(jsonb_build_object(
      'id',test_vehicle::text,'make','Test','model','Vehicle','odometer','10000'
    )),
    'services','[]'::jsonb,
    'reminders',jsonb_build_array(jsonb_build_object(
      'id',test_reminder::text,'vehicleId',test_vehicle::text,'title','Oil service',
      'dueDate','2020-01-01','dueKm','15000','intervalDays',180,'intervalKm',10000,'done',false
    )),
    'inspections','[]'::jsonb,
    'fuel','[]'::jsonb
  ),now());

  first_count := public.sj_enqueue_due_reminder_notifications();
  second_count := public.sj_enqueue_due_reminder_notifications();

  select count(*) into queued_count
  from public.sj_notification_deliveries
  where user_id=test_user and reminder_id=test_reminder::text
    and channel='email' and status='queued';

  if first_count <> 1 then
    raise exception 'expected first enqueue count 1, received %', first_count;
  end if;
  if second_count <> 0 then
    raise exception 'expected second enqueue count 0, received %', second_count;
  end if;
  if queued_count <> 1 then
    raise exception 'expected exactly one queued delivery, received %', queued_count;
  end if;

  raise notice 'notification pipeline idempotency test passed';
end
$test$;

rollback;
