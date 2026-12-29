-- Provider-neutral payment event ingestion integration test. Run after migrations 001 through 007.
\set ON_ERROR_STOP on
begin;
set role service_role;
do $sj$
declare
  order_id uuid := gen_random_uuid();
  result text;
  current_status text;
begin
  insert into public.sj_payment_orders(id,user_id,plan_key,amount_minor,currency,status,provider_key,provider_order_ref)
  values(order_id,'11111111-1111-4111-8111-111111111111','plus',2500,'EUR','pending','provider-neutral-test','merchant-order-007');

  result := public.sj_apply_verified_payment_event(order_id,'provider-neutral-test','evt-paid-001','payment.succeeded','paid','merchant-order-007',2500,'EUR',now(),jsonb_build_object('event','payment.succeeded','amount',2500));
  if result <> 'processed' then raise exception 'verified paid event was not processed: %',result; end if;

  result := public.sj_apply_verified_payment_event(order_id,'provider-neutral-test','evt-paid-001','payment.succeeded','paid','merchant-order-007',2500,'EUR',now(),jsonb_build_object('event','payment.succeeded','amount',2500));
  if result <> 'duplicate' then raise exception 'duplicate event was not idempotent: %',result; end if;

  result := public.sj_apply_verified_payment_event(order_id,'provider-neutral-test','evt-stale-pending-002','payment.pending','pending','merchant-order-007',2500,'EUR',now(),jsonb_build_object('event','payment.pending'));
  if result <> 'ignored' then raise exception 'out-of-order pending event was not ignored: %',result; end if;

  result := public.sj_apply_verified_payment_event(order_id,'provider-neutral-test','evt-bad-amount-003','payment.succeeded','paid','merchant-order-007',2501,'EUR',now(),jsonb_build_object('event','payment.succeeded','amount',2501));
  if result <> 'rejected' then raise exception 'mismatched amount was not rejected: %',result; end if;

  select status into current_status from public.sj_payment_orders where id=order_id;
  if current_status <> 'paid' then raise exception 'order state changed unexpectedly: %',current_status; end if;

  result := public.sj_apply_verified_payment_event(order_id,'provider-neutral-test','evt-refund-004','payment.refunded','refunded','merchant-order-007',2500,'EUR',now(),jsonb_build_object('event','payment.refunded'));
  if result <> 'processed' then raise exception 'refund transition was not processed: %',result; end if;

  result := public.sj_apply_verified_payment_event(order_id,'provider-neutral-test','evt-late-failure-005','payment.failed','failed','merchant-order-007',2500,'EUR',now(),jsonb_build_object('event','payment.failed'));
  if result <> 'ignored' then raise exception 'late failure event should not reverse a refund: %',result; end if;

  if (select count(*) from public.sj_payment_provider_events where payment_order_id=order_id) <> 5 then raise exception 'expected five unique provider events'; end if;
  if (select count(*) from public.sj_payment_provider_events where payment_order_id=order_id and signature_verified) <> 5 then raise exception 'verified-event marker missing'; end if;
  if (select count(*) from public.sj_audit_events where resource_id=order_id::text) < 5 then raise exception 'payment event audit trail incomplete'; end if;
end;
$sj$;
rollback;
