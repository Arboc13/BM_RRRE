-- OC42 checks: impressions, friend requests and activity invites under RLS / the 0011 + 0021 RPCs.
--
-- How to run: on a database with every migration applied (e.g. the supabase/postgres Docker image),
-- as postgres (needs to insert into auth.users and switch to the authenticated role):
--   psql -U postgres -d postgres -v ON_ERROR_STOP=1 -f offline-club/supabase/tests/oc42_checks.sql
-- It builds its own users and activities inside one transaction and rolls everything back.
-- Any failed check raises an exception; success ends with the notice "OC42 checks passed".

begin;

-- Run the rest of the statement as an authenticated user (auth.uid() = p_user).
create function pg_temp.as_user(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p_user::text, true); -- older auth.uid() reads this one
  perform set_config('role', 'authenticated', true);
end;
$$;

-- Runs p_sql as p_user and fails the script unless it raises an error whose message contains p_expect.
create function pg_temp.expect_error(p_user uuid, p_sql text, p_expect text, p_label text) returns void language plpgsql as $$
begin
  begin
    perform pg_temp.as_user(p_user);
    execute p_sql;
  exception when others then
    perform set_config('role', 'postgres', true);
    if position(p_expect in sqlerrm) = 0 then
      raise exception 'FAIL %: expected "%", got "%"', p_label, p_expect, sqlerrm;
    end if;
    return;
  end;
  raise exception 'FAIL %: no error', p_label;
end;
$$;

-- Runs p_sql as p_user and returns its single text result (fails the script on any error).
create function pg_temp.run_as(p_user uuid, p_sql text) returns text language plpgsql as $$
declare v text;
begin
  perform pg_temp.as_user(p_user);
  execute p_sql into v;
  perform set_config('role', 'postgres', true);
  return v;
end;
$$;

grant execute on all functions in schema pg_temp to authenticated;

-- ---------------------------------------------------------------------------
-- Fixtures. a = attendee (F), b = attendee (M), c = no-show (M), d = friend of a (F),
-- e = friend of a (M), s = suspended friend, k = friend who blocked a, x = stranger.
-- ---------------------------------------------------------------------------
create temp table u (k text primary key, id uuid not null) on commit drop;
insert into u values
  ('a', '0c420000-0000-4000-8000-00000000000a'), ('b', '0c420000-0000-4000-8000-00000000000b'),
  ('c', '0c420000-0000-4000-8000-00000000000c'), ('d', '0c420000-0000-4000-8000-00000000000d'),
  ('e', '0c420000-0000-4000-8000-00000000000e'), ('s', '0c420000-0000-4000-8000-000000000005'),
  ('k', '0c420000-0000-4000-8000-000000000006'), ('x', '0c420000-0000-4000-8000-000000000007');
grant select on u to authenticated;

insert into auth.users (instance_id, id, aud, role, email)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', k || '@oc42.test' from u;
insert into public.profiles (id, display_name, gender)
select id, upper(k), case when k in ('a', 'd') then 'F' else 'M' end from u;
update public.profiles set suspended = true where id = (select id from u where k = 's');
insert into public.blocks (blocker, blocked)
values ((select id from u where k = 'k'), (select id from u where k = 'a'));
insert into public.friend_requests (from_user, to_user, status)
select (select id from u where k = 'a'), id, 'accepted' from u where k in ('d', 'e', 's', 'k');

-- v: verified, a and b confirmed, c never confirmed and marked no-show.
-- o: open, 4 seats.  w: open, women only.  f: open and full (2/2).
create temp table act (k text primary key, id uuid not null) on commit drop;
insert into act values
  ('v', '0c420000-0000-4000-a000-000000000001'), ('o', '0c420000-0000-4000-a000-000000000002'),
  ('w', '0c420000-0000-4000-a000-000000000003'), ('f', '0c420000-0000-4000-a000-000000000004');
grant select on act to authenticated;

