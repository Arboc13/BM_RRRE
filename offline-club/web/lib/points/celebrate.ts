/**
 * When to play the streak animation (OC75): once each time the streak goes up, either right after
 * a correct code or the next time you open your profile. What was last shown is remembered in
 * localStorage, per account, so a reload or a second outing the same day does not replay it.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { dayKey, streakDays, streakTrail, type TrailDay } from "./logic";

/** The streak as it was the last time we looked: on which day, and how long. */
export interface SeenStreak {
  day: string;
  streak: number;
}

/** The streak right now. PointsSummary has these fields too. */
export interface StreakNow {
  streakDays: number;
  outingToday: boolean;
  /** The last 7 days, today last. */
  trail: TrailDay[];
}

export interface StreakCelebrationData {
  from: number;
  to: number;
  trail: TrailDay[];
}

/** Celebrate if today has an outing and we have not shown this streak length today yet. */
export function streakToCelebrate(seen: SeenStreak | null, now: StreakNow): StreakCelebrationData | null {
  const today = now.trail.at(-1)?.key;
  if (!today || !now.outingToday || now.streakDays < 1) return null;
  if (seen && seen.day === today && seen.streak >= now.streakDays) return null;
  return { from: now.streakDays - 1, to: now.streakDays, trail: now.trail };
}

const storageKey = (userId: string) => `outthere:streak-seen:${userId}`;

function readSeen(userId: string): SeenStreak | null {
  try {
    const v = JSON.parse(localStorage.getItem(storageKey(userId)) ?? "null") as Partial<SeenStreak> | null;
    return v && typeof v.day === "string" && typeof v.streak === "number" ? { day: v.day, streak: v.streak } : null;
  } catch {
    return null;
  }
}

/**
 * What to celebrate now, if anything, and remember the current streak as seen (so it plays once).
 * Browser only.
 */
export function claimStreakCelebration(userId: string, now: StreakNow): StreakCelebrationData | null {
  const celebration = streakToCelebrate(readSeen(userId), now);
  const today = now.trail.at(-1)?.key;
  if (today) {
    try {
      localStorage.setItem(storageKey(userId), JSON.stringify({ day: today, streak: now.streakDays } satisfies SeenStreak));
    } catch {
      // Private mode or storage full: the animation may play again, nothing else breaks.
    }
  }
  return celebration;
}

/** The signed-in user's streak from their streak_day rows (lighter than loadPoints). */
export async function loadStreakNow(
  supabase: SupabaseClient,
  today: Date,
): Promise<{ userId: string; now: StreakNow } | null> {
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id;
  if (!userId) return null;
  const { data, error } = await supabase.from("point_events").select("ref").eq("reason", "streak_day");
  if (error) return null;
  const days = ((data ?? []) as { ref: string }[]).map((r) => r.ref);
  return {
    userId,
    now: { streakDays: streakDays(days, today), outingToday: days.includes(dayKey(today)), trail: streakTrail(days, today) },
  };
}
