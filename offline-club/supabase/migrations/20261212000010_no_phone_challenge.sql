-- Offline Club (OC41): the "no phone" challenge (docs/flux.md, section 4).
--
--   challenges                    one row per offered challenge; users read their own rows,
--                                 every change goes through the functions below
--   offer_challenge(p_ends_at)    offers a challenge now (or returns the one still running)
--   respond_challenge(id, accept) Accept / "Nu acum"
--   finish_challenge(id)          decides from screen_time_hourly: success = at most 5 minutes
--                                 on the phone in the window; on success, 2 bonus suggestions
--                                 for the next day (ranks 6-7)
--   simulate_challenge_success(id) demo button: success without looking at usage
--
-- Times: screen_time_hourly (day, hour) and activity days are Europe/Bucharest local time,
-- like seed_v2.sql. Safe to run more than once in the Supabase SQL Editor (no temp tables).
-- The four public functions are redefined by 20261212000022_challenge_fixes.sql (OC41 review).

-- ---------------------------------------------------------------------------
-- challenges
-- ---------------------------------------------------------------------------
create table if not exists public.challenges (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  -- night: after the max hour, until 07:00; window: until the end of the habit window;
  -- default: no habit window right now (demo), until the end of the next full hour.
  kind         text not null default 'default' check (kind in ('night', 'window', 'default')),
  window_start timestamptz not null default now(),
  window_end   timestamptz not null,
  -- Day that gets the 2 extra activities (Europe/Bucharest).
  bonus_day    date not null,
  status       text not null default 'offered'
                 check (status in ('offered', 'accepted', 'declined', 'succeeded', 'failed')),
  used_minutes smallint check (used_minutes >= 0),
  bonus_count  smallint not null default 0 check (bonus_count between 0 and 2),
  simulated    boolean not null default false,
  created_at   timestamptz not null default now(),
  responded_at timestamptz,
  finished_at  timestamptz,
  check (window_end > window_start)
);

create index if not exists challenges_user_created_idx on public.challenges (user_id, created_at desc);

comment on table public.challenges is
  'The optional "no phone" challenge. Success gives 2 extra activity suggestions the next day.';

alter table public.challenges enable row level security;
drop policy if exists challenges_select_own on public.challenges;
create policy challenges_select_own on public.challenges
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.challenges from anon, public;
grant select on public.challenges to authenticated;
grant all on public.challenges to service_role;

-- ---------------------------------------------------------------------------
-- challenge_result: what the functions return.
-- ---------------------------------------------------------------------------
create or replace function private.challenge_result(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'id', c.id, 'kind', c.kind, 'status', c.status,
           'window_start', c.window_start, 'window_end', c.window_end,
           'bonus_day', c.bonus_day, 'used_minutes', c.used_minutes,
           'bonus_count', c.bonus_count, 'simulated', c.simulated)
    from public.challenges c
   where c.id = p_id;
$$;

