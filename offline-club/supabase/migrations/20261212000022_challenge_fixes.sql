-- OutThere (OC41 review fixes): the "no phone" challenge from 0010, made fair and demo-safe.
--
--   private.app_settings        server-side switches; 'demo_mode' (off when absent)
--   demo_mode()                 true when the demo buttons may be shown
--   offer_challenge(p_ends_at)  end computed on the server; needs a paired phone
--   respond_challenge(id, yes)  accepting needs a paired phone and a full hour left
--   finish_challenge(id)        counts from the first full hour after accepting; succeeds only
--                               with data from the phone that covers the end of the window
--   simulate_challenge_success  refused unless demo mode is on
--
-- Turn demo mode on (SQL Editor, as postgres):
--   insert into private.app_settings (key, value) values ('demo_mode', true)
--   on conflict (key) do update set value = excluded.value;
-- Off again: the same with false.
--
-- Safe to run more than once.

create table if not exists private.app_settings (
  key   text primary key,
  value boolean not null
);
revoke all on private.app_settings from public, anon, authenticated;

-- Explicit revoke including authenticated on challenges (0010 omitted authenticated; TRUNCATE skips RLS).
revoke all on public.challenges from public, anon, authenticated;
grant select on public.challenges to authenticated;
grant all on public.challenges to service_role;

create or replace function public.demo_mode()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select s.value from private.app_settings s where s.key = 'demo_mode'), false);
$$;

-- A phone connected with a device token (migration 0006).
create or replace function private.has_paired_phone(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.device_tokens dt where dt.user_id = p_user);
$$;

