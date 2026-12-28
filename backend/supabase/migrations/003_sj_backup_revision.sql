-- SJ Maintenance conflict-aware cloud backup synchronization.
-- Apply after 001_sj_user_backups.sql. This trigger makes updated_at a database-owned
-- revision marker so clients can use an atomic compare-and-swap PATCH filter.
begin;

create or replace function public.sj_touch_user_backup_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists sj_user_backups_touch_updated_at on public.sj_user_backups;
create trigger sj_user_backups_touch_updated_at
before update on public.sj_user_backups
for each row
execute function public.sj_touch_user_backup_updated_at();

commit;
