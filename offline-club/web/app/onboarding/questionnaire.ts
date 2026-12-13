/**
 * The initial questionnaire (table onboarding_answers): which phone categories the user
 * spends time on, when, and which they want less of. Used for habits until the phone has
 * 3 days of data. Pure helpers, no React, no Supabase.
 *
 * Days here are 1 = Monday … 7 = Sunday, as stored in the database.
 * lib/habits uses 0 = Monday, so we shift by one before calling formatDays.
 */
import { formatDays, HABIT_CATEGORIES, type HabitCategory } from "@/lib/habits";

export interface TimeWindow {
  category: HabitCategory;
  fromHour: number;
  /** Exclusive, at most 24 (midnight). */
  toHour: number;
  /** 1 = Monday … 7 = Sunday, ascending. */
  days: number[];
}

/** When the user is free for activities (onboarding_answers.free_windows). Same rules as TimeWindow. */
export interface FreeWindow {
  fromHour: number;
  /** Exclusive, at most 24 (midnight). */
  toHour: number;
  /** 1 = Monday … 7 = Sunday, ascending. */
  days: number[];
}

export interface QuestionnaireState {
  categories: HabitCategory[];
  timeWindows: TimeWindow[];
  wantLess: HabitCategory[];
}

/**
 * Apps the user can say they want to use less. Android can't tell Reels or Shorts apart
 * from the main app, hence the labels. Categories match APP_OVERRIDES in lib/habits.
 */
export const TARGET_APPS = [
  { id: "instagram", label: "Instagram (și Reels)", category: "social" },
  { id: "facebook", label: "Facebook", category: "social" },
  { id: "tiktok", label: "TikTok", category: "short-video" },
  { id: "youtube", label: "YouTube (și Shorts)", category: "streaming" },
  { id: "snapchat", label: "Snapchat", category: "social" },
  { id: "reddit", label: "Reddit", category: "social" },
  { id: "x", label: "X (Twitter)", category: "social" },
  { id: "netflix", label: "Netflix", category: "streaming" },
  { id: "twitch", label: "Twitch", category: "streaming" },
  { id: "games", label: "Jocuri", category: "games" },
] as const satisfies readonly { id: string; label: string; category: HabitCategory }[];

export type TargetAppId = (typeof TARGET_APPS)[number]["id"];

export function isTargetApp(v: unknown): v is TargetAppId {
  return TARGET_APPS.some((a) => a.id === v);
}

const appCategory = (id: TargetAppId): HabitCategory => TARGET_APPS.find((a) => a.id === id)!.category;

/** Latest hour for activities (profiles.max_activity_hour); NO_CURFEW = "Fără oră limită". */
export type MaxActivityHour = 18 | 19 | 20 | 21 | 22 | 23 | 24;
export const NO_CURFEW = 24;
export const MAX_ACTIVITY_HOURS: readonly MaxActivityHour[] = [18, 19, 20, 21, 22, 23, 24];
export const DEFAULT_MAX_ACTIVITY_HOUR: MaxActivityHour = 22;

export function isMaxActivityHour(v: unknown): v is MaxActivityHour {
  return MAX_ACTIVITY_HOURS.includes(v as MaxActivityHour);
}

/** "21:00", or "Fără oră limită" for NO_CURFEW. */
export function formatCurfew(h: MaxActivityHour): string {
  return h === NO_CURFEW ? "Fără oră limită" : formatHour(h);
}

/** Daily phone-time goal (onboarding_answers.daily_goal_minutes), in steps of 15 minutes. */
export const DAILY_GOAL_MIN = 15;
export const DAILY_GOAL_MAX = 720;
export const DAILY_GOAL_STEP = 15;

export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
export const WEEKDAY_SHORT = ["L", "Ma", "Mi", "J", "V", "S", "D"];
export const WEEKDAY_NAMES = ["luni", "marți", "miercuri", "joi", "vineri", "sâmbătă", "duminică"];

export const DEFAULT_WINDOW: Omit<TimeWindow, "category"> = { fromHour: 18, toHour: 20, days: [1, 2, 3, 4, 5] };

/** Quick picks for "Când?". */
export const HOUR_PRESETS: { id: string; label: string; fromHour: number; toHour: number }[] = [
  { id: "lunch", label: "În pauza de prânz", fromHour: 12, toHour: 14 },
  { id: "evening", label: "Seara, 18–20", fromHour: 18, toHour: 20 },
  { id: "late", label: "Seara târziu, 20–22", fromHour: 20, toHour: 22 },
  { id: "night", label: "Noaptea, 22–24", fromHour: 22, toHour: 24 },
];

export const DAY_PRESETS: { id: string; label: string; days: number[] }[] = [
  { id: "week", label: "Luni–vineri", days: [1, 2, 3, 4, 5] },
  { id: "weekend", label: "Weekend", days: [6, 7] },
  { id: "all", label: "Zilnic", days: [1, 2, 3, 4, 5, 6, 7] },
];

