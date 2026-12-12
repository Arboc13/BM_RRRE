-- Offline Club (OC43): trust rules in the database.
--
--   private.compute_trust(user)    the 0-100 trust score, from the rows that already exist
--   private.refresh_trust(user)    writes it to profiles.trust_score (and suspends at 2 reports)
--   trust_* triggers               call refresh_trust for the affected users on every event
--                                  that changes the score
--   confirm_activity_code()        same behaviour, plus the code window: from 30 min before
--                                  the start until 24 h after
--   backfill                       recomputes every existing profile once (end of file)
--
-- Why in the database: there is no service-role key in the deployed setup, so the server-side
-- recompute in app/api/impressions/recompute.ts cannot run. profiles.trust_score is protected
-- from user writes by private.profiles_guard_protected_columns (0001), which only resets the
-- column when current_user is anon/authenticated. Every function here that writes profiles is
-- SECURITY DEFINER (owned by postgres), so inside it current_user is the owner and the guard
-- lets the update through. Users still cannot write trust_score directly.
--
-- No recursion: the only trigger on profiles is the BEFORE guard above; it does not touch any of
-- the tables watched here.
--
-- Safe to re-run in the Supabase SQL Editor: create or replace, drop trigger if exists, and the
-- backfill is idempotent. No temp tables.

-- ---------------------------------------------------------------------------
-- compute_trust: mirrors lib/trust/score.ts (computeTrustScoreV2). Sources per rule:
--   docs/algoritm.md "Trust score-ul", docs/siguranta.md, lib/trust/README.md.
-- ---------------------------------------------------------------------------
create or replace function private.compute_trust(p_user uuid)
returns int
language sql
stable
set search_path = ''
as $$
  select greatest(0, least(100,
    -- +5 per verified activity, max +30 (algoritm.md; score.ts perVerifiedActivity).
    -- Counted only where the user confirmed with a code and is not a no-show, i.e. they were
    -- actually there (same definition mark_no_shows in 0009 uses for "showed up").
    least(30, 5 * (
      select count(*)
        from public.activity_participants ap
        join public.activities a on a.id = ap.activity_id
       where ap.user_id = p_user
         and a.status = 'verified'
         and ap.confirmed_at is not null
         and not ap.no_show
    ))
    -- +3 per positive impression received, max +20 (algoritm.md; every impression is
    -- positive by design, 0002).
    + least(20, 3 * (
      select count(*) from public.impressions i where i.to_user = p_user
    ))
    -- +10 for an account older than 30 days (score.ts: accountAgeDays > 30, whole days,
    -- so at least 31 days). The "active in the last 30 days" part of algoritm.md is not
    -- tracked anywhere yet, same as in score.ts.
    + coalesce((
      select case when p.created_at <= now() - interval '31 days' then 10 else 0 end
        from public.profiles p where p.id = p_user
    ), 0)
    -- No face verification bonus (+30 in the original table): v2 has no face check (agreed
    -- for OC43; lib/profile/trust.ts shows the score the same way).
    -- No ID verification (+10, future): there is no column for it yet.
    -- -15 per unannounced absence (algoritm.md, siguranta.md; set by mark_no_shows, 0009).
    - 15 * (
      select count(*) from public.activity_participants ap
       where ap.user_id = p_user and ap.no_show
    )
    -- -5 per late withdrawal, less than 3 h before the start (algoritm.md, siguranta.md;
    -- recorded by leave_activity, 0008).
    - 5 * (
      select count(*) from public.activity_withdrawals w
       where w.user_id = p_user and w.late
    )
    -- -25 per report confirmed by moderation; open or dismissed reports never count
    -- (algoritm.md, siguranta.md).
    - 25 * (
      select count(*) from public.reports r
       where r.reported = p_user and r.status = 'confirmed'
    )
  ))::int;
$$;

comment on function private.compute_trust(uuid) is
  'Trust score 0-100 from verified activities, impressions, account age, no-shows, late '
  'withdrawals and confirmed reports. Mirrors computeTrustScoreV2 in lib/trust/score.ts.';

