-- Offline Club (OC79): the "fără telefon" challenge pays +5 bănuți, and demo mode is switched on.
--
--   challenge_won   +5 when a challenge becomes 'succeeded' (finish_challenge, or the
--                   "Simulează reușita" demo button through simulate_challenge_success).
--                   ref = the challenge's bonus_day, so at most once per bonus day: offering and
--                   simulating challenges over and over is not a points farm.
--   demo_mode       on, so the simulate buttons show on /provocare (switch it off with
--                   update private.app_settings set value = false where key = 'demo_mode';).
--
-- Same rules as 0014: awarded only by SECURITY DEFINER code, idempotent per (user_id, reason, ref),
-- never taken back. Value and label mirror web/lib/points/rewards.ts.

alter table public.point_events drop constraint point_events_reason_check;
alter table public.point_events add constraint point_events_reason_check
  check (reason in ('verified_activity', 'first_meeting', 'impression_received',
                    'offline_week', 'screen_time_drop', 'shop_purchase',
                    'met_up', 'streak_day', 'challenge_won'));

create or replace function private.points_on_challenge_won()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.point_events (user_id, reason, amount, ref)
  values (new.user_id, 'challenge_won', 5, new.bonus_day::text)
  on conflict (user_id, reason, ref) do nothing;
  return null;
end;
$$;

revoke all on function private.points_on_challenge_won() from public;

drop trigger if exists points_on_challenge_won on public.challenges;
create trigger points_on_challenge_won
  after update of status on public.challenges
  for each row
  when (new.status = 'succeeded' and old.status is distinct from 'succeeded')
  execute function private.points_on_challenge_won();

-- Backfill: challenges already won pay once.
insert into public.point_events (user_id, reason, amount, ref, created_at)
select distinct on (c.user_id, c.bonus_day)
       c.user_id, 'challenge_won', 5, c.bonus_day::text, coalesce(c.finished_at, now())
  from public.challenges c
 where c.status = 'succeeded'
 order by c.user_id, c.bonus_day, c.finished_at
on conflict (user_id, reason, ref) do nothing;

-- Demo mode on: the "Simulează reușita" button (developer mode) wins the challenge instantly.
insert into private.app_settings (key, value) values ('demo_mode', true)
on conflict (key) do update set value = true;
