/**
 * The "no phone" challenge (docs/flux.md, section 4) and the time-won intro: pure logic,
 * no React and no Supabase. Times are the browser's local time, like the rest of the site.
 */
import { formatMinutes, type Habit } from "@/lib/habits";

/** A night challenge ends at 07:00. */
export const NIGHT_END_HOUR = 7;
/** Minutes of phone use still counted as a success (an alarm, an urgent message). */
export const CHALLENGE_TOLERANCE_MINUTES = 5;
/** Extra activities the next day after a success. */
export const CHALLENGE_BONUS_COUNT = 2;
/** Note the database writes on bonus suggestions (migration 0010). */
export const CHALLENGE_BONUS_NOTE = "Bonus pentru provocarea fără telefon";

export type HabitWindow = Pick<Habit, "category" | "days" | "fromHour" | "toHour">;

export type ChallengeKind = "night" | "window" | "default";

export interface ChallengeWindow {
  kind: ChallengeKind;
  endsAt: Date;
  /** The habit window the challenge covers (kind "window"). */
  habit?: HabitWindow;
}

const HOUR_MS = 60 * 60 * 1000;

/** 0 = Monday … 6 = Sunday, like lib/habits. */
const weekdayOf = (d: Date) => (d.getDay() + 6) % 7;
const atHour = (d: Date, hour: number, dayOffset = 0) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + dayOffset, hour);

/** After the latest activity hour, or before 07:00. A max hour of 24 means midnight. */
export function isNight(now: Date, maxActivityHour: number): boolean {
  const h = now.getHours();
  return h >= maxActivityHour || h < NIGHT_END_HOUR;
}

/** The habit windows of today that contain `now` (fromHour ≤ hour < toHour). */
export function currentHabitWindows(now: Date, habits: readonly HabitWindow[]): HabitWindow[] {
  const h = now.getHours();
  const wd = weekdayOf(now);
  return habits.filter((x) => x.days.includes(wd) && x.fromHour <= h && h < x.toHour);
}

/**
 * How long a challenge offered now lasts:
 *  - after the max hour (or at night): until 07:00 next morning;
 *  - inside a habit window: until the window ends (never past the max hour);
 *  - otherwise (the demo button): until the end of the next full hour, capped at the max hour.
 */
export function challengeWindow({
  now,
  maxActivityHour,
  habits,
}: {
  now: Date;
  maxActivityHour: number;
  habits: readonly HabitWindow[];
}): ChallengeWindow {
  if (isNight(now, maxActivityHour)) {
    const offset = now.getHours() < NIGHT_END_HOUR ? 0 : 1;
    return { kind: "night", endsAt: atHour(now, NIGHT_END_HOUR, offset) };
  }
  const cap = atHour(now, maxActivityHour);
  const open = currentHabitWindows(now, habits).sort((a, b) => b.toHour - a.toHour);
  if (open.length > 0) {
    const end = atHour(now, open[0].toHour);
    return { kind: "window", endsAt: end < cap ? end : cap, habit: open[0] };
  }
  const fallback = atHour(now, now.getHours() + 2);
  return { kind: "default", endsAt: fallback < cap ? fallback : cap };
}

export type ChallengeTrigger = "after_max_hour" | "no_activity";

/**
 * Whether the app would offer the challenge on its own right now: the user is up after their
 * max hour, or today's current habit window has no suggested activity in it (an activity
 * counts from one hour before the window, like the scoring).
 */
export function challengeTrigger({
  now,
  maxActivityHour,
  habits,
  suggestionStarts,
}: {
  now: Date;
  maxActivityHour: number;
  habits: readonly HabitWindow[];
  suggestionStarts: readonly string[];
}): ChallengeTrigger | null {
  if (isNight(now, maxActivityHour)) return "after_max_hour";
  const open = currentHabitWindows(now, habits);
  if (open.length === 0) return null;
  const covered = open.some((w) =>
    suggestionStarts.some((iso) => {
      const s = new Date(iso);
      return s >= atHour(now, w.fromHour - 1) && s < atHour(now, w.toHour);
    }),
  );
  return covered ? null : "no_activity";
}

export interface Countdown {
  done: boolean;
  totalSeconds: number;
  hours: number;
  minutes: number;
  seconds: number;
}

