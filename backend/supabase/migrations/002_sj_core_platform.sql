-- SJ Maintenance core multi-tenant schema.
-- This migration is code-only until applied and tested in an owner-controlled Supabase project.
-- Sensitive vehicle identifiers must be encrypted by a trusted client/backend before storage.
begin;

create or replace function public.sj_touch_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Prevent clients from moving an existing record between tenants or changing its creator.
-- This is defense in depth in addition to row-level policies.
create or replace function public.sj_prevent_tenant_scope_change()
returns trigger
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $sj$
declare
  old_row jsonb := to_jsonb(old);
  new_row jsonb := to_jsonb(new);
  protected_field text;
begin
  foreach protected_field in array array['id','organization_id','created_by','uploaded_by']
  loop
    if old_row ? protected_field
       and new_row ? protected_field
       and old_row -> protected_field is distinct from new_row -> protected_field then
      raise exception 'immutable ownership/scope field: %', protected_field using errcode = '42501';
    end if;
  end loop;
  return new;
end;
$sj$;

create table if not exists public.sj_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  locale text not null default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sj_profiles_locale_format check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$')
);

create table if not exists public.sj_organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sj_organizations_name_length check (char_length(btrim(name)) between 2 and 120),
  constraint sj_organizations_id_id_unique unique (id, created_by)
);

create table if not exists public.sj_organization_members (
  organization_id uuid not null references public.sj_organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'viewer',
  added_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id),
  constraint sj_organization_members_role check (role in ('owner','admin','technician','fleet_manager','viewer'))
);

