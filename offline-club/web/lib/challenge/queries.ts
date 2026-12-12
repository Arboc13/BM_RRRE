import type { SupabaseClient } from "@supabase/supabase-js";
import { loadMyActivities, type ActivityCard, type Suggestion, type SuggestionReason } from "@/lib/activities";
import { buildHabitProfile, type ScreenTimeRow } from "@/lib/habits";
import { questionnaireHabits, verifiedMinutes, type OnboardingAnswers } from "@/lib/profile";
import { localDay } from "@/lib/usage";
import type { HabitWindow } from "./logic";

/* Supabase calls for the challenge (migration 0010) and the time-won intro. */

export type ChallengeStatus = "offered" | "accepted" | "declined" | "succeeded" | "failed";

export interface Challenge {
  id: string;
  kind: "night" | "window" | "default";
  status: ChallengeStatus;
  window_start: string;
  window_end: string;
  bonus_day: string;
  used_minutes: number | null;
  bonus_count: number;
  simulated: boolean;
}

const COLUMNS = "id, kind, status, window_start, window_end, bonus_day, used_minutes, bonus_count, simulated";

/** Error with a message that can be shown as is (Romanian, raised by the database). */
export class ChallengeError extends Error {}

function challengeError(error: { message?: string; code?: string }): ChallengeError {
  return new ChallengeError(error.code === "P0001" && error.message ? error.message : "Nu am reușit. Încearcă din nou.");
}

/** The latest challenge of the signed-in user, or null. */
export async function loadLatestChallenge(supabase: SupabaseClient): Promise<Challenge | null> {
  const { data, error } = await supabase
    .from("challenges")
    .select(COLUMNS)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data as Challenge | null) ?? null;
}

async function call(supabase: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<Challenge> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw challengeError(error);
  return data as Challenge;
}

/** Offers a challenge now. `endsAt` = end of the current habit window; without it the database decides. */
export const offerChallenge = (supabase: SupabaseClient, endsAt?: Date) =>
  call(supabase, "offer_challenge", endsAt ? { p_ends_at: endsAt.toISOString() } : {});

export const respondChallenge = (supabase: SupabaseClient, id: string, accept: boolean) =>
  call(supabase, "respond_challenge", { p_challenge: id, p_accept: accept });

/** Checks the phone use; returns succeeded / failed, or accepted while still running. */
export const finishChallenge = (supabase: SupabaseClient, id: string) => call(supabase, "finish_challenge", { p_challenge: id });

/** Demo: success without checking the phone. Refused by the database unless demo mode is on. */
export const simulateChallengeSuccess = (supabase: SupabaseClient, id: string) =>
  call(supabase, "simulate_challenge_success", { p_challenge: id });

/** Whether the demo buttons may be shown (private.app_settings, migration 0022). Off on error. */
export async function loadDemoMode(supabase: SupabaseClient): Promise<boolean> {
  const { data, error } = await supabase.rpc("demo_mode");
  return !error && data === true;
}

/** Whether the signed-in user has a paired phone (RLS: own device tokens only). */
export async function hasPairedPhone(supabase: SupabaseClient): Promise<boolean> {
  const { count, error } = await supabase.from("device_tokens").select("id", { count: "exact", head: true });
  if (error) throw error;
  return (count ?? 0) > 0;
}

export interface ChallengeContext {
  maxActivityHour: number;
  habits: HabitWindow[];
  /** Start times of today's suggested activities. */
  suggestionStarts: string[];
}

const PAGE = 1000;

/** Own screen-time rows between two days (RLS: own rows only). PostgREST caps a response, so page. */
async function loadUsage(supabase: SupabaseClient, from: string, to: string): Promise<ScreenTimeRow[]> {
  const rows: ScreenTimeRow[] = [];
  for (let start = 0; ; start += PAGE) {
    const { data, error } = await supabase
      .from("screen_time_hourly")
      .select("app_package, app_category, day, hour, minutes")
      .gte("day", from)
      .lte("day", to)
      .order("day")
      .order("hour")
      .order("app_package")
      .range(start, start + PAGE - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as ScreenTimeRow[]));
    if (!data || data.length < PAGE) return rows;
  }
}

/** Max hour, habit windows (phone, else questionnaire) and today's suggestions. */
export async function loadChallengeContext(supabase: SupabaseClient, now: Date = new Date()): Promise<ChallengeContext> {
  const today = localDay(now);
  const from = new Date(now);
  from.setDate(from.getDate() - 13);
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id;
  if (!userId) throw new ChallengeError("Nu ești conectat.");
  const [profile, usage, answers, suggestions] = await Promise.all([
    supabase.from("profiles").select("max_activity_hour").eq("id", userId).maybeSingle(),
    loadUsage(supabase, localDay(from), today),
    supabase.from("onboarding_answers").select("categories, time_windows").eq("user_id", userId).maybeSingle(),
    supabase.from("activity_suggestions").select("activity_id").eq("day", today),
  ]);
  const error = profile.error ?? answers.error ?? suggestions.error;
  if (error) throw error;

  const ids = (suggestions.data ?? []).map((s) => s.activity_id as string);
  let suggestionStarts: string[] = [];
  if (ids.length > 0) {
    const { data, error: cardError } = await supabase.from("activity_cards").select("starts_at").in("id", ids);
    if (cardError) throw cardError;
    suggestionStarts = (data ?? []).map((c) => c.starts_at as string);
  }

  const habits = buildHabitProfile(
    usage,
    questionnaireHabits((answers.data as OnboardingAnswers | null) ?? null),
    today,
  );
  return {
    maxActivityHour: (profile.data?.max_activity_hour as number | undefined) ?? 22,
    habits,
    suggestionStarts,
  };
}

/** Bonus suggestions (ranks 6–7) of a day, with their cards. */
export async function loadBonusSuggestions(supabase: SupabaseClient, day: string): Promise<Suggestion[]> {
  const { data: rows, error } = await supabase
    .from("activity_suggestions")
    .select("rank, reason, activity_id")
    .eq("day", day)
    .gt("rank", 5)
    .order("rank");
  if (error) throw error;
  if (!rows?.length) return [];
  const { data: cards, error: cardError } = await supabase
    .from("activity_cards")
    .select("*")
    .in(
      "id",
      rows.map((r) => r.activity_id as string),
    );
  if (cardError) throw cardError;
  const byId = new Map((cards as ActivityCard[]).map((c) => [c.id, c]));
  return rows.flatMap((r) => {
    const card = byId.get(r.activity_id as string);
    return card ? [{ rank: r.rank as number, reason: (r.reason ?? {}) as SuggestionReason, card }] : [];
  });
}

/** Minutes won offline: verified activities the user took part in. */
export async function loadTimeWon(supabase: SupabaseClient): Promise<number> {
  return verifiedMinutes(await loadMyActivities(supabase));
}
