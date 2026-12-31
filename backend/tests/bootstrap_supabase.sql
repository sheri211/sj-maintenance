-- Minimal Supabase-compatible auth surface for PostgreSQL migration integration tests.
create extension if not exists pgcrypto;
do $sj$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end;
$sj$;

create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key,
  email text unique,
  email_confirmed_at timestamptz
);
create or replace function auth.uid()
returns uuid
language sql stable
as $sj$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$sj$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to public;

insert into auth.users(id,email,email_confirmed_at) values
 ('11111111-1111-4111-8111-111111111111','owner-one@example.invalid',now()),
 ('22222222-2222-4222-8222-222222222222','owner-two@example.invalid',now())
on conflict (id) do update set email=excluded.email,email_confirmed_at=excluded.email_confirmed_at;
