-- Offline Club: explicit table privileges for the API roles.
-- New Supabase projects no longer grant table privileges to anon/authenticated
-- by default, so the earlier migrations relied on a default that may be off.
-- Row access is still decided by the RLS policies in 20261212000003_rls.sql;
-- these grants only let the policies run. anon gets nothing: every policy is
-- `to authenticated` and the Android app goes through submit_screen_time().

grant select, insert, update, delete on
  public.profiles,
  public.hobbies,
  public.user_hobbies,
  public.groups,
  public.group_members,
  public.screen_time_hourly,
  public.pairing_codes,
  public.friend_requests,
  public.blocks,
  public.activities,
  public.impressions,
  public.reports,
  public.daily_suggestions
to authenticated;

-- activity_participants keeps its column-level grants (confirm_code stays
-- hidden, see 20261212000003_rls.sql); only DELETE is added here.
grant delete on public.activity_participants to authenticated;

-- Server-side jobs (scoring, trust, feed) use the service role.
grant all on all tables in schema public to service_role;