insert into public.activities (id, title, starts_at, status, is_generated, min_participants, max_participants, women_only)
values
  ((select id from act where k = 'v'), 'OC42 verified', now() - interval '2 hours', 'verified', true, 2, 6, false),
  ((select id from act where k = 'o'), 'OC42 open', now() + interval '2 days', 'open', true, 2, 4, false),
  ((select id from act where k = 'w'), 'OC42 women', now() + interval '3 days', 'open', true, 2, 4, true),
  ((select id from act where k = 'f'), 'OC42 full', now() + interval '4 days', 'confirmed', true, 2, 2, false);
insert into public.activity_participants (activity_id, user_id, confirmed_at, no_show) values
  ((select id from act where k = 'v'), (select id from u where k = 'a'), now(), false),
  ((select id from act where k = 'v'), (select id from u where k = 'b'), now(), false),
  ((select id from act where k = 'v'), (select id from u where k = 'c'), null, true),
  ((select id from act where k = 'o'), (select id from u where k = 'a'), null, false),
  ((select id from act where k = 'w'), (select id from u where k = 'a'), null, false),
  ((select id from act where k = 'f'), (select id from u where k = 'a'), null, false),
  ((select id from act where k = 'f'), (select id from u where k = 'b'), null, false);

-- ---------------------------------------------------------------------------
-- Impressions and friend requests: only between people who attended.
-- ---------------------------------------------------------------------------
select pg_temp.expect_error((select id from u where k = 'c'),
  $q$insert into public.impressions (activity_id, to_user, tags)
     values ((select id from act where k = 'v'), (select id from u where k = 'a'), array['friendly'])$q$,
  'row-level security', 'no-show leaves an impression');
select pg_temp.expect_error((select id from u where k = 'a'),
  $q$insert into public.impressions (activity_id, to_user, tags)
     values ((select id from act where k = 'v'), (select id from u where k = 'c'), array['friendly'])$q$,
  'row-level security', 'impression for a no-show');
select pg_temp.expect_error((select id from u where k = 'c'),
  $q$insert into public.friend_requests (to_user) values ((select id from u where k = 'b'))$q$,
  'row-level security', 'no-show sends a friend request');
select pg_temp.expect_error((select id from u where k = 'b'),
  $q$insert into public.friend_requests (to_user) values ((select id from u where k = 'c'))$q$,
  'row-level security', 'friend request to a no-show');

select pg_temp.run_as((select id from u where k = 'a'),
  $q$insert into public.impressions (activity_id, to_user, tags)
     values ((select id from act where k = 'v'), (select id from u where k = 'b'), array['friendly', 'punctual'])
     returning id::text$q$);
select pg_temp.run_as((select id from u where k = 'b'),
  $q$insert into public.friend_requests (to_user) values ((select id from u where k = 'a')) returning id::text$q$);

do $$
begin
  if (select count(*) from public.impressions where activity_id = (select id from act where k = 'v')) <> 1 then
    raise exception 'FAIL attendee impression not stored';
  end if;
  if (select count(*) from public.friend_requests where to_user = (select id from u where k = 'a') and status = 'pending') <> 1 then
    raise exception 'FAIL attendee friend request not stored';
  end if;
  if pg_temp.run_as((select id from u where k = 'a'),
       format('select public.verified_activity_count(%L)::text', (select id from u where k = 'c'))) <> '0' then
    raise exception 'FAIL verified_activity_count counts a no-show';
  end if;
  if pg_temp.run_as((select id from u where k = 'b'),
       format('select public.verified_activity_count(%L)::text', (select id from u where k = 'a'))) <> '1' then
    raise exception 'FAIL verified_activity_count misses an attended activity';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Invites.
-- ---------------------------------------------------------------------------
select pg_temp.expect_error((select id from u where k = 'a'),
  $q$select public.invite_to_activity((select id from act where k = 'o'), (select id from u where k = 'x'))$q$,
  'Poți invita doar prieteni', 'invite a stranger');
select pg_temp.expect_error((select id from u where k = 'a'),
  $q$select public.invite_to_activity((select id from act where k = 'o'), (select id from u where k = 'b'))$q$,
  'Poți invita doar prieteni', 'invite a pending (not accepted) friend');