/** Typical activity length in hours; activities must end by the max hour. */
const ACTIVITY_HOURS = 2;

export function isHabitCategory(v: unknown): v is HabitCategory {
  return typeof v === "string" && (HABIT_CATEGORIES as readonly string[]).includes(v);
}

/** Selects or deselects a category; a new one gets a default window, a removed one loses its window and mark. */
export function toggleCategory<S extends QuestionnaireState>(state: S, category: HabitCategory): S {
  if (state.categories.includes(category)) {
    return {
      ...state,
      categories: state.categories.filter((c) => c !== category),
      timeWindows: state.timeWindows.filter((w) => w.category !== category),
      wantLess: state.wantLess.filter((c) => c !== category),
    };
  }
  return {
    ...state,
    categories: [...state.categories, category],
    timeWindows: [
      ...state.timeWindows.filter((w) => w.category !== category),
      { category, ...DEFAULT_WINDOW, days: [...DEFAULT_WINDOW.days] },
    ],
  };
}

/**
 * Selects or deselects an app and keeps the questionnaire consistent: categories are the
 * categories of the chosen apps (in order of first selection) and want_less is the same list.
 * A new category gets the default window; a category with no apps left loses its window.
 */
export function toggleApp<S extends QuestionnaireState & { targetApps: TargetAppId[] }>(state: S, appId: TargetAppId): S {
  const targetApps = state.targetApps.includes(appId)
    ? state.targetApps.filter((a) => a !== appId)
    : [...state.targetApps, appId];
  const c = appCategory(appId);
  const used = targetApps.some((a) => appCategory(a) === c);
  let next: S = { ...state, targetApps };
  // Only the toggled app's category changes, so categories saved before OC72 keep their windows.
  if (used !== next.categories.includes(c)) next = toggleCategory(next, c);
  if (used && !next.wantLess.includes(c)) next = { ...next, wantLess: [...next.wantLess, c] };
  return next;
}

export function toggleDay(days: number[], day: number): number[] {
  return days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort((a, b) => a - b);
}

const isHour = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/** Hours and days of a stored window, or null when malformed (from < to, end by midnight, days 1..7). */
function parseHoursDays(r: Record<string, unknown>): FreeWindow | null {
  if (!isHour(r.from_hour, 0, 23) || !isHour(r.to_hour, 1, 24) || r.from_hour >= r.to_hour) return null;
  if (!Array.isArray(r.days)) return null;
  const days = [...new Set(r.days)];
  if (days.length === 0 || !days.every((d) => isHour(d, 1, 7))) return null;
  return { fromHour: r.from_hour, toHour: r.to_hour, days: (days as number[]).sort((a, b) => a - b) };
}

const objects = (raw: unknown): Record<string, unknown>[] =>
  Array.isArray(raw) ? raw.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object") : [];

/** Reads onboarding_answers.time_windows (jsonb); anything malformed is dropped. */
export function parseTimeWindows(raw: unknown): TimeWindow[] {
  const out: TimeWindow[] = [];
  for (const r of objects(raw)) {
    const w = parseHoursDays(r);
    if (w && isHabitCategory(r.category)) out.push({ category: r.category, ...w });
  }
  return out;
}

/** Reads onboarding_answers.free_windows (jsonb); anything malformed is dropped. */
export function parseFreeWindows(raw: unknown): FreeWindow[] {
  return objects(raw).flatMap((r) => parseHoursDays(r) ?? []);
}

/** "18:00"; 24 is shown as "00:00". */
export function formatHour(h: number): string {
  return `${String(h % 24).padStart(2, "0")}:00`;
}

/** "luni–joi", "zilnic", … for database days (1 = Monday). */
export function formatDbDays(days: number[]): string {
  return formatDays(days.map((d) => d - 1));
}

/**
 * The live sentence under the form, e.g. "Îți vom propune activități în jurul orei 18:00, luni–joi."
 * Want-less categories come first; at most two windows are named. A window that would run past
 * the max hour moves earlier, so the activity still ends in time.
 */
export function suggestionSummary(state: QuestionnaireState, maxActivityHour: MaxActivityHour): string | null {
  const chosen = state.timeWindows.filter((w) => state.categories.includes(w.category) && w.days.length > 0);
  if (chosen.length === 0) return null;
  const ordered = [
    ...chosen.filter((w) => state.wantLess.includes(w.category)),
    ...chosen.filter((w) => !state.wantLess.includes(w.category)),
  ];
  const parts: string[] = [];
  for (const w of ordered) {
    const hour = Math.max(0, Math.min(w.fromHour, maxActivityHour - ACTIVITY_HOURS));
    const part = `în jurul orei ${formatHour(hour)}, ${formatDbDays(w.days)}`;
    if (!parts.includes(part)) parts.push(part);
    if (parts.length === 2) break;
  }
  return `Îți vom propune activități ${parts.join(", și ")}.`;
}
