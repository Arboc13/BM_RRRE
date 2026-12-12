-- OC41 checks for the "no phone" challenge (migrations 0010 + 0022).
--
-- How to run: on a database with all migrations applied (a local supabase/postgres container,
-- never production), as postgres:
--   psql -U postgres -d postgres -v ON_ERROR_STOP=1 -f offline-club/supabase/tests/oc41_checks.sql
-- Everything runs in one transaction that is rolled back. A failed check raises an exception;
-- success ends with the notice "OC41 checks passed".

begin;

-- Hour boundaries are the same in UTC and Europe/Bucharest (whole-hour offset).
create temp table t (name text primary key, user_id uuid, ch uuid) on commit drop;
grant select on t to authenticated;
insert into t (name, user_id) values
  ('accept_hour', gen_random_uuid()),  -- phone used before accepting, in the accept hour
  ('later_hour',  gen_random_uuid()),  -- phone used in the first full hour after accepting
  ('no_upload',   gen_random_uuid()),  -- paired, but nothing uploaded since the window ended
  ('stale',       gen_random_uuid()),  -- paired, nothing uploaded 25 h after the end
  ('no_phone',    gen_random_uuid()),  -- never paired a phone, has a challenge (forged)
  ('no_phone2',   gen_random_uuid()),  -- never paired a phone, asks for one
  ('offer',       gen_random_uuid());  -- offer with a 6-minute p_ends_at

insert into auth.users (id, aud, role, email)
select user_id, 'authenticated', 'authenticated', name || '@oc41.test' from t;
insert into public.profiles (id, display_name) select user_id, name from t;

-- Paired phones. Last upload: now, except no_upload / stale (before their window ended).
insert into public.device_tokens (user_id, token_hash, created_at, last_seen)
select user_id, encode(sha256(convert_to(name, 'UTF8')), 'hex'), now() - interval '3 days',
       case name when 'no_upload' then now() - interval '3 hours'
                 when 'stale'     then now() - interval '26 hours'
                 else now() end
  from t where name not in ('no_phone', 'no_phone2');

-- Accepted challenges: from :40 of the hour 10 h ago until 2 h ago (stale: ended 25 h ago).
with w as (
  select name, user_id,
         date_trunc('hour', now()) - interval '10 hours' + interval '40 minutes' as ws,
         date_trunc('hour', now()) - case when name = 'stale' then interval '25 hours'
                                          else interval '2 hours' end as we
    from t where name not in ('offer', 'no_phone2')
), ins as (
  insert into public.challenges (user_id, kind, window_start, window_end, bonus_day, status, responded_at)
  select user_id, 'window', least(ws, we - interval '1 hour'), we, current_date + 1, 'accepted', ws from w
  returning id, user_id
)
update t set ch = ins.id from ins where ins.user_id = t.user_id;

-- 40 min of TikTok before accepting (accept hour) for accept_hour, 10 min in the next hour for later_hour.
insert into public.screen_time_hourly (user_id, app_package, day, hour, minutes)
select t.user_id, 'com.zhiliaoapp.musically',
       (b.at at time zone 'Europe/Bucharest')::date,
       extract(hour from b.at at time zone 'Europe/Bucharest')::smallint,
       case t.name when 'accept_hour' then 40 else 10 end
  from t
 cross join lateral (select date_trunc('hour', now()) - interval '10 hours'
                            + case t.name when 'later_hour' then interval '1 hour' else interval '0' end as at) b
 where t.name in ('accept_hour', 'later_hour');

-- Demo mode off for the checks.
delete from private.app_settings where key = 'demo_mode';

set local role authenticated;

do $$
declare
  r jsonb;
  ok boolean;
  rec record;
begin
  for rec in select * from t loop
    perform set_config('request.jwt.claims',
                       json_build_object('sub', rec.user_id, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', rec.user_id::text, true);  -- older auth.uid()

    if rec.name = 'accept_hour' then
      r := public.finish_challenge(rec.ch);
      if r->>'status' <> 'succeeded' then
        raise exception 'accept_hour: use before accepting must not fail the challenge, got %', r;
      end if;

    elsif rec.name = 'later_hour' then
      r := public.finish_challenge(rec.ch);
      if r->>'status' <> 'failed' or (r->>'used_minutes')::int <> 10 then
        raise exception 'later_hour: 10 min after the accept hour must fail, got %', r;
      end if;

    elsif rec.name = 'no_upload' then
      r := public.finish_challenge(rec.ch);
      if r->>'status' <> 'accepted' then
        raise exception 'no_upload: without data after the end it must stay pending, got %', r;
      end if;

    elsif rec.name = 'stale' then
      r := public.finish_challenge(rec.ch);
      if r->>'status' <> 'failed' or r->>'used_minutes' is not null then
        raise exception 'stale: no data 24 h after the end must fail with no minutes, got %', r;
      end if;

    elsif rec.name = 'no_phone' then
      r := public.finish_challenge(rec.ch);
      if r->>'status' = 'succeeded' then
        raise exception 'no_phone: a challenge without a phone must never succeed, got %', r;
      end if;
      ok := false;
      begin
        perform public.simulate_challenge_success(rec.ch);
      exception when others then
        ok := sqlerrm like 'Simularea%';
      end;
      if not ok then
        raise exception 'simulate_challenge_success must refuse while demo mode is off';
      end if;

    elsif rec.name = 'no_phone2' then
      ok := false;
      begin
        perform public.offer_challenge();
      exception when others then
        ok := sqlerrm like 'Conectează-ți telefonul%';
      end;
      if not ok then
        raise exception 'no_phone2: offer_challenge must refuse without a paired phone';
      end if;
      if public.demo_mode() then
        raise exception 'demo_mode() must be false when the setting is absent';
      end if;

    elsif rec.name = 'offer' then
      r := public.offer_challenge(now() + interval '6 minutes');
      if (r->>'window_end')::timestamptz < date_trunc('hour', now()) + interval '2 hours'
         or (r->>'window_end')::timestamptz - (r->>'window_start')::timestamptz < interval '30 minutes' then
        raise exception 'offer: p_ends_at = now + 6 min must not make a short challenge, got %', r;
      end if;
    end if;
  end loop;
end;
$$;

reset role;

-- An offer with only minutes left can't be accepted (row forged as postgres).
update public.challenges
   set status = 'offered', window_start = now() - interval '1 hour', window_end = now() + interval '6 minutes'
 where id = (select ch from t where name = 'no_upload');
set local role authenticated;
do $$
declare
  ok boolean := false;
begin
  perform set_config('request.jwt.claims',
                     json_build_object('sub', (select user_id from t where name = 'no_upload'),
                                       'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', (select user_id from t where name = 'no_upload')::text, true);
  begin
    perform public.respond_challenge((select ch from t where name = 'no_upload'), true);
  exception when others then
    ok := sqlerrm = 'Provocarea a expirat.';
  end;
  if not ok then
    raise exception 'respond: accepting a 6-minute challenge must be refused';
  end if;
  raise notice 'OC41 checks passed';
end;
$$;

rollback;
