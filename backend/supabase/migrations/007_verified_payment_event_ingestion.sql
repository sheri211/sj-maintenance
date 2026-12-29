-- Provider-neutral, server-only ingestion of cryptographically verified payment events.
-- The real provider adapter MUST verify signature and timestamp before calling this function.
-- This function enforces idempotency, order matching, amount/currency checks, state transitions
-- and audit logging. It does not verify provider cryptography or grant entitlements.
begin;

alter table public.sj_payment_provider_events
  add column if not exists provider_order_ref text,
  add column if not exists amount_minor bigint,
  add column if not exists currency char(3),
  add column if not exists provider_occurred_at timestamptz,
  add column if not exists processing_status text not null default 'received';

do $sj$
begin
  if not exists (select 1 from pg_constraint where conrelid='public.sj_payment_provider_events'::regclass and conname='sj_payment_provider_events_processing_status') then
    alter table public.sj_payment_provider_events add constraint sj_payment_provider_events_processing_status
      check (processing_status in ('received','processed','rejected','ignored')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.sj_payment_provider_events'::regclass and conname='sj_payment_provider_events_amount_positive') then
    alter table public.sj_payment_provider_events add constraint sj_payment_provider_events_amount_positive
      check (amount_minor is null or amount_minor > 0) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.sj_payment_provider_events'::regclass and conname='sj_payment_provider_events_currency_format') then
    alter table public.sj_payment_provider_events add constraint sj_payment_provider_events_currency_format
      check (currency is null or currency ~ '^[A-Z]{3}$') not valid;
  end if;
end;
$sj$;

create index if not exists sj_payment_events_status_received_idx
  on public.sj_payment_provider_events(processing_status, received_at)
  where processing_status in ('received','rejected','ignored');

create or replace function public.sj_apply_verified_payment_event(
  requested_order_id uuid,
  requested_provider_key text,
  requested_event_id text,
  requested_event_type text,
  requested_normalized_status text,
  requested_provider_order_ref text,
  requested_amount_minor bigint,
  requested_currency text,
  requested_occurred_at timestamptz,
  requested_redacted_payload jsonb default '{}'::jsonb
)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $sj$
declare
  target_order public.sj_payment_orders%rowtype;
  inserted_event_id uuid;
  outcome text;
  error_code text;
  can_transition boolean := false;
begin
  if requested_provider_key is null or char_length(btrim(requested_provider_key)) not between 1 and 80
     or requested_event_id is null or char_length(btrim(requested_event_id)) not between 1 and 200
     or requested_event_type is null or char_length(btrim(requested_event_type)) not between 1 and 120 then
    raise exception 'invalid provider event identity' using errcode = '22023';
  end if;
  if requested_normalized_status is null or requested_normalized_status not in ('pending','paid','failed','cancelled','refunded','disputed') then
    raise exception 'unsupported normalized payment status' using errcode = '22023';
  end if;
  if requested_provider_order_ref is null or char_length(btrim(requested_provider_order_ref)) not between 1 and 200
     or requested_amount_minor is null or requested_amount_minor <= 0
     or requested_currency is null or requested_currency !~ '^[A-Z]{3}$'
     or requested_occurred_at is null or requested_occurred_at > now() + interval '5 minutes'
     or requested_redacted_payload is null or jsonb_typeof(requested_redacted_payload) <> 'object'
     or pg_column_size(requested_redacted_payload) > 65536 then
    raise exception 'invalid normalized payment event fields' using errcode = '22023';
  end if;

  select * into target_order from public.sj_payment_orders where id=requested_order_id for update;
  if not found then raise exception 'payment order not found' using errcode = 'P0002'; end if;

  insert into public.sj_payment_provider_events(
    payment_order_id,provider_key,provider_event_id,event_type,signature_verified,
    payload_redacted,provider_order_ref,amount_minor,currency,provider_occurred_at,processing_status
  ) values (
    requested_order_id,requested_provider_key,requested_event_id,requested_event_type,true,
    requested_redacted_payload,requested_provider_order_ref,requested_amount_minor,
    requested_currency,requested_occurred_at,'received'
  ) on conflict (provider_key,provider_event_id) do nothing
  returning id into inserted_event_id;

  if inserted_event_id is null then return 'duplicate'; end if;

  if target_order.provider_key <> requested_provider_key then
    error_code := 'provider_mismatch';
  elsif target_order.provider_order_ref is null or target_order.provider_order_ref <> requested_provider_order_ref then
    error_code := 'provider_order_reference_mismatch';
  elsif target_order.amount_minor <> requested_amount_minor then
    error_code := 'amount_mismatch';
  elsif target_order.currency <> requested_currency then
    error_code := 'currency_mismatch';
  end if;

  if error_code is not null then
    update public.sj_payment_provider_events set processing_status='rejected',
      processing_error_code=error_code,processed_at=now() where id=inserted_event_id;
    insert into public.sj_audit_events(organization_id,action,resource_type,resource_id,result,redacted_metadata)
    values(target_order.organization_id,'billing.payment_event_rejected','payment_order',
      requested_order_id::text,'failure',
      jsonb_build_object('provider_key',requested_provider_key,'event_id',requested_event_id,'reason',error_code));
    return 'rejected';
  end if;

  can_transition :=
    (target_order.status='created' and requested_normalized_status in ('pending','paid','failed','cancelled'))
    or (target_order.status='pending' and requested_normalized_status in ('paid','failed','cancelled'))
    or (target_order.status='paid' and requested_normalized_status in ('refunded','disputed'))
    or (target_order.status='disputed' and requested_normalized_status='refunded');

  if target_order.status=requested_normalized_status then
    outcome := 'processed';
  elsif can_transition then
    update public.sj_payment_orders set status=requested_normalized_status,updated_at=now()
      where id=requested_order_id;
    outcome := 'processed';
  else
    outcome := 'ignored';
    error_code := 'invalid_or_out_of_order_transition';
  end if;

  update public.sj_payment_provider_events set processing_status=outcome,
    processing_error_code=error_code,processed_at=now() where id=inserted_event_id;
  insert into public.sj_audit_events(organization_id,action,resource_type,resource_id,result,redacted_metadata)
  values(target_order.organization_id,
    case when outcome='processed' then 'billing.payment_event_applied' else 'billing.payment_event_ignored' end,
    'payment_order',requested_order_id::text,
    case when outcome='processed' then 'success' else 'failure' end,
    jsonb_build_object('provider_key',requested_provider_key,'event_id',requested_event_id,
      'from_status',target_order.status,'requested_status',requested_normalized_status,'reason',error_code));
  return outcome;
end;
$sj$;

revoke all on function public.sj_apply_verified_payment_event(uuid,text,text,text,text,text,bigint,text,timestamptz,jsonb)
  from public,anon,authenticated;
grant execute on function public.sj_apply_verified_payment_event(uuid,text,text,text,text,text,bigint,text,timestamptz,jsonb)
  to service_role;
comment on function public.sj_apply_verified_payment_event(uuid,text,text,text,text,text,bigint,text,timestamptz,jsonb)
  is 'Service-role-only normalized payment event handler. Caller must verify provider signature and replay timestamp first. Enforces idempotency, order/provider/reference/amount/currency matching and monotonic status transitions. Does not grant entitlements.';

commit;
