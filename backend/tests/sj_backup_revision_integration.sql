\set ON_ERROR_STOP on
begin;

insert into public.sj_user_backups(user_id,payload)
values (
  '11111111-1111-4111-8111-111111111111',
  '{"vehicles":[{"id":"sync-test","make":"MVM","model":"315"}],"services":[],"reminders":[],"inspections":[]}'::jsonb
)
on conflict (user_id) do update set payload=excluded.payload;

create temporary table sj_sync_revision_before as
select updated_at from public.sj_user_backups
where user_id='11111111-1111-4111-8111-111111111111';

select pg_sleep(0.02);

update public.sj_user_backups
set payload=payload || '{"sync_test_revision":true}'::jsonb
where user_id='11111111-1111-4111-8111-111111111111';

do $sj$
declare
  before_revision timestamptz;
  after_revision timestamptz;
  marker boolean;
begin
  select updated_at into before_revision from sj_sync_revision_before;
  select updated_at, payload->>'sync_test_revision' = 'true'
    into after_revision, marker
    from public.sj_user_backups
    where user_id='11111111-1111-4111-8111-111111111111';

  if after_revision is null or before_revision is null or after_revision <= before_revision then
    raise exception 'cloud backup revision did not advance after update';
  end if;
  if marker is not true then
    raise exception 'cloud backup payload update was not persisted';
  end if;
end;
$sj$;

rollback;
