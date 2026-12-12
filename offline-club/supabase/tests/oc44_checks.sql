-- OC44 checks: daily suggestions (private.build_suggestions / public.ensure_my_suggestions,
-- migration 20261212000023_suggestions_fixes.sql).
--
-- How to run: after all migrations, as `postgres` (Supabase SQL Editor, or
--   psql -v ON_ERROR_STOP=1 -f offline-club/supabase/tests/oc44_checks.sql).
-- Everything runs in one transaction that is rolled back, so nothing is kept. A failed check
-- raises an exception naming it; success prints "OC44 checks passed".
--
-- The fixture lives ~200 km from Cluj (45.0, 25.0), so the seeded places (> 5 km) never mix in.

begin;

do $checks$
declare
  v_today date := (now() at time zone 'Europe/Bucharest')::date;
  -- 18:00 local tomorrow: always > 3 h away, and "tomorrow" fills today's list.
  v_start timestamptz := ((now() at time zone 'Europe/Bucharest')::date + 1 + time '18:00') at time zone 'Europe/Bucharest';
  -- Viewers: VM male middle, VS female same_gender_only, VI introvert, VB blocked by PB.
  vm uuid := 'c44c0000-0000-4000-8000-000000000001';
  vs uuid := 'c44c0000-0000-4000-8000-000000000002';
  vi uuid := 'c44c0000-0000-4000-8000-000000000003';
  vb uuid := 'c44c0000-0000-4000-8000-000000000004';
  -- Participants.
  pm uuid := 'c44c0000-0000-4000-8000-000000000011';
  pf uuid := 'c44c0000-0000-4000-8000-000000000012';
  pb uuid := 'c44c0000-0000-4000-8000-000000000013';
  near_place uuid := 'c44c0000-0000-4000-8000-0000000000a1';
  far_place  uuid := 'c44c0000-0000-4000-8000-0000000000a2';
  a_mixed  uuid := 'c44c0000-0000-4000-8000-0000000000b1';
  a_female uuid := 'c44c0000-0000-4000-8000-0000000000b2';
  a_women  uuid := 'c44c0000-0000-4000-8000-0000000000b3';
  a_far    uuid := 'c44c0000-0000-4000-8000-0000000000b4';
  a_big    uuid := 'c44c0000-0000-4000-8000-0000000000b5';
  a_small  uuid := 'c44c0000-0000-4000-8000-0000000000b6';
  a_blk    uuid := 'c44c0000-0000-4000-8000-0000000000b7';
  a_bonus  uuid := 'c44c0000-0000-4000-8000-0000000000b8';
  v_n      int;
  v_before jsonb;
  v_after  jsonb;
  v_gone   uuid[];