create or replace function public.sj_is_org_member(target_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select exists (
    select 1
    from public.sj_organization_members m
    where m.organization_id = target_organization_id
      and m.user_id = auth.uid()
  );
$$;

create or replace function public.sj_has_org_role(target_organization_id uuid, allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select exists (
    select 1
    from public.sj_organization_members m
    where m.organization_id = target_organization_id
      and m.user_id = auth.uid()
      and m.role = any(allowed_roles)
  );
$$;

-- Creating an organization and its first owner membership is atomic.
create or replace function public.sj_create_organization(organization_name text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  current_user_id uuid := auth.uid();
  new_organization_id uuid;
  clean_name text := btrim(coalesce(organization_name, ''));
begin
  if current_user_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if char_length(clean_name) < 2 or char_length(clean_name) > 120 then
    raise exception 'organization name must contain 2 to 120 characters' using errcode = '22023';
  end if;

  insert into public.sj_organizations (name, created_by)
  values (clean_name, current_user_id)
  returning id into new_organization_id;

  insert into public.sj_organization_members (organization_id, user_id, role, added_by)
  values (new_organization_id, current_user_id, 'owner', current_user_id);

  return new_organization_id;
end;
$$;

revoke all on function public.sj_is_org_member(uuid) from public;
revoke all on function public.sj_has_org_role(uuid, text[]) from public;
revoke all on function public.sj_create_organization(text) from public;
grant execute on function public.sj_is_org_member(uuid) to authenticated;
grant execute on function public.sj_has_org_role(uuid, text[]) to authenticated;
grant execute on function public.sj_create_organization(text) to authenticated;

create table if not exists public.sj_vehicles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.sj_organizations(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete restrict,
  make text not null,
  model text not null,
  trim text,
  model_year smallint,
  production_date date,
  market text,
  body_type text,
  engine_code text,
  transmission_code text,
  platform_code text,
  chassis_code text,
  -- Do not store plaintext VIN or registration plate.
  -- Ciphertext is encrypted by a trusted client/backend; lookup hash must be keyed HMAC.
  vin_ciphertext bytea,
  vin_lookup_hmac bytea,
  plate_ciphertext bytea,
  odometer_km bigint check (odometer_km is null or odometer_km >= 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint sj_vehicles_make_length check (char_length(btrim(make)) between 1 and 100),
  constraint sj_vehicles_model_length check (char_length(btrim(model)) between 1 and 120),
  constraint sj_vehicles_model_year check (model_year is null or model_year between 1886 and 2200),
  constraint sj_vehicles_metadata_object check (jsonb_typeof(metadata) = 'object'),
  constraint sj_vehicles_id_org_unique unique (id, organization_id)
);

create table if not exists public.sj_service_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  vehicle_id uuid not null,
  created_by uuid not null references auth.users(id) on delete restrict,
  service_date date not null,
  service_type text not null,
  description text,
  odometer_km bigint check (odometer_km is null or odometer_km >= 0),
  amount_minor bigint check (amount_minor is null or amount_minor >= 0),
  currency char(3),
  source_reference text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sj_service_records_vehicle_org_fk foreign key (vehicle_id, organization_id)
    references public.sj_vehicles(id, organization_id) on delete cascade,
  constraint sj_service_records_metadata_object check (jsonb_typeof(metadata) = 'object'),
  constraint sj_service_records_currency_format check (currency is null or currency ~ '^[A-Z]{3}$')
);

create table if not exists public.sj_maintenance_reminders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  vehicle_id uuid not null,
  created_by uuid not null references auth.users(id) on delete restrict,
  title text not null,
  due_on date,
  due_odometer_km bigint check (due_odometer_km is null or due_odometer_km >= 0),
  status text not null default 'open',
  completed_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sj_maintenance_reminders_vehicle_org_fk foreign key (vehicle_id, organization_id)
    references public.sj_vehicles(id, organization_id) on delete cascade,
  constraint sj_maintenance_reminders_status check (status in ('open','done','cancelled')),
  constraint sj_maintenance_reminders_title_length check (char_length(btrim(title)) between 1 and 180),
  constraint sj_maintenance_reminders_metadata_object check (jsonb_typeof(metadata) = 'object')
);

create table if not exists public.sj_vehicle_inspections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  vehicle_id uuid not null,
  created_by uuid not null references auth.users(id) on delete restrict,
  inspected_at timestamptz not null,
  odometer_km bigint check (odometer_km is null or odometer_km >= 0),
  checks jsonb not null default '{}'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sj_vehicle_inspections_vehicle_org_fk foreign key (vehicle_id, organization_id)
    references public.sj_vehicles(id, organization_id) on delete cascade,
  constraint sj_vehicle_inspections_checks_object check (jsonb_typeof(checks) = 'object')
);

create table if not exists public.sj_diagnostic_sessions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  vehicle_id uuid,
  created_by uuid not null references auth.users(id) on delete restrict,
  status text not null default 'created',
  platform text,
  app_version text,
  adapter_vendor text,
  adapter_model text,
  adapter_firmware text,
  transport text,
  protocol text,
  started_at timestamptz,
  ended_at timestamptz,
  summary jsonb not null default '{}'::jsonb,
  encrypted_trace_object_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sj_diagnostic_sessions_vehicle_org_fk foreign key (vehicle_id, organization_id)
    references public.sj_vehicles(id, organization_id) on delete set null (vehicle_id),
  constraint sj_diagnostic_sessions_status check (status in ('created','running','completed','failed','cancelled')),
  constraint sj_diagnostic_sessions_time_order check (ended_at is null or started_at is null or ended_at >= started_at),
  constraint sj_diagnostic_sessions_summary_object check (jsonb_typeof(summary) = 'object'),
  constraint sj_diagnostic_sessions_id_org_unique unique (id, organization_id)
);

create table if not exists public.sj_diagnostic_dtc_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  session_id uuid not null,
  module_address text,
  module_name text,
  dtc_code text not null,
  dtc_status text,
  source_class text not null default 'generic',
  description text,
  source_id text,
  freeze_frame jsonb,
  observed_at timestamptz not null default now(),
  constraint sj_diagnostic_dtc_events_session_org_fk foreign key (session_id, organization_id)
    references public.sj_diagnostic_sessions(id, organization_id) on delete cascade,
  constraint sj_diagnostic_dtc_events_source_class check (source_class in ('generic','manufacturer','unknown')),
  constraint sj_diagnostic_dtc_events_freeze_frame_object check (freeze_frame is null or jsonb_typeof(freeze_frame) = 'object')
);

