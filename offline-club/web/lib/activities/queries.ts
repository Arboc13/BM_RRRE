import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActivityCard, ActivityStatus, Suggestion, SuggestionReason } from "./types";

/** Local calendar day "YYYY-MM-DD". */
function localDay(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Today's suggestions for the signed-in user, in rank order, with their cards. */
export async function loadSuggestions(supabase: SupabaseClient, day: string = localDay()): Promise<Suggestion[]> {
  // Cancels open activities that missed the minimum, so the feed never shows them.
  await supabase.rpc("cancel_unfilled_activities");
  // Builds / tops up today's suggestions for this account (migrations 0013, 0023).
  // Only "function not found" (PGRST202, migration not applied) is ignored.
  const { error: ensureError } = await supabase.rpc("ensure_my_suggestions");
  if (ensureError && ensureError.code !== "PGRST202") throw ensureError;

  const { data: rows, error } = await supabase
    .from("activity_suggestions")
    .select("rank, reason, activity_id")
    .eq("day", day)
    .order("rank");
  if (error) throw error;
  if (!rows?.length) return [];

  const ids = rows.map((r) => r.activity_id as string);
  const { data: cards, error: cardError } = await supabase.from("activity_cards").select("*").in("id", ids);
  if (cardError) throw cardError;
  const byId = new Map((cards as ActivityCard[]).map((c) => [c.id, c]));

  return rows.flatMap((r) => {
    const card = byId.get(r.activity_id as string);
    return card ? [{ rank: r.rank as number, reason: (r.reason ?? {}) as SuggestionReason, card }] : [];
  });
}

/** One activity card, or null if it does not exist or the viewer may not see it. */
export async function loadActivityCard(supabase: SupabaseClient, id: string): Promise<ActivityCard | null> {
  const { data, error } = await supabase.from("activity_cards").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return (data as ActivityCard | null) ?? null;
}

/** Activities the viewer joined, soonest first (past ones included, for history). */
export async function loadMyActivities(supabase: SupabaseClient): Promise<ActivityCard[]> {
  const { data, error } = await supabase
    .from("activity_cards")
    .select("*")
    .eq("i_joined", true)
    .order("starts_at", { ascending: true });
  if (error) throw error;
  return (data as ActivityCard[]) ?? [];
}

/** Error from join/leave with a message that can be shown as is (Romanian, from the database). */
export class ActivityActionError extends Error {}

function actionError(error: { message?: string; code?: string }): ActivityActionError {
  const msg = error.code === "P0001" && error.message ? error.message : "Nu am reușit. Încearcă din nou.";
  return new ActivityActionError(msg);
}

/** Joins an activity. Returns the new status ("confirmed" once the minimum is reached). */
export async function joinActivity(supabase: SupabaseClient, id: string): Promise<ActivityStatus> {
  const { data, error } = await supabase.rpc("join_activity", { p_activity: id });
  if (error) throw actionError(error);
  return data as ActivityStatus;
}

/** Leaves an activity. Under 3 h before the start it counts as a late withdrawal. */
export async function leaveActivity(supabase: SupabaseClient, id: string): Promise<ActivityStatus> {
  const { data, error } = await supabase.rpc("leave_activity", { p_activity: id });
  if (error) throw actionError(error);
  return data as ActivityStatus;
}
