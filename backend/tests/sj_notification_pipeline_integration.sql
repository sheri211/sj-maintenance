-- Run only against a Supabase project with migrations 001, 012 and 013 applied.
-- Exercises scanner idempotency, pre-claim opt-out, post-claim opt-out,
-- claim limits, completion, retries and terminal failure. No provider is called.
-- All test users and deliveries are rolled back.
begin;

do $test$
declare
  test_user uuid := gen_random_uuid();
  test_vehicle uuid := gen_random_uuid();
  pre_optout_user uuid := gen_random_uuid();
  pre_optout_vehicle uuid := gen_random_uuid();
  post_optout_user uuid := gen_random_uuid();
  post_optout_vehicle uuid := gen_random_uuid();
  inflight_user uuid := gen_random_uuid();
  inflight_vehicle uuid := gen_random_uuid();
  push_user uuid := gen_random_uuid();
  push_vehicle uuid := gen_random_uuid();
  push_subscription_one uuid := gen_random_uuid();
  push_subscription_two uuid := gen_random_uuid();
  reminder_date_id text := gen_random_uuid()::text;
  reminder_km_id text := gen_random_uuid()::text;
  reminder_both_id text := gen_random_uuid()::text;
  pre_optout_reminder_id text := gen_random_uuid()::text;
  post_optout_reminder_id text := gen_random_uuid()::text;
  inflight_reminder_id text := gen_random_uuid()::text;
  inflight_delivery_id uuid;
  push_reminder_id text := gen_random_uuid()::text;
  push_delivery_id uuid;
  first_count integer;
  second_count integer;
  queued_count integer;
  first_claim_count integer;
  second_claim_count integer;
  retry_claim_count integer;
  complete_id uuid;
  retry_id uuid;
  untouched_id uuid;
  pre_optout_delivery_id uuid;
  post_optout_delivery_id uuid;
