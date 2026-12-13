/**
 * Browser-side reads and RPCs the activity pages need on top of lib/activities: refreshing
 * statuses, the viewer's own participation rows, and the 4-digit code exchange (migration 0004).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export interface MyParticipation {
  activity_id: string;
  confirmed_at: string | null;
  no_show: boolean;
}

/**
 * Brings statuses up to date before reading: cancels activities that missed the minimum and
 * (migration 0009, once applied) marks no-shows. Failures are ignored: the pages still work.
 */
export async function refreshStatuses(supabase: SupabaseClient): Promise<void> {
  await Promise.allSettled([supabase.rpc("cancel_unfilled_activities"), supabase.rpc("mark_no_shows")]);
}

/** The viewer's participation rows (only non-secret columns; confirm_code is never selected). */
export async function loadMyParticipations(
  supabase: SupabaseClient,
  userId: string,
  activityIds: string[],
): Promise<Map<string, MyParticipation>> {
  if (activityIds.length === 0) return new Map();
  const { data, error } = await supabase
    .from("activity_participants")
    .select("activity_id, confirmed_at, no_show")
    .eq("user_id", userId)
    .in("activity_id", activityIds);
  if (error) throw error;
  return new Map(((data ?? []) as MyParticipation[]).map((r) => [r.activity_id, r]));
}

/** Ids of participants who already confirmed with a code (visible to fellow participants). */
export async function loadConfirmedUserIds(supabase: SupabaseClient, activityId: string): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("activity_participants")
    .select("user_id, confirmed_at")
    .eq("activity_id", activityId)
    .not("confirmed_at", "is", null);
  if (error) throw error;
  return new Set(((data ?? []) as { user_id: string }[]).map((r) => r.user_id));
}

/** My own 4-digit code for an activity, or null if I am not a participant. */
export async function loadMyCode(supabase: SupabaseClient, activityId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("my_confirm_code", { p_activity: activityId });
  if (error) throw error;
  return typeof data === "string" && data ? data : null;
}

/** Enters another participant's code. True on a match. Throws with a Romanian message. */
export async function submitCode(supabase: SupabaseClient, activityId: string, code: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("confirm_activity_code", { p_activity: activityId, p_code: code });
  if (error) {
    if (error.code === "42501") throw new Error("Nu ești înscris la această activitate.");
    if (error.code === "22023") throw new Error("Activitatea a fost anulată.");
    // Code window (0012) and rate limit (0016): the database message is Romanian and meant for the user.
    if ((error.code === "P0001" || error.code === "P0429") && error.message) throw new Error(error.message);
    throw new Error("Nu am putut verifica codul. Încearcă din nou.");
  }
  return data === true;
}

/** Whether the demo buttons may be shown (demo_mode(), migration 0022). False on error. */
export { loadDemoMode } from "@/lib/challenge/queries";

/**
 * Demo (OC81): does what the code exchange at the meeting does, for everyone who joined.
 * Returns how many participants got confirmed (0 if already verified). Refused by the
 * database unless demo mode is on. Throws with a Romanian message.
 */
export async function simulateActivityCheck(supabase: SupabaseClient, activityId: string): Promise<number> {
  const { data, error } = await supabase.rpc("simulate_activity_check", { p_activity: activityId });
  if (error) {
    // Errors raised by the function carry a Romanian message; PostgREST/network errors don't.
    const fromDb = Boolean(error.message) && /^[0-9A-Z]{5}$/.test(error.code ?? "");
    throw new Error(fromDb ? error.message : "Nu am putut simula check-in-ul. Încearcă din nou.");
  }
  return typeof data === "number" ? data : 0;
}
