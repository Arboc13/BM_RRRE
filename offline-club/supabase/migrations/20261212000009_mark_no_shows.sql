-- Offline Club (OC30): unannounced absences.
--
--   mark_no_shows()   after the code window of a generated activity closes (starts_at + 24 h),
--                     participants who never confirmed with a 4-digit code get no_show = true.
--
-- The trust score is computed in TypeScript (lib/trust, -15 per no-show) from
-- activity_participants.no_show; nothing set it to true before this migration.
--
-- Only activities that were 'verified' count: at least two people met and confirmed,
-- so whoever stayed unconfirmed did not show up. A confirmed activity where nobody
-- used the codes is ambiguous and is left alone. Withdrawals are not no-shows (the
-- row is deleted by leave_activity and recorded in activity_withdrawals).
--
-- Idempotent and safe to call often: the activity pages call it before reading.

create or replace function public.mark_no_shows()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if auth.uid() is null and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  update public.activity_participants ap
     set no_show = true
    from public.activities a
   where a.id = ap.activity_id
     and a.is_generated
     and a.status = 'verified'
     and now() >= a.starts_at + interval '24 hours'
     and ap.confirmed_at is null
     and not ap.no_show;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

comment on function public.mark_no_shows() is
  'Marks participants of verified generated activities who never confirmed with a code, once the '
  'code window (start + 24 h) has closed. Returns how many rows were marked.';

revoke all on function public.mark_no_shows() from public, anon;
grant execute on function public.mark_no_shows() to authenticated, service_role;
