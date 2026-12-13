-- Offline Club (OC16): activity group chat.
--
--   activity_messages        one row per chat message of an activity
--   select                   participants of the activity; messages from someone blocked either
--                            way are hidden
--   insert                   as yourself, as a participant, not suspended, while the activity is
--                            confirmed ('accepted' for person-to-person, 'confirmed' or 'verified'
--                            for generated ones) and before activities.chat_closes_at
--                            (starts_at + 24 h, set by private.activities_before_write)
--   no update / delete       messages are final
--   realtime                 the table is added to the supabase_realtime publication so the site
--                            gets new messages live (postgres_changes, RLS still applies)
--
-- Safe to re-run: if not exists, drop policy if exists, guarded publication change.

create table if not exists public.activity_messages (
  id          uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities (id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body        text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at  timestamptz not null default now()
);

create index if not exists activity_messages_activity_idx
  on public.activity_messages (activity_id, created_at);
create index if not exists activity_messages_user_idx on public.activity_messages (user_id);

comment on table public.activity_messages is
  'Activity group chat. Opens when the activity is confirmed, closes at activities.chat_closes_at.';

-- ---------------------------------------------------------------------------
-- Is the chat of this activity open for writing right now?
-- ---------------------------------------------------------------------------
create or replace function private.activity_chat_open(p_activity uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.activities a
     where a.id = p_activity
       and a.status in ('accepted', 'confirmed', 'verified')
       and now() < coalesce(a.chat_closes_at, a.starts_at + interval '24 hours')
  );
$$;

revoke all on function private.activity_chat_open(uuid) from public;
grant execute on function private.activity_chat_open(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.activity_messages enable row level security;

drop policy if exists activity_messages_select_participant on public.activity_messages;
create policy activity_messages_select_participant on public.activity_messages
  for select to authenticated
  using (
    private.is_activity_participant(activity_id, (select auth.uid()))
    and not private.is_blocked_between(user_id, (select auth.uid()))
  );

drop policy if exists activity_messages_insert_participant on public.activity_messages;
create policy activity_messages_insert_participant on public.activity_messages
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and private.is_activity_participant(activity_id, user_id)
    and not private.is_suspended(user_id)
    and private.activity_chat_open(activity_id)
  );

grant select, insert on public.activity_messages to authenticated;
grant all on public.activity_messages to service_role;

-- ---------------------------------------------------------------------------
-- Realtime: add the table to the publication once (it exists on Supabase projects).
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'activity_messages'
     ) then
    alter publication supabase_realtime add table public.activity_messages;
  end if;
end;
$$;