-- ---------------------------------------------------------------------------
-- challenge_add_bonus: up to 2 extra suggestions on the challenge's bonus day, ranks 6-7.
-- Candidates: activities the user can see and join (open/confirmed generated, a free seat,
-- not women only unless gender F, not blocked), starting in more than 3 hours, ending by the
-- user's max hour, not already suggested that day. Prefers the bonus day itself, then the day
-- after; then the ones closest to their minimum. Returns how many were added.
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
  if v_ch.id is null or v_prof.id is null then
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
       and j.joined < a.max_participants
       and l.local_start + make_interval(mins => a.duration_minutes)
           <= l.local_start::date + make_interval(hours => v_prof.max_activity_hour)
       and not exists (select 1 from public.activity_participants ap
                        where ap.activity_id = a.id
                          and (ap.user_id = v_ch.user_id or private.is_blocked_between(ap.user_id, v_ch.user_id)))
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
-- offer_challenge: offers a challenge that starts now and ends at p_ends_at (the site
-- computes it from the max hour and the habit windows, lib/challenge). Without p_ends_at:
-- after the max hour or before 07:00 until 07:00, otherwise until the end of the next full
-- hour (capped at the max hour). A challenge still offered or running is returned instead.
-- ---------------------------------------------------------------------------
create or replace function public.offer_challenge(p_ends_at timestamptz default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user   uuid := auth.uid();
  v_max    smallint;
  v_local  timestamp := now() at time zone 'Europe/Bucharest';
  v_hour   int := extract(hour from now() at time zone 'Europe/Bucharest')::int;
  v_night  boolean;
  v_end    timestamptz;
  v_cap    timestamptz;
  v_kind   text;
  v_id     uuid;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select c.id into v_id
    from public.challenges c
   where c.user_id = v_user
     and (c.status = 'accepted' or (c.status = 'offered' and c.window_end > now()))
   order by c.created_at desc
   limit 1;
  if v_id is not null then
    return private.challenge_result(v_id);
  end if;

  select p.max_activity_hour into v_max from public.profiles p where p.id = v_user;
  if not found then
    raise exception 'Completează întâi profilul.';
  end if;

  v_night := v_hour >= v_max or v_hour < 7;
  if v_night then
    v_kind := 'night';
    v_end := (v_local::date + case when v_hour < 7 then 0 else 1 end + time '07:00')
             at time zone 'Europe/Bucharest';
  else
    v_cap := (v_local::date + make_interval(hours => v_max)) at time zone 'Europe/Bucharest';
    if p_ends_at is not null then
      v_kind := 'window';
      v_end := least(p_ends_at, v_cap);
    else
      v_kind := 'default';
      v_end := least(date_trunc('hour', v_local) + interval '2 hours', v_local::date + make_interval(hours => v_max))
               at time zone 'Europe/Bucharest';
    end if;
  end if;

  if v_end <= now() + interval '5 minutes' or v_end > now() + interval '16 hours' then
    raise exception 'Intervalul provocării nu e valid.';
  end if;

  insert into public.challenges (user_id, kind, window_start, window_end, bonus_day)
  values (
    v_user, v_kind, now(), v_end,
    -- A night challenge rewards the morning it ends in; a daytime one rewards tomorrow.
    case when v_night then (v_end at time zone 'Europe/Bucharest')::date else v_local::date + 1 end
  )
  returning id into v_id;
  return private.challenge_result(v_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- respond_challenge: Accept starts the window now; "Nu acum" declines.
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
  elsif v_ch.window_end <= now() + interval '1 minute' then
    raise exception 'Provocarea a expirat.';
  else
    update public.challenges
       set status = 'accepted', responded_at = now(), window_start = now()
     where id = v_ch.id;
  end if;
  return private.challenge_result(v_ch.id);
end;
$$;

-- ---------------------------------------------------------------------------
-- finish_challenge: phone minutes in the window from screen_time_hourly (hours that overlap
-- the window count pro rata). Over 5 minutes: failed, even before the end. At the end with
-- at most 5 minutes: succeeded, plus the 2 bonus suggestions. Before the end and still
-- within the tolerance: stays accepted (returned with used_minutes so far).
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
  v_used numeric;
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

  select coalesce(sum(
           s.minutes * extract(epoch from (
             least(v_ch.window_end, b.block_start + interval '1 hour')
             - greatest(v_ch.window_start, b.block_start))) / 3600.0), 0)
    into v_used
    from public.screen_time_hourly s
   cross join lateral (
     select (s.day + make_interval(hours => s.hour)) at time zone 'Europe/Bucharest' as block_start
   ) b
   where s.user_id = v_user
     and s.day between (v_ch.window_start at time zone 'Europe/Bucharest')::date - 1
                   and (v_ch.window_end at time zone 'Europe/Bucharest')::date
     and b.block_start < v_ch.window_end
     and b.block_start + interval '1 hour' > v_ch.window_start;

  v_used := round(v_used);

  if v_used > 5 then
    update public.challenges
       set status = 'failed', used_minutes = least(v_used, 32767), finished_at = now()
     where id = v_ch.id;
  elsif now() >= v_ch.window_end then
    update public.challenges
       set status = 'succeeded', used_minutes = v_used, finished_at = now()
     where id = v_ch.id;
    perform private.challenge_add_bonus(v_ch.id);
  else
    update public.challenges set used_minutes = v_used where id = v_ch.id;
  end if;
  return private.challenge_result(v_ch.id);
end;
$$;

-- ---------------------------------------------------------------------------
-- simulate_challenge_success: demo button. Marks an offered or running challenge as
-- succeeded and adds the bonus suggestions, without checking the phone.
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
-- Privileges: helpers are internal; the RPCs are for signed-in users only.
-- ---------------------------------------------------------------------------
revoke all on function private.challenge_result(uuid)    from public, anon, authenticated;
revoke all on function private.challenge_add_bonus(uuid) from public, anon, authenticated;

revoke all on function public.offer_challenge(timestamptz)            from public, anon;
revoke all on function public.respond_challenge(uuid, boolean)        from public, anon;
revoke all on function public.finish_challenge(uuid)                  from public, anon;
revoke all on function public.simulate_challenge_success(uuid)        from public, anon;
grant execute on function public.offer_challenge(timestamptz)         to authenticated;
grant execute on function public.respond_challenge(uuid, boolean)     to authenticated;
grant execute on function public.finish_challenge(uuid)               to authenticated;
grant execute on function public.simulate_challenge_success(uuid)     to authenticated;
