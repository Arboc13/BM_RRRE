-- Offline Club (OC52): security fixes. Only redefines what it has to; nothing is dropped.
--
--   mark_face_verified()       no longer callable by users: anyone signed in could mark themselves
--                              face-verified without any check. Face verification left the product
--                              and the site does not call it. Kept for service_role/postgres.
--   confirm_activity_code()    superset of the OC43 version (0012): same checks, same code window
--                              (30 min before the start .. 24 h after), plus
--                              - only activities that can be confirmed (not 'proposed')
--                              - at most 5 wrong codes per user and activity in 15 minutes (P0429)
--   confirm_code default       4-digit code from gen_random_uuid() (cryptographic) instead of random()
--   pair_device()              same as 0006, plus an advisory lock per IP so a parallel burst cannot
--                              get past the 5-wrong-codes limit (count-then-insert race)
--
-- If OC43's 20261212000012 is applied after this file on an existing database, re-run this file
-- afterwards (0012 would otherwise replace confirm_activity_code with a version without the limit).
--
-- Safe to re-run: create or replace, "if not exists", alter default.

-- ---------------------------------------------------------------------------
-- 1. mark_face_verified: not executable by anon/authenticated any more.
-- ---------------------------------------------------------------------------
revoke all on function public.mark_face_verified() from public, anon, authenticated;
grant execute on function public.mark_face_verified() to service_role;

-- ---------------------------------------------------------------------------
-- 2. confirm_activity_code with a wrong-attempt limit.
-- ---------------------------------------------------------------------------

-- Wrong activity codes per user and activity, for the 5-per-15-minutes limit.
-- Not exposed to the API (same pattern as private.pair_attempts, 0006).
create table if not exists private.code_attempts (
  user_id     uuid not null,
  activity_id uuid not null,
  at          timestamptz not null default now()
);
create index if not exists code_attempts_user_activity_at_idx
  on private.code_attempts (user_id, activity_id, at);

revoke all on table private.code_attempts from public, anon, authenticated;

-- Same signature, return type and behaviour as 0004 + 0012 (OC43). Additions:
--   - status: only 'open', 'confirmed' (v2), 'accepted' (v1) and 'verified' (late confirmers);
--     'proposed' (v1, not accepted yet) is rejected with 22023, like 'cancelled'.
--   - wrong codes: recorded in private.code_attempts on the "return false" path (a raised
--     error would roll the record back); 5 in 15 minutes -> P0429 until they age out.
--     An advisory lock per user and activity serializes the count and the insert.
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
  if v_status not in ('open', 'confirmed', 'accepted', 'verified') then
    raise exception 'Activitatea nu a fost încă acceptată, așa că nu se poate confirma cu cod.'
      using errcode = '22023';
  end if;

  -- Code window (P0001, Romanian: shown as is by the site).
  if now() < v_starts_at - interval '30 minutes' then
    raise exception 'Codul se poate introduce cu cel mult 30 de minute înainte de începerea activității.';
  end if;
  if now() > v_starts_at + interval '24 hours' then
    raise exception 'Timpul pentru introducerea codului a expirat (24 de ore după începerea activității).';
  end if;

  -- Wrong-attempt limit. The lock is released at the end of the transaction.
  perform pg_advisory_xact_lock(
    hashtextextended('code:' || v_user::text || ':' || p_activity::text, 0));

  delete from private.code_attempts where at < now() - interval '1 day';

  if (select count(*) from private.code_attempts
       where user_id = v_user and activity_id = p_activity
         and at > now() - interval '15 minutes') >= 5 then
    raise exception 'Prea multe încercări greșite. Mai încearcă peste 15 minute.'
      using errcode = 'P0429';
  end if;

  if not exists (
    select 1 from public.activity_participants ap
     where ap.activity_id = p_activity
       and ap.user_id <> v_user
       and ap.confirm_code = btrim(coalesce(p_code, ''))
  ) then
    insert into private.code_attempts (user_id, activity_id) values (v_user, p_activity);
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

revoke all on function public.confirm_activity_code(uuid, text)    from public, anon;
grant execute on function public.confirm_activity_code(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. confirm_code default from a cryptographic source. Each gen_random_uuid() (v4) has a fully
-- random first byte; three of them give 24 bits. 2^24 % 10000 leaves a modulo bias of about
-- 0.06% between codes, which is acceptable. Existing codes are left as they are.
-- ---------------------------------------------------------------------------
alter table public.activity_participants
  alter column confirm_code set default lpad(((
      get_byte(uuid_send(gen_random_uuid()), 0) * 65536
    + get_byte(uuid_send(gen_random_uuid()), 0) * 256
    + get_byte(uuid_send(gen_random_uuid()), 0)
  ) % 10000)::text, 4, '0');

-- ---------------------------------------------------------------------------
-- 4. pair_device: identical to 0006 except for the advisory lock per IP, taken before counting,
-- so concurrent calls from one IP count and record their attempts one after another.
-- ---------------------------------------------------------------------------
create or replace function public.pair_device(p_code text, p_device_name text default null)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_ip      text := private.request_ip();
  v_code_id uuid;
  v_user    uuid;
  v_token   text;
begin
  perform pg_advisory_xact_lock(hashtextextended('pair:' || v_ip, 0));

  delete from private.pair_attempts where at < now() - interval '1 day';

  if (select count(*) from private.pair_attempts
       where ip = v_ip and at > now() - interval '15 minutes') >= 5 then
    raise exception 'too many wrong codes, try again in 15 minutes' using errcode = 'P0429';
  end if;

  select pc.id, pc.user_id
    into v_code_id, v_user
    from public.pairing_codes pc
   where pc.code = upper(btrim(coalesce(p_code, '')))
     and pc.used_at is null
     and pc.expires_at > now()
   for update;

  if v_user is null then
    insert into private.pair_attempts (ip) values (v_ip);
    return null;
  end if;

  update public.pairing_codes set used_at = now() where id = v_code_id;

  -- Two v4 UUIDs: 244 random bits from a cryptographic source.
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.device_tokens (user_id, token_hash, device_name, last_seen)
  values (v_user, private.token_hash(v_token), left(btrim(p_device_name), 80), now());

  return v_token;
end;
$$;

revoke all on function public.pair_device(text, text)    from public;
grant execute on function public.pair_device(text, text) to anon, authenticated;
