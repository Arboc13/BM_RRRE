-- Offline Club: RPCs (called with supabase.rpc(...)).
--   create_pairing_code()                 logged-in user -> 6-char code for the Android app
--   submit_screen_time(p_code, p_rows)    Android app (anon key) -> upsert hourly rows
--   mark_face_verified()                  after a successful in-browser face check
--   my_confirm_code(p_activity)           the 4-digit code I show to the others
--   confirm_activity_code(p_activity, p_code)  I enter another participant's code

-- ---------------------------------------------------------------------------
-- create_pairing_code: returns a fresh 6-char code (no ambiguous 0/O/1/I),
-- valid for 7 days. Older unused codes of the user are expired.
-- ---------------------------------------------------------------------------
create or replace function public.create_pairing_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user     uuid := auth.uid();
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32 symbols
  v_bytes    bytea;
  v_code     text;
  v_try      int := 0;
  i          int;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not exists (select 1 from public.profiles where id = v_user) then
    raise exception 'complete onboarding before pairing a phone' using errcode = 'P0002';
  end if;

  update public.pairing_codes
     set expires_at = now()
   where user_id = v_user and used_at is null and expires_at > now();

  loop
    v_try := v_try + 1;
    -- gen_random_uuid() is cryptographically random; bytes 0-5 are fully random.
    v_bytes := uuid_send(gen_random_uuid());
    v_code := '';
    for i in 0..5 loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
    end loop;
    begin
      insert into public.pairing_codes (code, user_id) values (v_code, v_user);
      return v_code;
    exception when unique_violation then
      if v_try >= 5 then
        raise;
      end if;
    end;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- submit_screen_time: called by the Android app with the anon key.
-- p_rows: JSON array of
--   {"app_package": "com.zhiliaoapp.musically", "app_category": "social",
--    "day": "2026-12-12", "hour": 22, "minutes": 41}
-- Only the top-10 apps (by total minutes in the payload) are stored.
-- Returns the number of rows upserted.
-- ---------------------------------------------------------------------------
create or replace function public.submit_screen_time(p_code text, p_rows jsonb)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_code_id uuid;
  v_user    uuid;
  v_count   integer;
begin
  select pc.id, pc.user_id
    into v_code_id, v_user
    from public.pairing_codes pc
   where pc.code = upper(btrim(coalesce(p_code, '')))
     and pc.expires_at > now();

  if v_user is null then
    raise exception 'invalid or expired pairing code' using errcode = '28000';
  end if;

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'p_rows must be a JSON array' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rows) > 5000 then
    raise exception 'too many rows (max 5000)' using errcode = '22023';
  end if;

  with input as (
    select r.app_package, r.app_category, r.day, r.hour, r.minutes
      from jsonb_to_recordset(p_rows)
           as r(app_package text, app_category text, day date, hour int, minutes int)
     where r.app_package is not null and r.day is not null
       and r.hour is not null and r.minutes is not null
  ),
  top_apps as (
    select app_package
      from input
     group by app_package
     order by sum(minutes) desc, app_package
     limit 10
  ),
  dedup as (
    -- Duplicate keys in one payload would make ON CONFLICT fail; keep the max.
    select i.app_package, max(i.app_category) as app_category, i.day, i.hour,
           max(i.minutes) as minutes
      from input i
      join top_apps t using (app_package)
     group by i.app_package, i.day, i.hour
  )
  insert into public.screen_time_hourly (user_id, app_package, app_category, day, hour, minutes)
  select v_user, d.app_package, d.app_category, d.day, d.hour::smallint, d.minutes::smallint
    from dedup d
  on conflict (user_id, app_package, day, hour)
  do update set minutes      = excluded.minutes,
                app_category = coalesce(excluded.app_category, public.screen_time_hourly.app_category);

  get diagnostics v_count = row_count;

  update public.pairing_codes
     set used_at = coalesce(used_at, now())
   where id = v_code_id;

  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- mark_face_verified: the face check runs in the browser (face-api.js). The
-- selfie and descriptors are never sent or stored; only this timestamp is.
-- ---------------------------------------------------------------------------
create or replace function public.mark_face_verified()
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_at timestamptz;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  update public.profiles
     set face_verified_at = coalesce(face_verified_at, now())
   where id = auth.uid()
  returning face_verified_at into v_at;
  if v_at is null then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;
  return v_at;
end;
$$;

-- ---------------------------------------------------------------------------
-- my_confirm_code: the caller's own 4-digit code for an activity.
-- ---------------------------------------------------------------------------
create or replace function public.my_confirm_code(p_activity uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select ap.confirm_code::text
    from public.activity_participants ap
   where ap.activity_id = p_activity and ap.user_id = auth.uid();
$$;

-- ---------------------------------------------------------------------------
-- confirm_activity_code: the caller enters the code shown by another
-- participant. On a match the caller is confirmed; once at least two
-- participants are confirmed the activity becomes 'verified'.
-- Returns true on a match, false otherwise.
-- ---------------------------------------------------------------------------
create or replace function public.confirm_activity_code(p_activity uuid, p_code text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user   uuid := auth.uid();
  v_status text;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select a.status into v_status from public.activities a where a.id = p_activity for update;
  if v_status is null or not exists (
    select 1 from public.activity_participants
     where activity_id = p_activity and user_id = v_user
  ) then
    raise exception 'not a participant of this activity' using errcode = '42501';
  end if;
  if v_status = 'cancelled' then
    raise exception 'activity was cancelled' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.activity_participants ap
     where ap.activity_id = p_activity
       and ap.user_id <> v_user
       and ap.confirm_code = btrim(coalesce(p_code, ''))
  ) then
    return false;
  end if;

  update public.activity_participants
     set confirmed_at = coalesce(confirmed_at, now()),
         no_show = false
   where activity_id = p_activity and user_id = v_user;

  if v_status <> 'verified' and (
    select count(*) from public.activity_participants
     where activity_id = p_activity and confirmed_at is not null
  ) >= 2 then
    update public.activities set status = 'verified' where id = p_activity;
  end if;

  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges: Supabase grants EXECUTE to anon/authenticated by default, so be
-- explicit. Only submit_screen_time is callable with the anon key.
-- ---------------------------------------------------------------------------
revoke all on function public.create_pairing_code()                   from public, anon;
revoke all on function public.submit_screen_time(text, jsonb)         from public;
revoke all on function public.mark_face_verified()                    from public, anon;
revoke all on function public.my_confirm_code(uuid)                   from public, anon;
revoke all on function public.confirm_activity_code(uuid, text)       from public, anon;

grant execute on function public.create_pairing_code()                to authenticated;
grant execute on function public.submit_screen_time(text, jsonb)      to anon, authenticated;
grant execute on function public.mark_face_verified()                 to authenticated;
grant execute on function public.my_confirm_code(uuid)                to authenticated;
grant execute on function public.confirm_activity_code(uuid, text)    to authenticated;