begin
  insert into auth.users (id, aud, role, email)
  select u, 'authenticated', 'authenticated', u::text || '@oc44.test'
    from unnest(array[vm, vs, vi, vb, pm, pf, pb]) u;
  insert into public.profiles (id, display_name, gender, social_style, same_gender_only, lat, lng) values
    (vm, 'VM', 'M', 'middle',    false, 45.0, 25.0),
    (vs, 'VS', 'F', 'middle',    true,  45.0, 25.0),
    (vi, 'VI', 'F', 'introvert', false, 45.0, 25.0),
    (vb, 'VB', 'M', 'middle',    false, 45.0, 25.0),
    (pm, 'PM', 'M', 'middle',    false, 45.0, 25.0),
    (pf, 'PF', 'F', 'middle',    false, 45.0, 25.0),
    (pb, 'PB', 'M', 'middle',    false, 45.0, 25.0);
  insert into public.blocks (blocker, blocked) values (pb, vb);

  insert into public.places (id, name, kind, lat, lng) values
    (near_place, 'OC44 near', 'cafe', 45.001, 25.0),   -- ~0.1 km
    (far_place,  'OC44 far',  'cafe', 45.1,   25.0);   -- ~11 km

  insert into public.activities (id, title, starts_at, status, is_generated, category, format,
                                 min_participants, max_participants, duration_minutes, place_id, women_only)
  select x.id, 'OC44 ' || x.t, v_start, 'open', true, 'games', x.fmt, 2, x.mx, 90, x.pl, x.wo
    from (values
      (a_mixed,  'mixed',  'group',      6, near_place, false),
      (a_female, 'female', 'group',      6, near_place, false),
      (a_women,  'women',  'group',      6, near_place, true),
      (a_far,    'far',    'group',      6, far_place,  false),
      (a_big,    'big',    'group',      8, near_place, false),
      (a_small,  'small',  'group',      4, near_place, false),
      (a_blk,    'blk',    'group',      6, near_place, false),
      (a_bonus,  'bonus',  'group',      6, near_place, false)
    ) as x(id, t, fmt, mx, pl, wo);
  -- Fillers so every viewer can get 5: three 1 la 1 and three small groups.
  insert into public.activities (id, title, starts_at, status, is_generated, category, format,
                                 min_participants, max_participants, duration_minutes, place_id)
  select ('c44c0000-0000-4000-8000-0000000000c' || n)::uuid, 'OC44 filler ' || n, v_start, 'open', true,
         'games', case when n <= 3 then 'one_on_one' else 'group' end, 2,
         case when n <= 3 then 2 else 4 end, 90, near_place
    from generate_series(1, 6) n;

  insert into public.activity_participants (activity_id, user_id) values
    (a_mixed, pm), (a_mixed, pf), (a_female, pf), (a_blk, pb);

  -- Challenge bonus (OC41) already holds rank 6 for VM today.
  insert into public.activity_suggestions (user_id, day, rank, activity_id) values (vm, v_today, 6, a_bonus);

  perform private.build_suggestions(u, v_today, 1) from unnest(array[vm, vs, vi, vb]) u;

  -- 1. same_gender_only hides mixed-gender activities (and keeps same-gender ones possible).
  if exists (select 1 from public.activity_suggestions where user_id = vs and activity_id = a_mixed) then
    raise exception 'OC44 check failed: same_gender_only viewer got a mixed-gender activity';
  end if;
  if not exists (select 1 from private.suggestion_candidates(vs, v_today) where id = a_female) then
    raise exception 'OC44 check failed: same_gender_only viewer lost a same-gender activity';
  end if;
  -- 2. women only hidden for men.
  if exists (select 1 from public.activity_suggestions where user_id in (vm, vb) and activity_id = a_women)
     or exists (select 1 from private.suggestion_candidates(vm, v_today) where id = a_women) then
    raise exception 'OC44 check failed: women-only activity shown to a man';
  end if;
  -- 3. > 5 km hidden.
  if exists (select 1 from public.activity_suggestions where activity_id = a_far)
     or exists (select 1 from private.suggestion_candidates(vm, v_today) where id = a_far) then
    raise exception 'OC44 check failed: activity > 5 km away suggested';
  end if;
  -- 4. introvert gets no group > 4.
  if exists (select 1 from public.activity_suggestions s join public.activities a on a.id = s.activity_id
              where s.user_id = vi and a.format = 'group' and a.max_participants > 4) then
    raise exception 'OC44 check failed: introvert got a group of more than 4';
  end if;
  -- 5. blocked participant's activity hidden.
  if exists (select 1 from private.suggestion_candidates(vb, v_today) where id = a_blk) then
    raise exception 'OC44 check failed: activity with a blocked participant suggested';
  end if;
  -- Full lists where enough candidates exist; bonus rank 6 kept and not duplicated.
  select count(*) into v_n from public.activity_suggestions where user_id = vm and day = v_today and rank <= 5;
  if v_n <> 5 then
    raise exception 'OC44 check failed: VM got % suggestions instead of 5', v_n;
  end if;
  if not exists (select 1 from public.activity_suggestions where user_id = vm and day = v_today and rank = 6 and activity_id = a_bonus)
     or (select count(*) from public.activity_suggestions where user_id = vm and activity_id = a_bonus) <> 1 then
    raise exception 'OC44 check failed: challenge bonus (rank 6) touched or duplicated';
  end if;

  -- 6. second call is a no-op.
  select jsonb_agg(to_jsonb(s) order by s.user_id, s.rank) into v_before
    from public.activity_suggestions s where s.user_id in (vm, vs, vi, vb);
  if (select sum(private.build_suggestions(u, v_today, 1)) from unnest(array[vm, vs, vi, vb]) u) <> 0 then
    raise exception 'OC44 check failed: second call filled something';
  end if;
  select jsonb_agg(to_jsonb(s) order by s.user_id, s.rank) into v_after
    from public.activity_suggestions s where s.user_id in (vm, vs, vi, vb);
  if v_before is distinct from v_after then
    raise exception 'OC44 check failed: second call changed the rows';
  end if;

  -- 7. only today is filled (also through the RPC, as the signed-in user).
  perform set_config('request.jwt.claims', json_build_object('sub', vm, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', vm::text, true);  -- older auth.uid() reads this one
  perform public.ensure_my_suggestions();
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.activity_suggestions where user_id in (vm, vs, vi, vb) and day <> v_today) then
    raise exception 'OC44 check failed: a day other than today was filled';
  end if;
  if not has_function_privilege('authenticated', 'public.ensure_my_suggestions()', 'execute')
     or has_function_privilege('anon', 'public.ensure_my_suggestions()', 'execute')
     or has_function_privilege('authenticated', 'private.build_suggestions(uuid, date, int)', 'execute') then
    raise exception 'OC44 check failed: function grants';
  end if;

  -- 8. stale rows (cancelled, full) are replaced; the bonus rank stays.
  select array_agg(activity_id order by rank) into v_gone
    from (select activity_id, rank from public.activity_suggestions
           where user_id = vm and day = v_today and rank <= 5 order by rank limit 2) x;
  update public.activities set status = 'cancelled' where id = v_gone[1];
  update public.activities set max_participants = 2 where id = v_gone[2];
  insert into public.activity_participants (activity_id, user_id) values (v_gone[2], pm), (v_gone[2], pf)
  on conflict do nothing;
  if exists (select 1 from private.suggestion_candidates(vm, v_today) where id = any (v_gone)) then
    raise exception 'OC44 check failed: fixture did not make the activities stale';
  end if;
  if private.build_suggestions(vm, v_today, 1) <> 1 then
    raise exception 'OC44 check failed: stale rows were not refilled';
  end if;
  if exists (select 1 from public.activity_suggestions where user_id = vm and activity_id = any (v_gone)) then
    raise exception 'OC44 check failed: stale rows (cancelled / full) still suggested';
  end if;
  select count(*) into v_n from public.activity_suggestions where user_id = vm and day = v_today and rank <= 5;
  if v_n <> 5 then
    raise exception 'OC44 check failed: VM has % suggestions after the top-up instead of 5', v_n;
  end if;
  if not exists (select 1 from public.activity_suggestions where user_id = vm and day = v_today and rank = 6 and activity_id = a_bonus) then
    raise exception 'OC44 check failed: top-up removed the challenge bonus';
  end if;

  raise notice 'OC44 checks passed';
end;
$checks$;

rollback;
