-- OutThere (OC43 review fixes): trust rules, follow-up to 20261212000012_trust_rules.sql.
--
--   refresh_trust            locks the profile row first, so two concurrent events for the same
--                            user cannot lose an update
--   trust_* triggers         also fire on the inserts/deletes that change the score (cascaded
--                            deletes of generated activities, rows inserted already confirmed)
--   daily pg_cron job        refreshes every profile, so the +10 account-age bonus appears on
--                            day 31 without another event (skipped with a NOTICE without pg_cron)
--   trust levels             rescaled for the 60-point maximum (no face bonus):
--                            Nou 0-14, Verificat 15-34, De incredere 35-49, Membru de baza 50-100
--                            (lib/trust/levels.ts), in public_profiles and activity_cards
--   activities_before_write  users can no longer move an activity away from 'verified'
--
-- Safe to re-run: create or replace, drop trigger if exists, cron.schedule upserts by name.

-- ---------------------------------------------------------------------------
-- 1. refresh_trust: row lock before computing. Under READ COMMITTED the lock makes the next
-- statement (compute_trust) see everything committed by the transaction we waited for.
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
  perform 1 from public.profiles where id = p_user for update;
  if not found then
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
-- 2. Triggers: insert, update and delete where the row can change a score.
-- ---------------------------------------------------------------------------

-- reports: inserted confirmed, status changed to/from 'confirmed', confirmed report deleted.
create or replace function private.trust_on_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and old.status = 'confirmed' then
    perform private.refresh_trust(old.reported);
  end if;
  if tg_op in ('INSERT', 'UPDATE') and new.status = 'confirmed'
     and (tg_op = 'INSERT' or old.status <> 'confirmed' or old.reported is distinct from new.reported) then
    perform private.refresh_trust(new.reported);
  end if;
  return null;
end;
$$;

drop trigger if exists trust_on_report on public.reports;
create trigger trust_on_report
  after insert or update of status, reported or delete on public.reports
  for each row execute function private.trust_on_report();

-- activity_participants: insert/delete only when the row actually affects trust
-- (confirmed_at set or no_show), plus updates of confirmed_at / no_show.
create or replace function private.trust_on_participant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and new.confirmed_at is null and not new.no_show then
    return null;
  end if;
  if tg_op = 'DELETE' and old.confirmed_at is null and not old.no_show then
    return null;
  end if;
  if tg_op = 'UPDATE'
     and old.user_id = new.user_id
     and old.no_show is not distinct from new.no_show
     and old.confirmed_at is not distinct from new.confirmed_at then
    return null;
  end if;
  if tg_op in ('UPDATE', 'DELETE') then
    perform private.refresh_trust(old.user_id);
  end if;
  if tg_op = 'INSERT' or (tg_op = 'UPDATE' and new.user_id <> old.user_id) then
    perform private.refresh_trust(new.user_id);
  end if;
  return null;
end;
$$;

drop trigger if exists trust_on_participant on public.activity_participants;
create trigger trust_on_participant
  after insert or update or delete on public.activity_participants
  for each row execute function private.trust_on_participant();

-- activity_withdrawals: only late withdrawals affect trust (-5).
create or replace function private.trust_on_withdrawal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and not new.late then
    return null;
  end if;
  if tg_op = 'DELETE' and not old.late then
    return null;
  end if;
  if tg_op = 'UPDATE' and not old.late and not new.late then
    return null;
  end if;
  if tg_op in ('UPDATE', 'DELETE') then
    perform private.refresh_trust(old.user_id);
  end if;
  if tg_op = 'INSERT' or (tg_op = 'UPDATE' and new.user_id <> old.user_id) then
    perform private.refresh_trust(new.user_id);
  end if;
  return null;
end;
$$;

drop trigger if exists trust_on_withdrawal on public.activity_withdrawals;
create trigger trust_on_withdrawal
  after insert or update or delete on public.activity_withdrawals
  for each row execute function private.trust_on_withdrawal();

-- activities: refresh participants in deterministic user_id order to avoid lock deadlocks.
create or replace function private.trust_on_activity_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.refresh_trust(ap.user_id)
     from (select distinct user_id from public.activity_participants where activity_id = new.id order by user_id) ap;
  return null;
end;
$$;

revoke all on function private.trust_on_report()          from public, anon, authenticated;
revoke all on function private.trust_on_participant()     from public, anon, authenticated;
revoke all on function private.trust_on_withdrawal()      from public, anon, authenticated;
revoke all on function private.trust_on_activity_status() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Daily refresh (account age). Cheap at this scale: one ordered pass over all profiles.
-- ---------------------------------------------------------------------------
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('outthere-refresh-trust', '15 3 * * *',
    'select private.refresh_trust(id) from public.profiles order by id');
exception when others then
  raise notice 'pg_cron unavailable (%): the account-age bonus is applied on the next trust event only', sqlerrm;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Trust levels for the 60-point maximum. The two views are rewritten in place from their
-- installed definition (pg_get_viewdef); only the thresholds change: 85 -> 50, 60 -> 35,
-- 30 -> 15. Columns, filters and grants of whichever version is installed stay as they are.
-- If a later migration recreates either view with the old thresholds, re-run this block.
-- ---------------------------------------------------------------------------
do $$
declare
  v_view text;
  v_old  text;
  v_new  text;
begin
  foreach v_view in array array['public.public_profiles', 'public.activity_cards'] loop
    v_old := pg_get_viewdef(v_view::regclass);
    v_new := regexp_replace(v_old, '(trust_score >= )85\M', '\150', 'g');
    v_new := regexp_replace(v_new, '(trust_score >= )60\M', '\135', 'g');
    v_new := regexp_replace(v_new, '(trust_score >= )30\M', '\115', 'g');
    if v_new = v_old then
      raise notice '% has no old trust thresholds, left as is', v_view;
    else
      execute format('create or replace view %s with (security_invoker = false) as %s', v_view, v_new);
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. activities_before_write: same as 0002, plus users cannot move an activity away from
-- 'verified' (a participant cancelling a verified activity removed +5 from everyone).
-- Definer functions and the service role are not affected (current_user is not anon/authenticated).
-- ---------------------------------------------------------------------------
create or replace function private.activities_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    if new.starts_at is distinct from old.starts_at
       and new.chat_closes_at is not distinct from old.chat_closes_at then
      new.chat_closes_at := null; -- recompute below
    end if;
  end if;

  -- 'verified' is only reachable through public.confirm_activity_code().
  if current_user in ('anon', 'authenticated')
     and new.status = 'verified'
     and (tg_op = 'INSERT' or old.status <> 'verified') then
    raise exception 'activities can only be verified by exchanging confirmation codes';
  end if;

  -- ... and final for users.
  if current_user in ('anon', 'authenticated')
     and tg_op = 'UPDATE'
     and old.status = 'verified'
     and new.status <> 'verified' then
    raise exception 'a verified activity cannot change status' using errcode = '42501';
  end if;

  if new.chat_closes_at is null then
    new.chat_closes_at := new.starts_at + interval '24 hours';
  end if;
  return new;
end;
$$;