-- ---------------------------------------------------------------------------
-- refresh_trust: stores the score. Two confirmed reports suspend the account (algoritm.md);
-- like recompute.ts it only ever sets suspended to true, lifting it is a moderation decision.
-- ---------------------------------------------------------------------------
create or replace function private.refresh_trust(p_user uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_score   int;
  v_suspend boolean;
begin
  if p_user is null then
    return;
  end if;
  v_score := private.compute_trust(p_user);
  v_suspend := (
    select count(*) from public.reports r
     where r.reported = p_user and r.status = 'confirmed'
  ) >= 2;

  update public.profiles p
     set trust_score = v_score,
         suspended   = p.suspended or v_suspend
   where p.id = p_user
     and (p.trust_score <> v_score or (v_suspend and not p.suspended));
end;
$$;

-- ---------------------------------------------------------------------------
-- Triggers. All AFTER, row level, SECURITY DEFINER with an empty search_path.
-- ---------------------------------------------------------------------------

-- impressions: insert or delete changes the receiver's score.
create or replace function private.trust_on_impression()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform private.refresh_trust(old.to_user);
  else
    perform private.refresh_trust(new.to_user);
  end if;
  return null;
end;
$$;

drop trigger if exists trust_on_impression on public.impressions;
create trigger trust_on_impression
  after insert or delete on public.impressions
  for each row execute function private.trust_on_impression();

-- reports: a status change to (or away from) 'confirmed', or deleting a confirmed report.
create or replace function private.trust_on_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'confirmed' then
      perform private.refresh_trust(old.reported);
    end if;
  elsif new.status is distinct from old.status and 'confirmed' in (new.status, old.status) then
    perform private.refresh_trust(new.reported);
    if new.reported is distinct from old.reported then
      perform private.refresh_trust(old.reported);
    end if;
  end if;
  return null;
end;
$$;

drop trigger if exists trust_on_report on public.reports;
create trigger trust_on_report
  after update of status or delete on public.reports
  for each row execute function private.trust_on_report();

-- activity_participants: a code confirmation (confirmed_at) or a no-show flag.
create or replace function private.trust_on_participant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.refresh_trust(new.user_id);
  return null;
end;
$$;

drop trigger if exists trust_on_participant on public.activity_participants;
create trigger trust_on_participant
  after update of no_show, confirmed_at on public.activity_participants
  for each row
  when (old.no_show is distinct from new.no_show or old.confirmed_at is distinct from new.confirmed_at)
  execute function private.trust_on_participant();

-- activity_withdrawals: every withdrawal (late ones cost 5 points).
create or replace function private.trust_on_withdrawal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.refresh_trust(new.user_id);
  return null;
end;
$$;

drop trigger if exists trust_on_withdrawal on public.activity_withdrawals;
create trigger trust_on_withdrawal
  after insert on public.activity_withdrawals
  for each row execute function private.trust_on_withdrawal();

-- activities: becoming (or stopping being) 'verified' changes the score of every participant.
create or replace function private.trust_on_activity_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.refresh_trust(ap.user_id)
     from public.activity_participants ap
    where ap.activity_id = new.id;
  return null;
end;
$$;

drop trigger if exists trust_on_activity_status on public.activities;
create trigger trust_on_activity_status
  after update of status on public.activities
  for each row
  when (old.status is distinct from new.status and (old.status = 'verified' or new.status = 'verified'))
  execute function private.trust_on_activity_status();

-- ---------------------------------------------------------------------------
-- confirm_activity_code: same signature and behaviour as in 0004, plus the code window.
-- Codes are accepted from 30 minutes before starts_at until 24 hours after it (the same
-- 24 h after which mark_no_shows, 0009, marks the unconfirmed participants).
-- my_confirm_code is left as it is: seeing your own code early is harmless, because it can
-- only be used inside the window.
-- ---------------------------------------------------------------------------
create or replace function public.confirm_activity_code(p_activity uuid, p_code text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user      uuid := auth.uid();
  v_status    text;
  v_starts_at timestamptz;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select a.status, a.starts_at into v_status, v_starts_at
    from public.activities a where a.id = p_activity for update;
  if v_status is null or not exists (
    select 1 from public.activity_participants
     where activity_id = p_activity and user_id = v_user
  ) then
    raise exception 'not a participant of this activity' using errcode = '42501';
  end if;
  if v_status = 'cancelled' then
    raise exception 'activity was cancelled' using errcode = '22023';
  end if;

  -- Code window (P0001, Romanian: shown as is by the site).
  if now() < v_starts_at - interval '30 minutes' then
    raise exception 'Codul se poate introduce cu cel mult 30 de minute înainte de începerea activității.';
  end if;
  if now() > v_starts_at + interval '24 hours' then
    raise exception 'Timpul pentru introducerea codului a expirat (24 de ore după începerea activității).';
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
-- Privileges. The private helpers are not exposed through the Data API; be explicit anyway.
-- ---------------------------------------------------------------------------
revoke all on function private.compute_trust(uuid)           from public, anon, authenticated;
revoke all on function private.refresh_trust(uuid)           from public, anon, authenticated;
revoke all on function private.trust_on_impression()         from public, anon, authenticated;
revoke all on function private.trust_on_report()             from public, anon, authenticated;
revoke all on function private.trust_on_participant()        from public, anon, authenticated;
revoke all on function private.trust_on_withdrawal()         from public, anon, authenticated;
revoke all on function private.trust_on_activity_status()    from public, anon, authenticated;
grant execute on function private.compute_trust(uuid)        to service_role;
grant execute on function private.refresh_trust(uuid)        to service_role;

revoke all on function public.confirm_activity_code(uuid, text)    from public, anon;
grant execute on function public.confirm_activity_code(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- One-off backfill: every existing profile gets the database score. On `supabase db reset` the
-- seeds run after the migrations, so this finds no profiles there; seed.sql recomputes every
-- profile at its end instead.
-- ---------------------------------------------------------------------------
do $$
begin
  perform private.refresh_trust(p.id) from public.profiles p;
end;
$$;
