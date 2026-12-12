-- Offline Club: phone pairing with device tokens (docs/autentificare-offline-club.md),
-- done with Postgres functions instead of Edge Functions.
--
--   site (logged in)  create_pairing_code()            -> 6-char code, valid 10 minutes, single use
--   Android (anon)    pair_device(code, device_name)   -> random device token (only its hash is stored)
--   Android (anon)    ingest_usage(token, rows)        -> hourly upload, replaces submit_screen_time
--   Android (anon)    unpair_device(token, delete)     -> disconnect, optionally delete the screen time
--   site (logged in)  delete from device_tokens        -> "Deconectează telefonul"
--
-- Guessing codes: an IP gets at most 5 wrong codes per 15 minutes.

-- ---------------------------------------------------------------------------
-- Codes now live 10 minutes (was 7 days) and are no longer a credential.
-- ---------------------------------------------------------------------------
alter table public.pairing_codes
  alter column expires_at set default (now() + interval '10 minutes');

-- Codes issued under the old 7-day rule stop working now.
update public.pairing_codes
   set expires_at = least(expires_at, now())
 where used_at is null;

-- ---------------------------------------------------------------------------
-- device_tokens: one row per connected phone.
-- ---------------------------------------------------------------------------
create table public.device_tokens (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  -- sha256 hex of the token; the token itself is only on the phone.
  token_hash  text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  device_name text check (char_length(device_name) <= 80),
  created_at  timestamptz not null default now(),
  last_seen   timestamptz
);

create index device_tokens_user_idx on public.device_tokens (user_id);

comment on table public.device_tokens is
  'Connected phones. Only the sha256 of each device token is stored.';

alter table public.device_tokens enable row level security;

create policy device_tokens_select_own on public.device_tokens
  for select to authenticated using (user_id = (select auth.uid()));
create policy device_tokens_delete_own on public.device_tokens
  for delete to authenticated using (user_id = (select auth.uid()));

grant select, delete on public.device_tokens to authenticated;
grant all on public.device_tokens to service_role;

-- Failed pairing attempts per IP, for the 5-per-15-minutes limit. Not exposed to the API.
create table private.pair_attempts (
  ip text not null,
  at timestamptz not null default now()
);
create index pair_attempts_ip_at_idx on private.pair_attempts (ip, at);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function private.token_hash(p_token text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
$$;

create or replace function private.request_ip()
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(
    nullif(btrim(split_part(
      coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json ->> 'x-forwarded-for',
      ',', 1)), ''),
    'unknown');
$$;

-- ---------------------------------------------------------------------------
-- pair_device: exchanges a fresh code for a device token.
-- Returns NULL for a wrong or expired code (a raised error would roll back the
-- attempt record); raises P0429 once the IP is over the limit.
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

-- ---------------------------------------------------------------------------
-- ingest_usage: hourly upload with the device token (same rules as the old
-- submit_screen_time: max 5000 rows, only the top-10 apps per payload).
-- ---------------------------------------------------------------------------
create or replace function public.ingest_usage(p_token text, p_rows jsonb)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_device uuid;
  v_user   uuid;
  v_count  integer;
begin
  select dt.id, dt.user_id
    into v_device, v_user
    from public.device_tokens dt
   where dt.token_hash = private.token_hash(p_token);

  if v_user is null then
    raise exception 'unknown or revoked device token' using errcode = '28000';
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

  update public.device_tokens set last_seen = now() where id = v_device;

  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- unpair_device: the phone disconnects itself; optionally deletes all of the
-- user's screen time ("Deconectează și șterge datele").
-- ---------------------------------------------------------------------------
create or replace function public.unpair_device(p_token text, p_delete_data boolean default false)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  delete from public.device_tokens
   where token_hash = private.token_hash(p_token)
  returning user_id into v_user;

  if v_user is null then
    return false;
  end if;
  if p_delete_data then
    delete from public.screen_time_hourly where user_id = v_user;
  end if;
  return true;
end;
$$;

-- The code is no longer accepted as an upload credential.
drop function public.submit_screen_time(text, jsonb);

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
revoke all on function private.token_hash(text)                      from public;
revoke all on function private.request_ip()                          from public;
revoke all on function public.pair_device(text, text)                from public;
revoke all on function public.ingest_usage(text, jsonb)              from public;
revoke all on function public.unpair_device(text, boolean)           from public;

grant execute on function public.pair_device(text, text)             to anon, authenticated;
grant execute on function public.ingest_usage(text, jsonb)           to anon, authenticated;
grant execute on function public.unpair_device(text, boolean)        to anon, authenticated;