select pg_temp.expect_error((select id from u where k = 'a'),
  $q$select public.invite_to_activity((select id from act where k = 'f'), (select id from u where k = 'd'))$q$,
  'Nu mai sunt locuri', 'invite into a full activity');
select pg_temp.expect_error((select id from u where k = 'a'),
  $q$select public.invite_to_activity((select id from act where k = 'w'), (select id from u where k = 'e'))$q$,
  'doar pentru femei', 'invite a man into a women-only activity');
select pg_temp.expect_error((select id from u where k = 'a'),
  $q$select public.invite_to_activity((select id from act where k = 'o'), (select id from u where k = 's'))$q$,
  'Nu poți invita', 'invite a suspended friend');
select pg_temp.expect_error((select id from u where k = 'a'),
  $q$select public.invite_to_activity((select id from act where k = 'o'), (select id from u where k = 'k'))$q$,
  'Nu poți invita', 'invite a friend who blocked me');
select pg_temp.expect_error((select id from u where k = 'b'),
  $q$select public.invite_to_activity((select id from act where k = 'o'), (select id from u where k = 'a'))$q$,
  'Poți invita doar la activitățile la care ești înscris', 'invite from a non-participant');

create temp table inv (k text primary key, id uuid not null) on commit drop;
grant select on inv to authenticated;
insert into inv values
  ('d', pg_temp.run_as((select id from u where k = 'a'),
     $q$select public.invite_to_activity((select id from act where k = 'o'), (select id from u where k = 'd'))::text$q$)::uuid),
  ('e', pg_temp.run_as((select id from u where k = 'a'),
     $q$select public.invite_to_activity((select id from act where k = 'o'), (select id from u where k = 'e'))::text$q$)::uuid),
  ('dw', pg_temp.run_as((select id from u where k = 'a'),
     $q$select public.invite_to_activity((select id from act where k = 'w'), (select id from u where k = 'd'))::text$q$)::uuid);

-- Only the invitee answers.
select pg_temp.expect_error((select id from u where k = 'a'),
  $q$select public.respond_invite((select id from inv where k = 'd'), true)$q$,
  'Invitația nu există', 'the inviter accepts for the friend');
select pg_temp.expect_error((select id from u where k = 'e'),
  $q$select public.respond_invite((select id from inv where k = 'd'), false)$q$,
  'Invitația nu există', 'someone else declines');

do $$
begin
  if pg_temp.run_as((select id from u where k = 'd'),
       $q$select public.respond_invite((select id from inv where k = 'd'), true)$q$) not in ('open', 'confirmed') then
    raise exception 'FAIL accept did not return the activity status';
  end if;
  if not exists (select 1 from public.activity_participants
                  where activity_id = (select id from act where k = 'o') and user_id = (select id from u where k = 'd')) then
    raise exception 'FAIL accepting did not join the activity';
  end if;
  if pg_temp.run_as((select id from u where k = 'e'),
       $q$select public.respond_invite((select id from inv where k = 'e'), false)$q$) <> 'declined' then
    raise exception 'FAIL decline';
  end if;
  -- Re-inviting returns the same invite and does not reset the answer.
  if pg_temp.run_as((select id from u where k = 'a'),
       $q$select public.invite_to_activity((select id from act where k = 'o'), (select id from u where k = 'e'))::text$q$)::uuid
     <> (select id from inv where k = 'e') then
    raise exception 'FAIL re-invite is not idempotent';
  end if;
  if (select count(*) from public.activity_invites where activity_id = (select id from act where k = 'o')
         and to_user = (select id from u where k = 'e')) <> 1
     or (select status from public.activity_invites where id = (select id from inv where k = 'e')) <> 'declined' then
    raise exception 'FAIL re-invite created a duplicate or reset the answer';
  end if;
end;
$$;

select pg_temp.expect_error((select id from u where k = 'e'),
  $q$select public.respond_invite((select id from inv where k = 'e'), true)$q$,
  'Ai refuzat deja', 'accept after decline');

do $$ begin raise notice 'OC42 checks passed'; end $$;
rollback;