create table if not exists public.sj_technical_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  title text not null,
  category text not null,
  source_url text,
  source_id text,
  rights_status text not null default 'unknown',
  vehicle_applicability jsonb not null default '{}'::jsonb,
  object_key text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  sha256 char(64) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sj_technical_documents_rights check (rights_status in ('unknown','personal_use_only','licensed_redistribution','public_domain','creative_commons','owner_created')),
  constraint sj_technical_documents_applicability_object check (jsonb_typeof(vehicle_applicability) = 'object')
);

create table if not exists public.sj_device_registrations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  organization_id uuid references public.sj_organizations(id) on delete cascade,
  device_public_id text not null,
  platform text not null,
  app_version text,
  label text,
  last_seen_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint sj_device_registrations_user_device_unique unique (user_id, device_public_id)
);

-- Billing records are written only by trusted server-side payment processing.
create table if not exists public.sj_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  organization_id uuid references public.sj_organizations(id) on delete set null,
  plan_key text not null,
  provider_key text not null,
  provider_customer_ref text,
  provider_subscription_ref text,
  status text not null,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sj_subscriptions_owner_required check (user_id is not null or organization_id is not null),
  constraint sj_subscriptions_status check (status in ('incomplete','trialing','active','past_due','cancelled','expired','refunded'))
);

create table if not exists public.sj_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  organization_id uuid references public.sj_organizations(id) on delete cascade,
  feature_key text not null,
  source_subscription_id uuid references public.sj_subscriptions(id) on delete set null,
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint sj_entitlements_owner_required check (user_id is not null or organization_id is not null),
  constraint sj_entitlements_metadata_object check (jsonb_typeof(metadata) = 'object')
);

create table if not exists public.sj_payment_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  plan_key text not null,
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'created',
  provider_key text not null,
  provider_order_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sj_payment_orders_status check (status in ('created','pending','paid','failed','cancelled','refunded','disputed'))
);

create table if not exists public.sj_payment_provider_events (
  id uuid primary key default gen_random_uuid(),
  payment_order_id uuid references public.sj_payment_orders(id) on delete set null,
  provider_key text not null,
  provider_event_id text not null,
  event_type text not null,
  signature_verified boolean not null default false,
  payload_redacted jsonb not null default '{}'::jsonb,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_error_code text,
  constraint sj_payment_provider_events_provider_event_unique unique (provider_key, provider_event_id),
  constraint sj_payment_provider_events_payload_object check (jsonb_typeof(payload_redacted) = 'object')
);