begin
  insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at)
  values
    (test_user,'authenticated','authenticated',
      'notification-pipeline-test-' || replace(test_user::text,'-','') || '@example.invalid',now(),now(),now()),
    (pre_optout_user,'authenticated','authenticated',
      'notification-pre-optout-test-' || replace(pre_optout_user::text,'-','') || '@example.invalid',now(),now(),now()),
    (post_optout_user,'authenticated','authenticated',
      'notification-post-optout-test-' || replace(post_optout_user::text,'-','') || '@example.invalid',now(),now(),now()),
    (inflight_user,'authenticated','authenticated',
      'notification-inflight-test-' || replace(inflight_user::text,'-','') || '@example.invalid',now(),now(),now()),
    (push_user,'authenticated','authenticated',
      'notification-push-revocation-test-' || replace(push_user::text,'-','') || '@example.invalid',now(),now(),now());

  insert into public.sj_notification_preferences(user_id,email_enabled,push_enabled,timezone)
  values
    (test_user,true,false,'Europe/Berlin'),
    (pre_optout_user,true,false,'Europe/Berlin'),
    (post_optout_user,true,false,'Europe/Berlin'),
    (inflight_user,true,false,'Europe/Berlin'),
    (push_user,false,true,'Europe/Berlin');

  insert into public.sj_user_backups(user_id,payload,updated_at)
  values
  (test_user,jsonb_build_object(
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
    'inspections','[]'::jsonb,'fuel','[]'::jsonb
  ),now()),
  (pre_optout_user,jsonb_build_object(
    'vehicles',jsonb_build_array(jsonb_build_object(
      'id',pre_optout_vehicle::text,'make','Test','model','Pre opt-out','odometer','5000'
    )),
    'services','[]'::jsonb,
    'reminders',jsonb_build_array(jsonb_build_object(
      'id',pre_optout_reminder_id,'vehicleId',pre_optout_vehicle::text,'title','Pre opt-out service',
      'dueDate','2020-01-01','dueKm','9000','intervalDays',180,'intervalKm',10000,'done',false
    )),
    'inspections','[]'::jsonb,'fuel','[]'::jsonb
  ),now()),
  (post_optout_user,jsonb_build_object(
    'vehicles',jsonb_build_array(jsonb_build_object(
      'id',post_optout_vehicle::text,'make','Test','model','Post opt-out','odometer','5000'
    )),
    'services','[]'::jsonb,
    'reminders',jsonb_build_array(jsonb_build_object(
      'id',post_optout_reminder_id,'vehicleId',post_optout_vehicle::text,'title','Post opt-out service',
      'dueDate','2020-01-01','dueKm','9000','intervalDays',180,'intervalKm',10000,'done',false
    )),
    'inspections','[]'::jsonb,'fuel','[]'::jsonb
  ),now()),
  (inflight_user,jsonb_build_object(
    'vehicles',jsonb_build_array(jsonb_build_object(
      'id',inflight_vehicle::text,'make','Test','model','In-flight opt-out','odometer','5000'
    )),
    'services','[]'::jsonb,
    'reminders',jsonb_build_array(jsonb_build_object(
      'id',inflight_reminder_id,'vehicleId',inflight_vehicle::text,'title','In-flight service',
      'dueDate','2020-01-01','dueKm','9000','intervalDays',180,'intervalKm',10000,'done',false
    )),
    'inspections','[]'::jsonb,'fuel','[]'::jsonb
  ),now()),
  (push_user,jsonb_build_object(
    'vehicles',jsonb_build_array(jsonb_build_object(
      'id',push_vehicle::text,'make','Test','model','Push multi-device','odometer','5000'
    )),
    'services','[]'::jsonb,
    'reminders',jsonb_build_array(jsonb_build_object(
      'id',push_reminder_id,'vehicleId',push_vehicle::text,'title','Push service',
      'dueDate','2020-01-01','dueKm','9000','intervalDays',180,'intervalKm',10000,'done',false
    )),
    'inspections','[]'::jsonb,'fuel','[]'::jsonb
  ),now());

  insert into public.sj_push_subscriptions(id,user_id,endpoint,p256dh,auth_secret)
  values
    (push_subscription_one,push_user,'https://fcm.googleapis.com/fcm/send/notification-test-1',repeat('A',65),repeat('B',22)),
    (push_subscription_two,push_user,'https://fcm.googleapis.com/fcm/send/notification-test-2',repeat('C',65),repeat('D',22));

  first_count := public.sj_enqueue_due_reminder_notifications();
  second_count := public.sj_enqueue_due_reminder_notifications();
  if first_count <> 7 then
    raise exception 'expected seven first-time deliveries (six email, one push), received %', first_count;
  end if;
  if second_count <> 0 then
    raise exception 'expected second scan to enqueue zero duplicates, received %', second_count;
  end if;

  select count(*) into queued_count
  from public.sj_notification_deliveries
  where user_id=test_user and channel='email' and status='queued';
  if queued_count <> 3 then
    raise exception 'expected three primary queued email deliveries, received %', queued_count;
  end if;

  select id into pre_optout_delivery_id
  from public.sj_notification_deliveries
  where user_id=pre_optout_user and channel='email';
  select id into post_optout_delivery_id
  from public.sj_notification_deliveries
  where user_id=post_optout_user and channel='email';

  select id into push_delivery_id
  from public.sj_notification_deliveries
  where user_id=push_user and channel='push';
  if push_delivery_id is null then
    raise exception 'expected a queued push delivery for the multi-device user';
  end if;

  -- Revoking one of two devices must not cancel account-level push delivery.
  update public.sj_push_subscriptions
  set revoked_at=now()
  where id=push_subscription_one;
  if (select status from public.sj_notification_deliveries where id=push_delivery_id) <> 'queued' then
    raise exception 'revoking one device must not cancel while another subscription remains';
  end if;

  -- Revoking the last active device must cancel the queued push delivery.
  update public.sj_push_subscriptions
  set revoked_at=now()
  where id=push_subscription_two;
  if (select status from public.sj_notification_deliveries where id=push_delivery_id) <> 'cancelled' then
    raise exception 'revoking the last push subscription must cancel queued push delivery';
  end if;

  -- Opt out before claim: the preferences trigger must cancel in the same transaction.
  update public.sj_notification_preferences
  set email_enabled=false,updated_at=now()
  where user_id=pre_optout_user;
  if (select status from public.sj_notification_deliveries where id=pre_optout_delivery_id) <> 'cancelled' then
    raise exception 'pre-claim opt-out must immediately cancel the queued delivery';
  end if;
  if (select last_error_code from public.sj_notification_deliveries where id=pre_optout_delivery_id) <> 'user_opted_out' then
    raise exception 'pre-claim opt-out reason must be recorded';
  end if;

  -- Five eligible email deliveries remain: three primary, one pre-dispatch opt-out,
  -- and one in-flight completion case.
  select count(*) into first_claim_count
  from public.sj_claim_reminder_notifications(3,array['email']);
  select count(*) into second_claim_count
  from public.sj_claim_reminder_notifications(3,array['email']);
  if first_claim_count <> 3 or second_claim_count <> 2 then
    raise exception 'claim limit not respected: first %, second %', first_claim_count, second_claim_count;
  end if;

  if (select count(*) from public.sj_notification_deliveries
      where user_id=test_user and status='processing' and attempts=1) <> 3 then
    raise exception 'all primary deliveries should have been claimed exactly once';
  end if;
  if (select status from public.sj_notification_deliveries where id=post_optout_delivery_id) <> 'processing' then
    raise exception 'post-claim opt-out fixture should be processing';
  end if;

  select id into inflight_delivery_id
  from public.sj_notification_deliveries
  where user_id=inflight_user and channel='email';
  if (select status from public.sj_notification_deliveries where id=inflight_delivery_id) <> 'processing' then
    raise exception 'in-flight fixture should be processing';
  end if;

  -- The final consent check passed before provider dispatch. If opt-out races an
  -- already accepted provider request, completion must record the true outcome.
  if public.sj_is_reminder_notification_eligible(inflight_delivery_id) is not true then
    raise exception 'in-flight fixture should be eligible before dispatch';
  end if;
  update public.sj_notification_preferences
  set email_enabled=false,updated_at=now()
  where user_id=inflight_user;
  if (select status from public.sj_notification_deliveries where id=inflight_delivery_id) <> 'cancelled' then
    raise exception 'opt-out trigger should cancel the in-flight row before provider confirmation';
  end if;
  if public.sj_complete_reminder_notification(inflight_delivery_id,'provider-test-accepted-after-opt-out') is not true then
    raise exception 'provider-accepted in-flight delivery must reconcile to sent';
  end if;
  if (select status from public.sj_notification_deliveries where id=inflight_delivery_id) <> 'sent' then
    raise exception 'provider acceptance must be recorded as sent despite the racing opt-out';
  end if;

  -- Opt out after claim but before dispatch: the trigger cancels the processing row.
  update public.sj_notification_preferences
  set email_enabled=false,updated_at=now()
  where user_id=post_optout_user;
  if public.sj_is_reminder_notification_eligible(post_optout_delivery_id) is not false then
    raise exception 'eligibility must be false immediately after opt-out';
  end if;
  if (select status from public.sj_notification_deliveries where id=post_optout_delivery_id) <> 'cancelled' then
    raise exception 'post-claim opt-out must cancel a processing delivery';
  end if;

  -- Re-enabling later must not resurrect the cancelled notification.
  update public.sj_notification_preferences
  set email_enabled=true,updated_at=now()
  where user_id=post_optout_user;
  if (select status from public.sj_notification_deliveries where id=post_optout_delivery_id) <> 'cancelled' then
    raise exception 'cancelled delivery must not reactivate after re-consent';
  end if;

  select id into complete_id
  from public.sj_notification_deliveries
  where user_id=test_user
  order by created_at,id
  limit 1;
  select id into retry_id
  from public.sj_notification_deliveries
  where user_id=test_user and id<>complete_id
  order by created_at,id
  limit 1;
  select id into untouched_id
  from public.sj_notification_deliveries
  where user_id=test_user and id not in (complete_id,retry_id)
  order by created_at,id
  limit 1;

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

  update public.sj_notification_deliveries
  set next_attempt_at=now()-interval '1 second'
  where id=retry_id;

  select count(*) into retry_claim_count
  from public.sj_claim_reminder_notifications(1,array['email'])
  where id=retry_id;
  if retry_claim_count <> 1 then
    raise exception 'eligible retry should be claimable once';
  end if;
  if (select attempts from public.sj_notification_deliveries where id=retry_id) <> 2 then
    raise exception 'retry claim should increment attempts to 2';
  end if;

  -- Simulate the fifth attempt to verify the terminal failed state.
  update public.sj_notification_deliveries
  set attempts=5
  where id=retry_id and status='processing';
  if public.sj_fail_reminder_notification(retry_id,'provider_test_exhausted') is not true then
    raise exception 'terminal failure transition should return true';
  end if;
  if (select status from public.sj_notification_deliveries where id=retry_id) <> 'failed' then
    raise exception 'fifth failed attempt must move delivery to failed';
  end if;
  if (select status from public.sj_notification_deliveries where id=untouched_id) <> 'processing' then
    raise exception 'third primary delivery should remain processing';
  end if;

  raise notice 'notification idempotency, opt-out, claim, completion and retry tests passed';
end
$test$;

rollback;