/** Time left until `endsAt`, in whole seconds (rounded up, so it shows 0 only at the end). */
export function countdown(endsAt: Date, now: Date): Countdown {
  const totalSeconds = Math.max(0, Math.ceil((endsAt.getTime() - now.getTime()) / 1000));
  return {
    done: totalSeconds === 0,
    totalSeconds,
    hours: Math.floor(totalSeconds / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "1:29:45". */
export function formatCountdown(c: Countdown): string {
  return `${c.hours}:${pad(c.minutes)}:${pad(c.seconds)}`;
}

/**
 * Text for the screen-reader live region. Coarse on purpose so it changes rarely:
 * every 15 min above an hour, every 5 min above 10 min, then every minute.
 */
export function countdownAnnouncement(c: Countdown): string {
  if (c.done) return "Provocarea s-a încheiat";
  if (c.totalSeconds < 60) return "Mai e mai puțin de un minut";
  const minutes = Math.ceil(c.totalSeconds / 60);
  const step = minutes > 60 ? 15 : minutes > 10 ? 5 : 1;
  return `Mai sunt ${formatMinutes(Math.ceil(minutes / step) * step)}`;
}

/** "mâine la 07:00" or "ora 17:00". */
export function formatUntil(endsAt: Date, now: Date): string {
  const time = `${pad(endsAt.getHours())}:${pad(endsAt.getMinutes())}`;
  const sameDay =
    endsAt.getFullYear() === now.getFullYear() && endsAt.getMonth() === now.getMonth() && endsAt.getDate() === now.getDate();
  return sameDay ? `ora ${time}` : `mâine la ${time}`;
}

export interface UsageHour {
  /** Local day, YYYY-MM-DD. */
  day: string;
  hour: number;
  minutes: number;
}

/**
 * Phone minutes inside [start, end): hourly rows that overlap the window, partial hours pro rata.
 * Same rule as finish_challenge() in migration 0010.
 */
export function usedMinutesInWindow(rows: readonly UsageHour[], start: Date, end: Date): number {
  let total = 0;
  for (const r of rows) {
    const [y, m, d] = r.day.split("-").map(Number);
    const blockStart = new Date(y, m - 1, d, r.hour).getTime();
    const overlap = Math.min(end.getTime(), blockStart + HOUR_MS) - Math.max(start.getTime(), blockStart);
    if (overlap > 0) total += (r.minutes * overlap) / HOUR_MS;
  }
  return Math.round(total);
}

/** Success = at most a few minutes on the phone during the window. */
export function isChallengeSuccess(usedMinutes: number, tolerance = CHALLENGE_TOLERANCE_MINUTES): boolean {
  return usedMinutes <= tolerance;
}

/** Bonus suggestions are ranks 6–7, marked in the reason by migration 0010. */
export function isBonusSuggestion(s: { rank: number; reason: object }): boolean {
  return s.rank > 5 || (s.reason as { bonus?: unknown }).bonus === "challenge";
}

export interface TimeWonCard {
  status: string;
  duration_minutes: number;
  i_joined: boolean;
}

/** Minutes at verified activities the user took part in. */
export function timeWonMinutes(cards: readonly TimeWonCard[]): number {
  return cards.reduce((sum, c) => (c.i_joined && c.status === "verified" ? sum + Math.max(0, c.duration_minutes) : sum), 0);
}

export function splitMinutes(total: number): { hours: number; minutes: number } {
  const t = Math.max(0, Math.round(total));
  return { hours: Math.floor(t / 60), minutes: t % 60 };
}

/** Animated counter value at `progress` (0..1), ease-out, exactly `target` at the end. */
export function countUp(target: number, progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  return Math.round(target * (1 - (1 - p) ** 3));
}

/** "azi", "mâine" or "pe 14.12" for a YYYY-MM-DD day. */
export function dayLabel(day: string, now: Date): string {
  const [y, m, d] = day.split("-").map(Number);
  const diff = Math.round(
    (new Date(y, m - 1, d).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / (24 * HOUR_MS),
  );
  if (diff === 0) return "azi";
  if (diff === 1) return "mâine";
  return `pe ${pad(d)}.${pad(m)}`;
}
