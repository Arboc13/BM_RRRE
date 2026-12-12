-- Offline Club: keep daily totals complete without storing every app name.
--
-- Before: only the top-10 apps of each upload were stored, so the first upload
-- (7 days at once) dropped the minutes of every other app and daily totals
-- came out too low.
-- Now: the top-10 apps of the upload keep their package name; every other app
-- is summed per category into a row named "_other.<category>" (no app name).
--
-- The phone re-sends the last hours on each upload, and an app can be in the
-- top 10 of one upload but not of the next. To never count it twice, every
-- (day, hour) in the upload is replaced as a whole. The app never splits an
-- hour across two uploads.

create or replace function public.ingest_usage(p_token text, p_rows jsonb)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_device uuid;
  v_user   uuid;
  v_count  integer;
begin
  select dt.id, dt.user_id
    into v_device, v_user
    from public.device_tokens dt
   where dt.token_hash = private.token_hash(p_token);

  if v_user is null then
    raise exception 'unknown or revoked device token' using errcode = '28000';
  end if;

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'p_rows must be a JSON array' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rows) > 5000 then
    raise exception 'too many rows (max 5000)' using errcode = '22023';
  end if;

  create temp table if not exists pg_temp.ingest_input (
    app_package  text,
    app_category text,
    day          date,
    hour         int,
    minutes      int
  ) on commit drop;
  truncate pg_temp.ingest_input;

  insert into pg_temp.ingest_input
  select r.app_package, r.app_category, r.day, r.hour, least(greatest(r.minutes, 0), 60)
    from jsonb_to_recordset(p_rows)
         as r(app_package text, app_category text, day date, hour int, minutes int)
   where r.app_package is not null and r.day is not null
     and r.hour between 0 and 23 and r.minutes is not null
     -- "_other." is reserved for the aggregated rows.
     and r.app_package not like '\_other.%';

  -- Replace every hour present in the upload.
  delete from public.screen_time_hourly s
   using (select distinct day, hour from pg_temp.ingest_input) h
   where s.user_id = v_user and s.day = h.day and s.hour = h.hour;

  with top_apps as (
    select app_package
      from pg_temp.ingest_input
     group by app_package
     order by sum(minutes) desc, app_package
     limit 10
  ),
  named as (
    select i.app_package, max(i.app_category) as app_category, i.day, i.hour, max(i.minutes) as minutes
      from pg_temp.ingest_input i
      join top_apps t using (app_package)
     group by i.app_package, i.day, i.hour
  ),
  per_app_hour as (
    -- Collapse duplicate rows of the same app first, like the named rows.
    select i.app_package, max(i.app_category) as app_category, i.day, i.hour, max(i.minutes) as minutes
      from pg_temp.ingest_input i
     where i.app_package not in (select app_package from top_apps)
     group by i.app_package, i.day, i.hour
  ),
  others as (
    select '_other.' || coalesce(app_category, 'unknown') as app_package,
           app_category, day, hour, least(sum(minutes), 60) as minutes
      from per_app_hour
     group by app_category, day, hour
  )
  insert into public.screen_time_hourly (user_id, app_package, app_category, day, hour, minutes)
  select v_user, x.app_package, x.app_category, x.day, x.hour::smallint, x.minutes::smallint
    from (select * from named union all select * from others) x
   where x.minutes > 0;

  get diagnostics v_count = row_count;

  update public.device_tokens set last_seen = now() where id = v_device;

  return v_count;
end;
$$;

revoke all on function public.ingest_usage(text, jsonb) from public;
grant execute on function public.ingest_usage(text, jsonb) to anon, authenticated;
