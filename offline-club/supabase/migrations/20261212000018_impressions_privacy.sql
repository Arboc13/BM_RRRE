-- OutThere (OC59): keep impression rows private to the people involved.
--
-- Until now impressions_select_auth let any signed-in user read every row of public.impressions
-- (so anyone could infer who met whom and at which activity). The only public reader was
-- /api/impressions/summary, which only needs aggregate counts per tag.
--
--   impression_tag_counts(p_user)   SECURITY DEFINER summary: total impressions + counts per tag,
--                                   hidden (0 / {}) for blocked or suspended users
--   impressions_select_party        replaces impressions_select_auth: only from_user or to_user
--
-- Safe to re-run in the Supabase SQL Editor.

create or replace function public.impression_tag_counts(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when auth.uid() is null
      or p_user is null
      or private.is_blocked_between(auth.uid(), p_user)
      or (p_user <> auth.uid() and private.is_suspended(p_user))
    then jsonb_build_object('impressions_count', 0, 'tag_counts', '{}'::jsonb)
    else jsonb_build_object(
      'impressions_count', (
        select count(*)::int from public.impressions i where i.to_user = p_user
      ),
      'tag_counts', coalesce((
        select jsonb_object_agg(t.tag, t.cnt)
          from (
            select tag, count(*)::int as cnt
              from public.impressions i, unnest(i.tags) as tag
             where i.to_user = p_user
             group by tag
          ) t
      ), '{}'::jsonb)
    )
  end;
$$;

comment on function public.impression_tag_counts(uuid) is
  'Public profile summary: total positive impressions received and count per tag, without exposing who met whom.';

revoke all on function public.impression_tag_counts(uuid) from public, anon;
grant execute on function public.impression_tag_counts(uuid) to authenticated;

drop policy if exists impressions_select_auth on public.impressions;
drop policy if exists impressions_select_party on public.impressions;
create policy impressions_select_party on public.impressions
  for select to authenticated
  using ((select auth.uid()) in (from_user, to_user));
