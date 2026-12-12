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

export interface QuestionnaireState {
  categories: HabitCategory[];
  timeWindows: TimeWindow[];
  wantLess: HabitCategory[];
}

export type MaxActivityHour = 20 | 22 | 24;
export const MAX_ACTIVITY_HOURS: readonly MaxActivityHour[] = [20, 22, 24];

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

export function toggleDay(days: number[], day: number): number[] {
  return days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort((a, b) => a - b);
}

const isHour = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/** Reads onboarding_answers.time_windows (jsonb); anything malformed is dropped. */
export function parseTimeWindows(raw: unknown): TimeWindow[] {
  if (!Array.isArray(raw)) return [];
  const out: TimeWindow[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    if (!isHabitCategory(r.category) || !isHour(r.from_hour, 0, 23) || !isHour(r.to_hour, 1, 24)) continue;
    if (r.from_hour >= r.to_hour || !Array.isArray(r.days)) continue;
    const days = [...new Set(r.days)];
    if (days.length === 0 || !days.every((d) => isHour(d, 1, 7))) continue;
    out.push({ category: r.category, fromHour: r.from_hour, toHour: r.to_hour, days: (days as number[]).sort((a, b) => a - b) });
  }
  return out;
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