create table if not exists public.sj_audit_events (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  organization_id uuid references public.sj_organizations(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id text,
  result text not null,
  request_id text,
  redacted_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint sj_audit_events_result check (result in ('allowed','denied','success','failure')),
  constraint sj_audit_events_metadata_object check (jsonb_typeof(redacted_metadata) = 'object')
);

-- Useful query indexes.
create index if not exists sj_org_members_user_idx on public.sj_organization_members(user_id, organization_id);
create index if not exists sj_vehicles_org_make_model_idx on public.sj_vehicles(organization_id, make, model);
create index if not exists sj_vehicles_vin_hmac_idx on public.sj_vehicles(organization_id, vin_lookup_hmac) where vin_lookup_hmac is not null;
create index if not exists sj_service_records_vehicle_date_idx on public.sj_service_records(organization_id, vehicle_id, service_date desc);
create index if not exists sj_reminders_org_due_idx on public.sj_maintenance_reminders(organization_id, due_on) where status = 'open';
create index if not exists sj_inspections_vehicle_date_idx on public.sj_vehicle_inspections(organization_id, vehicle_id, inspected_at desc);
create index if not exists sj_diag_sessions_vehicle_started_idx on public.sj_diagnostic_sessions(organization_id, vehicle_id, started_at desc);
create index if not exists sj_dtc_session_code_idx on public.sj_diagnostic_dtc_events(organization_id, session_id, dtc_code);
create index if not exists sj_technical_docs_org_created_idx on public.sj_technical_documents(organization_id, created_at desc);
create index if not exists sj_devices_user_revoked_idx on public.sj_device_registrations(user_id, revoked_at);
create index if not exists sj_subscriptions_user_status_idx on public.sj_subscriptions(user_id, status);
create index if not exists sj_entitlements_user_feature_idx on public.sj_entitlements(user_id, feature_key, expires_at);
create index if not exists sj_payment_orders_user_created_idx on public.sj_payment_orders(user_id, created_at desc);
create unique index if not exists sj_subscriptions_provider_ref_unique on public.sj_subscriptions(provider_key, provider_subscription_ref) where provider_subscription_ref is not null;
create index if not exists sj_payment_events_order_idx on public.sj_payment_provider_events(payment_order_id, received_at desc);

-- Enable row-level security on every tenant/customer table.
alter table public.sj_profiles enable row level security;
alter table public.sj_organizations enable row level security;
alter table public.sj_organization_members enable row level security;
alter table public.sj_vehicles enable row level security;
alter table public.sj_service_records enable row level security;
alter table public.sj_maintenance_reminders enable row level security;
alter table public.sj_vehicle_inspections enable row level security;
alter table public.sj_diagnostic_sessions enable row level security;
alter table public.sj_diagnostic_dtc_events enable row level security;
alter table public.sj_technical_documents enable row level security;
alter table public.sj_device_registrations enable row level security;
alter table public.sj_subscriptions enable row level security;
alter table public.sj_entitlements enable row level security;
alter table public.sj_payment_orders enable row level security;
alter table public.sj_payment_provider_events enable row level security;
alter table public.sj_audit_events enable row level security;

-- Remove broad default grants before granting only intended client operations.
revoke all on public.sj_profiles, public.sj_organizations, public.sj_organization_members,
  public.sj_vehicles, public.sj_service_records, public.sj_maintenance_reminders,
  public.sj_vehicle_inspections, public.sj_diagnostic_sessions,
  public.sj_diagnostic_dtc_events, public.sj_technical_documents,
  public.sj_device_registrations, public.sj_subscriptions, public.sj_entitlements,
  public.sj_payment_orders, public.sj_payment_provider_events, public.sj_audit_events
  from anon, authenticated;

grant select, insert, update on public.sj_profiles to authenticated;
grant select, delete on public.sj_organizations to authenticated;
grant update (name) on public.sj_organizations to authenticated;
grant select on public.sj_organization_members to authenticated;
grant select, insert, update, delete on public.sj_vehicles to authenticated;
grant select, insert, update, delete on public.sj_service_records to authenticated;
grant select, insert, update, delete on public.sj_maintenance_reminders to authenticated;
grant select, insert, update, delete on public.sj_vehicle_inspections to authenticated;
grant select, insert, update, delete on public.sj_diagnostic_sessions to authenticated;
grant select, insert, update, delete on public.sj_diagnostic_dtc_events to authenticated;
grant select, insert, update, delete on public.sj_technical_documents to authenticated;
grant select, insert, update, delete on public.sj_device_registrations to authenticated;
grant select on public.sj_subscriptions, public.sj_entitlements, public.sj_payment_orders to authenticated;

-- Backend-only tables: never expose payment payloads or audit mutation to app clients.
grant all on public.sj_payment_provider_events, public.sj_audit_events to service_role;
grant all on public.sj_subscriptions, public.sj_entitlements, public.sj_payment_orders to service_role;

-- Profiles: users can see and modify only their own profile.
drop policy if exists sj_profiles_select_own on public.sj_profiles;
create policy sj_profiles_select_own on public.sj_profiles for select to authenticated using (user_id = auth.uid());
drop policy if exists sj_profiles_insert_own on public.sj_profiles;
create policy sj_profiles_insert_own on public.sj_profiles for insert to authenticated with check (user_id = auth.uid());
drop policy if exists sj_profiles_update_own on public.sj_profiles;
create policy sj_profiles_update_own on public.sj_profiles for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Organizations and membership visibility.
drop policy if exists sj_organizations_select_member on public.sj_organizations;
create policy sj_organizations_select_member on public.sj_organizations for select to authenticated using (public.sj_is_org_member(id));
drop policy if exists sj_organizations_update_admin on public.sj_organizations;
create policy sj_organizations_update_admin on public.sj_organizations for update to authenticated using (public.sj_has_org_role(id, array['owner','admin'])) with check (public.sj_has_org_role(id, array['owner','admin']));
drop policy if exists sj_organizations_delete_owner on public.sj_organizations;
create policy sj_organizations_delete_owner on public.sj_organizations for delete to authenticated using (public.sj_has_org_role(id, array['owner']));
drop policy if exists sj_members_select_member on public.sj_organization_members;
create policy sj_members_select_member on public.sj_organization_members for select to authenticated using (public.sj_is_org_member(organization_id));

-- Vehicle records.
drop policy if exists sj_vehicles_select_member on public.sj_vehicles;
create policy sj_vehicles_select_member on public.sj_vehicles for select to authenticated using (public.sj_is_org_member(organization_id));
drop policy if exists sj_vehicles_insert_operator on public.sj_vehicles;
create policy sj_vehicles_insert_operator on public.sj_vehicles for insert to authenticated with check (created_by = auth.uid() and public.sj_has_org_role(organization_id, array['owner','admin','technician','fleet_manager']));
drop policy if exists sj_vehicles_update_operator on public.sj_vehicles;
create policy sj_vehicles_update_operator on public.sj_vehicles for update to authenticated using (public.sj_has_org_role(organization_id, array['owner','admin','technician','fleet_manager'])) with check (public.sj_has_org_role(organization_id, array['owner','admin','technician','fleet_manager']));
drop policy if exists sj_vehicles_delete_admin on public.sj_vehicles;
create policy sj_vehicles_delete_admin on public.sj_vehicles for delete to authenticated using (public.sj_has_org_role(organization_id, array['owner','admin']));

-- Service records, reminders and inspections.
drop policy if exists sj_services_select_member on public.sj_service_records;
create policy sj_services_select_member on public.sj_service_records for select to authenticated using (public.sj_is_org_member(organization_id));
drop policy if exists sj_services_insert_operator on public.sj_service_records;
create policy sj_services_insert_operator on public.sj_service_records for insert to authenticated
  with check (created_by = auth.uid() and public.sj_has_org_role(organization_id, array['owner','admin','technician']));
drop policy if exists sj_services_update_operator on public.sj_service_records;
create policy sj_services_update_operator on public.sj_service_records for update to authenticated
  using (public.sj_has_org_role(organization_id, array['owner','admin','technician']))
  with check (public.sj_has_org_role(organization_id, array['owner','admin','technician']));
drop policy if exists sj_services_delete_operator on public.sj_service_records;
create policy sj_services_delete_operator on public.sj_service_records for delete to authenticated
  using (public.sj_has_org_role(organization_id, array['owner','admin','technician']));

drop policy if exists sj_reminders_select_member on public.sj_maintenance_reminders;
create policy sj_reminders_select_member on public.sj_maintenance_reminders for select to authenticated using (public.sj_is_org_member(organization_id));
drop policy if exists sj_reminders_insert_operator on public.sj_maintenance_reminders;
create policy sj_reminders_insert_operator on public.sj_maintenance_reminders for insert to authenticated
  with check (created_by = auth.uid() and public.sj_has_org_role(organization_id, array['owner','admin','technician','fleet_manager']));
drop policy if exists sj_reminders_update_operator on public.sj_maintenance_reminders;
create policy sj_reminders_update_operator on public.sj_maintenance_reminders for update to authenticated
  using (public.sj_has_org_role(organization_id, array['owner','admin','technician','fleet_manager']))
  with check (public.sj_has_org_role(organization_id, array['owner','admin','technician','fleet_manager']));
drop policy if exists sj_reminders_delete_operator on public.sj_maintenance_reminders;
create policy sj_reminders_delete_operator on public.sj_maintenance_reminders for delete to authenticated
  using (public.sj_has_org_role(organization_id, array['owner','admin','technician','fleet_manager']));

drop policy if exists sj_inspections_select_member on public.sj_vehicle_inspections;
create policy sj_inspections_select_member on public.sj_vehicle_inspections for select to authenticated using (public.sj_is_org_member(organization_id));
drop policy if exists sj_inspections_insert_technician on public.sj_vehicle_inspections;
create policy sj_inspections_insert_technician on public.sj_vehicle_inspections for insert to authenticated
  with check (created_by = auth.uid() and public.sj_has_org_role(organization_id, array['owner','admin','technician']));
drop policy if exists sj_inspections_update_technician on public.sj_vehicle_inspections;
create policy sj_inspections_update_technician on public.sj_vehicle_inspections for update to authenticated
  using (public.sj_has_org_role(organization_id, array['owner','admin','technician']))
  with check (public.sj_has_org_role(organization_id, array['owner','admin','technician']));
drop policy if exists sj_inspections_delete_technician on public.sj_vehicle_inspections;
create policy sj_inspections_delete_technician on public.sj_vehicle_inspections for delete to authenticated
  using (public.sj_has_org_role(organization_id, array['owner','admin','technician']));

-- Diagnostic sessions and DTC events.
drop policy if exists sj_diag_sessions_select_member on public.sj_diagnostic_sessions;
create policy sj_diag_sessions_select_member on public.sj_diagnostic_sessions for select to authenticated using (public.sj_is_org_member(organization_id));
drop policy if exists sj_diag_sessions_insert_operator on public.sj_diagnostic_sessions;
create policy sj_diag_sessions_insert_operator on public.sj_diagnostic_sessions for insert to authenticated
  with check (created_by = auth.uid() and public.sj_has_org_role(organization_id, array['owner','admin','technician']));
drop policy if exists sj_diag_sessions_update_operator on public.sj_diagnostic_sessions;
create policy sj_diag_sessions_update_operator on public.sj_diagnostic_sessions for update to authenticated
  using (public.sj_has_org_role(organization_id, array['owner','admin','technician']))
  with check (public.sj_has_org_role(organization_id, array['owner','admin','technician']));
drop policy if exists sj_diag_sessions_delete_operator on public.sj_diagnostic_sessions;
create policy sj_diag_sessions_delete_operator on public.sj_diagnostic_sessions for delete to authenticated
  using (public.sj_has_org_role(organization_id, array['owner','admin','technician']));

drop policy if exists sj_dtc_select_member on public.sj_diagnostic_dtc_events;
create policy sj_dtc_select_member on public.sj_diagnostic_dtc_events for select to authenticated using (public.sj_is_org_member(organization_id));
drop policy if exists sj_dtc_write_operator on public.sj_diagnostic_dtc_events;
create policy sj_dtc_write_operator on public.sj_diagnostic_dtc_events for all to authenticated
  using (public.sj_has_org_role(organization_id, array['owner','admin','technician']))
  with check (public.sj_has_org_role(organization_id, array['owner','admin','technician']));

-- User/workshop technical documents are private metadata. This does not grant redistribution rights.
drop policy if exists sj_technical_docs_select_member on public.sj_technical_documents;
create policy sj_technical_docs_select_member on public.sj_technical_documents for select to authenticated using (public.sj_is_org_member(organization_id));
drop policy if exists sj_technical_docs_insert_operator on public.sj_technical_documents;
create policy sj_technical_docs_insert_operator on public.sj_technical_documents for insert to authenticated
  with check (uploaded_by = auth.uid() and public.sj_has_org_role(organization_id, array['owner','admin','technician']));
drop policy if exists sj_technical_docs_update_operator on public.sj_technical_documents;
create policy sj_technical_docs_update_operator on public.sj_technical_documents for update to authenticated
  using (public.sj_has_org_role(organization_id, array['owner','admin','technician']))
  with check (public.sj_has_org_role(organization_id, array['owner','admin','technician']));
drop policy if exists sj_technical_docs_delete_operator on public.sj_technical_documents;
create policy sj_technical_docs_delete_operator on public.sj_technical_documents for delete to authenticated
  using (public.sj_has_org_role(organization_id, array['owner','admin','technician']));

-- A user can see/manage only their own registered devices in an organization they belong to.
drop policy if exists sj_devices_select_own on public.sj_device_registrations;
create policy sj_devices_select_own on public.sj_device_registrations for select to authenticated
  using (user_id = auth.uid() and (organization_id is null or public.sj_is_org_member(organization_id)));
drop policy if exists sj_devices_insert_own on public.sj_device_registrations;
create policy sj_devices_insert_own on public.sj_device_registrations for insert to authenticated
  with check (user_id = auth.uid() and (organization_id is null or public.sj_is_org_member(organization_id)));
drop policy if exists sj_devices_update_own on public.sj_device_registrations;
create policy sj_devices_update_own on public.sj_device_registrations for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and (organization_id is null or public.sj_is_org_member(organization_id)));
drop policy if exists sj_devices_delete_own on public.sj_device_registrations;
create policy sj_devices_delete_own on public.sj_device_registrations for delete to authenticated using (user_id = auth.uid());

