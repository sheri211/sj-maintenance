-- Supabase migration for per-user SJ Maintenance cloud backup.
-- Apply in the Supabase SQL editor. Row Level Security is mandatory.
create table if not exists public.sj_user_backups (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{"vehicles":[],"services":[],"reminders":[]}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.sj_user_backups enable row level security;
revoke all on public.sj_user_backups from anon;
grant select, insert, update, delete on public.sj_user_backups to authenticated;
drop policy if exists "read own backup" on public.sj_user_backups;
create policy "read own backup" on public.sj_user_backups for select to authenticated using (auth.uid() = user_id);
drop policy if exists "insert own backup" on public.sj_user_backups;
create policy "insert own backup" on public.sj_user_backups for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "update own backup" on public.sj_user_backups;
create policy "update own backup" on public.sj_user_backups for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "delete own backup" on public.sj_user_backups;
create policy "delete own backup" on public.sj_user_backups for delete to authenticated using (auth.uid() = user_id);