-- ---------------------------------------------------------------------------
-- offer_challenge: the end is decided here; p_ends_at (the end of the habit window the site
-- sees) is only a hint, rounded up to a whole hour.
--   after the max hour or before 06:00          until the next 07:00 (Europe/Bucharest)
--   daytime                                     until p_ends_at, else the end of the next
--                                               full hour; never before the end of the next
--                                               full hour (so a whole hour is counted, see
--                                               finish_challenge), never past the max hour
--   daytime with less than that before max hour until the next 07:00
-- Without a paired phone the challenge can't be checked, so it isn't offered (except in demo
-- mode, where only the simulate button can finish it).
-- ponytail: the habit window itself isn't checked here (habits are computed in the site,
-- lib/habits); add a SQL habit profile if a longer-than-needed window ever matters.
-- ---------------------------------------------------------------------------
create or replace function public.offer_challenge(p_ends_at timestamptz default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user      uuid := auth.uid();
  v_max       smallint;
  v_suspended boolean;
  v_local     timestamp := now() at time zone 'Europe/Bucharest';
  v_hour      int := extract(hour from now() at time zone 'Europe/Bucharest')::int;
  v_hint      timestamp := p_ends_at at time zone 'Europe/Bucharest';
  v_min       timestamp := date_trunc('hour', now() at time zone 'Europe/Bucharest') + interval '2 hours';
  v_cap       timestamp;
  v_end       timestamp;
  v_night     boolean;
  v_kind      text;
  v_id        uuid;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  -- Lock the profile row to serialize concurrent offers per user.
  select p.max_activity_hour, p.suspended into v_max, v_suspended
    from public.profiles p where p.id = v_user for update;
  if not found then
    raise exception 'Completează întâi profilul.';
  end if;
  if v_suspended then
    raise exception 'Contul tău e suspendat.';
  end if;

  -- Reuse only offers that respond_challenge can still accept (>= next full hour + 1 h).
  select c.id into v_id
    from public.challenges c
   where c.user_id = v_user
     and (c.status = 'accepted'
          or (c.status = 'offered' and c.window_end >= date_trunc('hour', now()) + interval '2 hours'))
   order by c.created_at desc
   limit 1;
  if v_id is not null then
    return private.challenge_result(v_id);
  end if;

  if not private.has_paired_phone(v_user) and not public.demo_mode() then
    raise exception 'Conectează-ți telefonul ca să poți primi provocarea: fără datele lui nu putem verifica dacă ai reușit.';
  end if;

  v_cap := v_local::date + make_interval(hours => v_max);
  -- From 06:00 a night challenge would be too short to count a whole hour: daytime rules.
  v_night := v_hour >= v_max or v_hour < 6 or v_min > v_cap;
  if v_night then
    v_kind := 'night';
    v_end := v_local::date + case when v_hour < 7 then 0 else 1 end + time '07:00';
  else
    v_kind := case when p_ends_at is null then 'default' else 'window' end;
    v_end := coalesce(
      case when date_trunc('hour', v_hint) = v_hint then v_hint
           else date_trunc('hour', v_hint) + interval '1 hour' end,
      v_min);
    v_end := least(greatest(v_end, v_min), v_cap);
  end if;

  insert into public.challenges (user_id, kind, window_start, window_end, bonus_day)
  values (
    v_user, v_kind, now(), v_end at time zone 'Europe/Bucharest',
    -- A night challenge rewards the morning it ends in; a daytime one rewards tomorrow.
    case when v_night then v_end::date else v_local::date + 1 end
  )
  returning id into v_id;
  return private.challenge_result(v_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- respond_challenge: Accept starts the window now. It needs a paired phone (except in demo
-- mode) and at least one full hour left after the current one, else the offer has expired.
-- ---------------------------------------------------------------------------
create or replace function public.respond_challenge(p_challenge uuid, p_accept boolean)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_ch   public.challenges%rowtype;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into v_ch from public.challenges where id = p_challenge and user_id = v_user for update;
  if not found then
    raise exception 'Provocarea nu există.';
  end if;
  if v_ch.status <> 'offered' then
    return private.challenge_result(v_ch.id);
  end if;

  if not coalesce(p_accept, false) then
    update public.challenges set status = 'declined', responded_at = now() where id = v_ch.id;
  elsif v_ch.window_end < date_trunc('hour', now()) + interval '2 hours' then
    raise exception 'Provocarea a expirat.';
  elsif not private.has_paired_phone(v_user) and not public.demo_mode() then
    raise exception 'Conectează-ți telefonul ca să poți primi provocarea: fără datele lui nu putem verifica dacă ai reușit.';
  else
    update public.challenges
       set status = 'accepted', responded_at = now(), window_start = now()
     where id = v_ch.id;
  end if;
  return private.challenge_result(v_ch.id);
end;
$$;

-- ---------------------------------------------------------------------------
-- finish_challenge: phone minutes from screen_time_hourly, counted from the first full hour
-- after accepting until the end of the window.
--   over 5 minutes                      failed (even before the end)
--   ended, the phone uploaded after it  succeeded + the 2 bonus suggestions
--   ended, no upload since              stays accepted: the site shows "waiting for the data"
--   still no upload 24 h after the end  failed with used_minutes null (no data)
-- "Uploaded after it": a paired phone (paired before the end) whose last_seen, set by every
-- ingest_usage call, is at or after window_end. The phone re-sends its last 2 hours on every
-- upload, so that upload holds the hour the window ends in.
-- ---------------------------------------------------------------------------
create or replace function public.finish_challenge(p_challenge uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_ch   public.challenges%rowtype;
  v_from timestamptz;
  v_used numeric;
  v_data boolean;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into v_ch from public.challenges where id = p_challenge and user_id = v_user for update;
  if not found then
    raise exception 'Provocarea nu există.';
  end if;
  if v_ch.status <> 'accepted' then
    return private.challenge_result(v_ch.id);
  end if;

  -- ponytail: hourly buckets can't split the hour of the accept, so it isn't counted at all
  -- (use before accepting would fail the user; use in the rest of that hour isn't seen).
  -- Upgrade path: per-minute data from the phone.
  v_from := date_trunc('hour', v_ch.window_start) + interval '1 hour';

  select coalesce(sum(
           s.minutes * extract(epoch from (least(v_ch.window_end, b.block_start + interval '1 hour')
                                           - b.block_start)) / 3600.0), 0)
    into v_used
    from public.screen_time_hourly s
   cross join lateral (
     select (s.day + make_interval(hours => s.hour)) at time zone 'Europe/Bucharest' as block_start
   ) b
   where s.user_id = v_user
     and s.day between (v_from at time zone 'Europe/Bucharest')::date - 1
                   and (v_ch.window_end at time zone 'Europe/Bucharest')::date
     and b.block_start >= v_from
     and b.block_start < v_ch.window_end;

  v_used := round(v_used);

  select exists (select 1 from public.device_tokens dt
                  where dt.user_id = v_user
                    and dt.created_at < v_ch.window_end
                    and dt.last_seen >= v_ch.window_end)
    into v_data;

  if v_used > 5 then
    update public.challenges
       set status = 'failed', used_minutes = least(v_used, 32767), finished_at = now()
     where id = v_ch.id;
  elsif now() >= v_ch.window_end and v_data then
    update public.challenges
       set status = 'succeeded', used_minutes = v_used, finished_at = now()
     where id = v_ch.id;
    perform private.challenge_add_bonus(v_ch.id);
  -- ponytail: fixed 24 h cut-off; a phone off (or unused) for a whole day after the window
  -- loses the challenge. Make it a setting if that turns out to be common.
  elsif now() >= v_ch.window_end + interval '24 hours' then
    update public.challenges
       set status = 'failed', used_minutes = null, finished_at = now()
     where id = v_ch.id;
  else
    update public.challenges set used_minutes = v_used where id = v_ch.id;
  end if;
  return private.challenge_result(v_ch.id);
end;
$$;

-- ---------------------------------------------------------------------------
-- simulate_challenge_success: demo button, only while demo mode is on.
-- ---------------------------------------------------------------------------
create or replace function public.simulate_challenge_success(p_challenge uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_ch   public.challenges%rowtype;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not public.demo_mode() then
    raise exception 'Simularea e disponibilă doar în modul demo.';
  end if;
  select * into v_ch from public.challenges where id = p_challenge and user_id = v_user for update;
  if not found then
    raise exception 'Provocarea nu există.';
  end if;
  if v_ch.status not in ('offered', 'accepted') then
    return private.challenge_result(v_ch.id);
  end if;

  update public.challenges
     set status = 'succeeded', used_minutes = 0, simulated = true, finished_at = now(),
         responded_at = coalesce(responded_at, now())
   where id = v_ch.id;
  perform private.challenge_add_bonus(v_ch.id);
  return private.challenge_result(v_ch.id);
end;
$$;

-- ---------------------------------------------------------------------------
-- challenge_add_bonus: same as 0010, plus same_gender_only (in both directions) and
-- introvert group-size cap (<= 4), so bonus rows match what activity_cards/join_activity allow.
-- ---------------------------------------------------------------------------
create or replace function private.challenge_add_bonus(p_challenge uuid)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_ch    public.challenges%rowtype;
  v_prof  public.profiles%rowtype;
  v_added integer;
begin
  select * into v_ch from public.challenges where id = p_challenge;
  select * into v_prof from public.profiles where id = v_ch.user_id;
  if v_ch.id is null or v_prof.id is null or v_prof.suspended then
    return 0;
  end if;

  insert into public.activity_suggestions (user_id, day, rank, activity_id, score, reason)
  with free_rank as (
    select r::smallint as rank, row_number() over (order by r) as n
      from generate_series(6, 7) r
     where not exists (select 1 from public.activity_suggestions s
                        where s.user_id = v_ch.user_id and s.day = v_ch.bonus_day and s.rank = r)
  ),
  cand as (
    select a.id,
           row_number() over (
             order by (l.local_start::date = v_ch.bonus_day) desc,
                      greatest(0, a.min_participants - j.joined),
                      a.starts_at, a.id) as n
      from public.activities a
     cross join lateral (select a.starts_at at time zone 'Europe/Bucharest' as local_start) l
     cross join lateral (select count(*)::int as joined from public.activity_participants ap
                          where ap.activity_id = a.id) j
     where a.is_generated
       and a.status in ('open', 'confirmed')
       and a.starts_at > now() + interval '3 hours'
       and l.local_start::date in (v_ch.bonus_day, v_ch.bonus_day + 1)
       and (not a.women_only or v_prof.gender = 'F')
       and not (v_prof.social_style = 'introvert' and a.format = 'group' and a.max_participants > 4)
       and j.joined < a.max_participants
       and l.local_start + make_interval(mins => a.duration_minutes)
           <= l.local_start::date + make_interval(hours => v_prof.max_activity_hour)
       and not exists (
         select 1
           from public.activity_participants ap
           join public.profiles op on op.id = ap.user_id
          where ap.activity_id = a.id
            and (
              ap.user_id = v_ch.user_id
              or private.is_blocked_between(ap.user_id, v_ch.user_id)
              or ((v_prof.same_gender_only or op.same_gender_only)
                  and op.gender is distinct from v_prof.gender)
            )
       )
       and not exists (select 1 from public.activity_suggestions s
                        where s.user_id = v_ch.user_id and s.day = v_ch.bonus_day and s.activity_id = a.id)
  )
  select v_ch.user_id, v_ch.bonus_day, fr.rank, c.id, null,
         jsonb_build_object('note', 'Bonus pentru provocarea fără telefon',
                            'bonus', 'challenge',
                            'challenge_id', v_ch.id)
    from free_rank fr
    join cand c on c.n = fr.n
  on conflict do nothing;
  get diagnostics v_added = row_count;

  update public.challenges set bonus_count = least(2, bonus_count + v_added) where id = v_ch.id;
  return v_added;
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges (create or replace keeps the grants of the functions from 0010).
-- ---------------------------------------------------------------------------
revoke all on function private.has_paired_phone(uuid)    from public, anon, authenticated;
revoke all on function private.challenge_add_bonus(uuid) from public, anon, authenticated;
revoke all on function public.demo_mode()                from public, anon;
grant execute on function public.demo_mode()             to authenticated;
