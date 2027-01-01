-- Run only against a Supabase project with migrations 001 and 012 applied.
-- Exercises due scanning, duplicate suppression, consent-based cancellation,
-- claim limits, completion, retry scheduling, and terminal failure. The entire
-- test is rolled back; no provider is called and no test user/delivery is retained.
begin;

do $test$
declare
  test_user uuid := gen_random_uuid();
  test_vehicle uuid := gen_random_uuid();
  optout_user uuid := gen_random_uuid();
  optout_vehicle uuid := gen_random_uuid();
  optout_reminder_id text := gen_random_uuid()::text;
  reminder_date_id text := gen_random_uuid()::text;
  reminder_km_id text := gen_random_uuid()::text;
  reminder_both_id text := gen_random_uuid()::text;
  first_count integer;
  second_count integer;
  queued_count integer;
  first_claim_count integer;
  second_claim_count integer;
  retry_claim_count integer;
  cancelled_id uuid;
  complete_id uuid;
  retry_id uuid;
  optout_delivery_id uuid;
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
    'reminders',jsonb_build_array(
      jsonb_build_object('id',reminder_date_id,'vehicleId',test_vehicle::text,
        'title','Date-only service','dueDate','2020-01-01','dueKm','99999',
        'intervalDays',180,'intervalKm',0,'done',false),
      jsonb_build_object('id',reminder_km_id,'vehicleId',test_vehicle::text,
        'title','Odometer-only service','dueDate','2099-01-01','dueKm','9000',
        'intervalDays',0,'intervalKm',10000,'done',false),
      jsonb_build_object('id',reminder_both_id,'vehicleId',test_vehicle::text,
        'title','Combined service','dueDate','2020-01-01','dueKm','9000',
        'intervalDays',180,'intervalKm',10000,'done',false)
    ),
    'inspections','[]'::jsonb,
    'fuel','[]'::jsonb
  ),now());

  -- A second account creates a due delivery, then withdraws email consent
  -- before the worker claims the queue.
  insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at)
  values(optout_user,'authenticated','authenticated',
    'notification-optout-test-' || replace(optout_user::text,'-','') || '@example.invalid',
    now(),now(),now());

  insert into public.sj_notification_preferences(user_id,email_enabled,push_enabled,timezone)
  values(optout_user,true,false,'Europe/Berlin');

  insert into public.sj_user_backups(user_id,payload,updated_at)
  values(optout_user,jsonb_build_object(
    'vehicles',jsonb_build_array(jsonb_build_object(
      'id',optout_vehicle::text,'make','Test','model','Opt-out','odometer','5000'
    )),
    'services','[]'::jsonb,
    'reminders',jsonb_build_array(jsonb_build_object(
      'id',optout_reminder_id,'vehicleId',optout_vehicle::text,'title','Opt-out service',
      'dueDate','2020-01-01','dueKm','9000','intervalDays',180,'intervalKm',10000,'done',false
    )),
    'inspections','[]'::jsonb,
    'fuel','[]'::jsonb
  ),now());

  first_count := public.sj_enqueue_due_reminder_notifications();
  second_count := public.sj_enqueue_due_reminder_notifications();

  select count(*) into queued_count
  from public.sj_notification_deliveries
  where user_id=test_user and channel='email' and status='queued';

  if first_count <> 4 then
    raise exception 'expected first enqueue count 4 (three primary plus one opt-out), received %', first_count;
  end if;
  if second_count <> 0 then
    raise exception 'expected second enqueue count 0, received %', second_count;
  end if;
  if queued_count <> 3 then
    raise exception 'expected exactly 3 primary queued email deliveries, received %', queued_count;
  end if;
  if (select count(*) from public.sj_notification_deliveries
      where user_id=optout_user and channel='email' and status='queued') <> 1 then
    raise exception 'expected one queued delivery for the opt-out user';
  end if;

  update public.sj_notification_preferences
  set email_enabled=false,updated_at=now()
  where user_id=optout_user;

  select id into optout_delivery_id
  from public.sj_notification_deliveries
  where user_id=optout_user and channel='email';

  select count(*) into first_claim_count
  from public.sj_claim_reminder_notifications(2,array['email']);
  select count(*) into second_claim_count
  from public.sj_claim_reminder_notifications(2,array['email']);

  if first_claim_count <> 2 or second_claim_count <> 1 then
    raise exception 'claim limit not respected: first %, second %', first_claim_count, second_claim_count;
  end if;
  if (select status from public.sj_notification_deliveries where id=optout_delivery_id) <> 'cancelled' then
    raise exception 'queued delivery must be cancelled after opt-out before claim';
  end if;
  if (select last_error_code from public.sj_notification_deliveries where id=optout_delivery_id) <> 'user_opted_out' then
    raise exception 'opt-out cancellation reason must be recorded';
  end if;
  if (select count(*) from public.sj_notification_deliveries
      where user_id=test_user and status='processing' and attempts=1) <> 3 then
    raise exception 'all three deliveries should be claimed once';
  end if;

  select id into cancelled_id
  from public.sj_notification_deliveries
  where user_id=test_user
  order by created_at,id
  limit 1;

  select id into complete_id
  from public.sj_notification_deliveries
  where user_id=test_user and id<>cancelled_id
  order by created_at,id
  limit 1;

  select id into retry_id
  from public.sj_notification_deliveries
  where user_id=test_user and id not in (cancelled_id,complete_id)
  order by created_at,id
  limit 1;

  -- Consent withdrawn after claim but before provider dispatch must still cancel.
  update public.sj_notification_preferences
  set email_enabled=false,updated_at=now()
  where user_id=test_user;
  if public.sj_is_reminder_notification_eligible(cancelled_id) is not false then
    raise exception 'eligibility check should reject a delivery after opt-out';
  end if;
  if public.sj_cancel_reminder_notification(cancelled_id) is not true then
    raise exception 'claimed delivery should be cancelled after opt-out';
  end if;
  if (select status from public.sj_notification_deliveries where id=cancelled_id) <> 'cancelled' then
    raise exception 'claimed delivery should remain cancelled';
  end if;
  update public.sj_notification_preferences
  set email_enabled=true,updated_at=now()
  where user_id=test_user;

  if public.sj_complete_reminder_notification(cancelled_id,'provider-test-forbidden') is not false then
    raise exception 'cancelled delivery must not be completed';
  end if;
  if public.sj_complete_reminder_notification(complete_id,'provider-test-complete') is not true then
    raise exception 'completion transition should return true';
  end if;
  if public.sj_complete_reminder_notification(complete_id,'provider-test-duplicate') is not false then
    raise exception 'duplicate completion must return false';
  end if;
  if (select status from public.sj_notification_deliveries where id=complete_id) <> 'sent' then
    raise exception 'completed delivery should be sent';
  end if;

  if public.sj_fail_reminder_notification(retry_id,'provider_test_transient') is not true then
    raise exception 'transient failure transition should return true';
  end if;
  if not exists (
    select 1 from public.sj_notification_deliveries
    where id=retry_id and status='queued' and attempts=1 and next_attempt_at>now()
  ) then
    raise exception 'transient failure should be re-queued with a future retry time';
  end if;

  -- Move the retry time forward in the test transaction, without waiting.
  update public.sj_notification_deliveries
  set next_attempt_at=now()-interval '1 second'
  where id=retry_id;

  select count(*) into retry_claim_count
  from public.sj_claim_reminder_notifications(5,array['email'])
  where id=retry_id;
  if retry_claim_count <> 1 then
    raise exception 'eligible retry should be claimable once';
  end if;
  if (select attempts from public.sj_notification_deliveries where id=retry_id) <> 2 then
    raise exception 'retry claim should increment attempts to 2';
  end if;

  -- Simulate the fifth claimed attempt and verify the terminal failure state.
  update public.sj_notification_deliveries
  set attempts=5
  where id=retry_id and status='processing';
  if public.sj_fail_reminder_notification(retry_id,'provider_test_exhausted') is not true then
    raise exception 'terminal failure transition should return true';
  end if;
  if (select status from public.sj_notification_deliveries where id=retry_id) <> 'failed' then
    raise exception 'fifth failed attempt must move delivery to failed';
  end if;

  if (select status from public.sj_notification_deliveries where id=cancelled_id) <> 'cancelled' then
    raise exception 'cancelled delivery must not be reactivated after re-consent';
  end if;
  if (select status from public.sj_notification_deliveries where id=optout_delivery_id) <> 'cancelled' then
    raise exception 'pre-claim opt-out delivery must remain cancelled';
  end if;

  raise notice 'notification pipeline idempotency, consent, claim, complete and retry tests passed';
end
$test$;

rollback;