-- Billing state is readable but not mutable by clients.
drop policy if exists sj_subscriptions_read_owner on public.sj_subscriptions;
create policy sj_subscriptions_read_owner on public.sj_subscriptions for select to authenticated
  using (user_id = auth.uid() or (organization_id is not null and public.sj_has_org_role(organization_id, array['owner','admin'])));
drop policy if exists sj_entitlements_read_owner on public.sj_entitlements;
create policy sj_entitlements_read_owner on public.sj_entitlements for select to authenticated
  using (user_id = auth.uid() or (organization_id is not null and public.sj_has_org_role(organization_id, array['owner','admin'])));
drop policy if exists sj_payment_orders_read_owner on public.sj_payment_orders;
create policy sj_payment_orders_read_owner on public.sj_payment_orders for select to authenticated using (user_id = auth.uid());

-- Payment provider events and security audit events deliberately have no authenticated policies.
-- Only a trusted backend using the service role may read/write those tables.

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'sj_profiles','sj_organizations','sj_organization_members','sj_vehicles',
    'sj_service_records','sj_maintenance_reminders','sj_vehicle_inspections',
    'sj_diagnostic_sessions','sj_technical_documents',
    'sj_device_registrations','sj_subscriptions','sj_entitlements','sj_payment_orders'
  ]
  loop
    execute format('drop trigger if exists %I on public.%I', table_name || '_touch_updated_at', table_name);
    execute format('create trigger %I before update on public.%I for each row execute function public.sj_touch_updated_at()', table_name || '_touch_updated_at', table_name);
  end loop;
end;
$$;

-- Tenant and creator identity are immutable after insertion. Use explicit transfer workflows
-- in a future audited RPC rather than allowing ordinary row updates to move records.
do $sj$
declare
  table_name text;
begin
  foreach table_name in array array[
    'sj_vehicles','sj_service_records','sj_maintenance_reminders',
    'sj_vehicle_inspections','sj_diagnostic_sessions',
    'sj_diagnostic_dtc_events','sj_technical_documents'
  ]
  loop
    execute format('drop trigger if exists %I on public.%I', table_name || '_protect_scope', table_name);
    execute format('create trigger %I before update on public.%I for each row execute function public.sj_prevent_tenant_scope_change()', table_name || '_protect_scope', table_name);
  end loop;
end;
$sj$;

-- The legacy per-user backup remains available. New backups may include inspections as well.
alter table public.sj_user_backups
  alter column payload set default '{"vehicles":[],"services":[],"reminders":[],"inspections":[]}'::jsonb;

commit;
