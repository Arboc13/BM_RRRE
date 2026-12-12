/**
 * Pure data shaping for the /panou dashboard: screen_time_hourly rows grouped by
 * hour, day, category and app. No Supabase, no React, so it is easy to test.
 */
import {
  HABIT_CATEGORIES,
  HABIT_CATEGORY_LABELS,
  habitCategoryOf,
  type HabitCategory,
  type QuestionnaireHabit,
  type ScreenTimeRow,
  weekdayOf,
} from "@/lib/habits";

export type UsageRow = ScreenTimeRow;

/** Prefix of the rows that sum every app outside the top 10, per category. */
export const OTHER_PREFIX = "_other.";

const clampMinutes = (m: number) => Math.max(0, Math.min(60, m));
const validHour = (h: number) => Number.isInteger(h) && h >= 0 && h <= 23;

export function addDays(day: string, delta: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

/** The n calendar days ending on `today` (inclusive), oldest first. */
export function lastDays(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)));
}

/** Minutes per hour (0–23) of one day; an hour never shows more than 60 minutes. */
export function hourlyTotals(rows: UsageRow[], day: string): number[] {
  const hours = new Array<number>(24).fill(0);
  for (const r of rows) {
    if (r.day === day && validHour(r.hour)) hours[r.hour] += clampMinutes(r.minutes);
  }
  return hours.map((m) => Math.min(60, m));
}

/** grid[i][hour] for each day in `days`, in the same order. */
export function dayGrid(rows: UsageRow[], days: string[]): number[][] {
  return days.map((d) => hourlyTotals(rows, d));
}

export const sum = (values: number[]) => values.reduce((s, v) => s + v, 0);

/** Average daily minutes over the 7 days before today, counting only days with data; null if none. */
export function averageDailyMinutes(rows: UsageRow[], today: string): number | null {
  const days = lastDays(addDays(today, -1), 7);
  const totals = dayGrid(rows, days).map(sum).filter((t) => t > 0);
  return totals.length ? Math.round(sum(totals) / totals.length) : null;
}

/** Rounded percent difference of today against the average; null when there is nothing to compare. */
export function compareToAverage(today: number, average: number | null): number | null {
  if (average === null || average <= 0) return null;
  return Math.round(((today - average) / average) * 100);
}

/** Romanian labels for Android categories that are not habit categories. */
const OTHER_CATEGORY_LABELS: Readonly<Record<string, string>> = {
  image: "Foto",
  photo: "Foto",
  news: "Știri",
  maps: "Hărți",
  productivity: "Productivitate",
  accessibility: "Accesibilitate",
  language: "Limbi străine",
  fitness: "Sport",
};

export interface CategoryKey {
  key: string;
  label: string;
}

/** Category of a row: a habit category, another known Android category, or "other". */
export function categoryOf(appPackage: string, appCategory?: string | null): CategoryKey {
  const raw = appCategory ?? (appPackage.startsWith(OTHER_PREFIX) ? appPackage.slice(OTHER_PREFIX.length) : null);
  const habit = habitCategoryOf(appPackage, raw);
  if (habit) return { key: habit, label: HABIT_CATEGORY_LABELS[habit] };
  const k = raw?.trim().toLowerCase() ?? "";
  if (OTHER_CATEGORY_LABELS[k]) return { key: k, label: OTHER_CATEGORY_LABELS[k] };
  return { key: "other", label: "Altele" };
}

export interface CategoryTotal extends CategoryKey {
  minutes: number;
}

const inDays = (days: string[]) => {
  const set = new Set(days);
  return (r: UsageRow) => set.has(r.day) && validHour(r.hour);
};

/** Minutes per category over `days`, biggest first. */
export function categoryTotals(rows: UsageRow[], days: string[]): CategoryTotal[] {
  const totals = new Map<string, CategoryTotal>();
  for (const r of rows.filter(inDays(days))) {
    const c = categoryOf(r.app_package, r.app_category);
    const t = totals.get(c.key) ?? { ...c, minutes: 0 };
    t.minutes += clampMinutes(r.minutes);
    totals.set(c.key, t);
  }
  return [...totals.values()].filter((t) => t.minutes > 0).sort((a, b) => b.minutes - a.minutes || a.label.localeCompare(b.label));
}

/** Display names of popular apps; other packages get a name made from the package. */
const APP_NAMES: Readonly<Record<string, string>> = {
  "com.zhiliaoapp.musically": "TikTok",
  "com.ss.android.ugc.trill": "TikTok",
  "com.instagram.android": "Instagram",
  "com.facebook.katana": "Facebook",
  "com.facebook.orca": "Messenger",
  "com.snapchat.android": "Snapchat",
  "com.twitter.android": "X",
  "com.reddit.frontpage": "Reddit",
  "com.whatsapp": "WhatsApp",
  "com.discord": "Discord",
  "org.telegram.messenger": "Telegram",
  "com.google.android.youtube": "YouTube",
  "com.netflix.mediaclient": "Netflix",
  "com.disney.disneyplus": "Disney+",
  "com.hbo.hbonow": "HBO Max",
  "tv.twitch.android.app": "Twitch",
  "com.spotify.music": "Spotify",
  "com.google.android.apps.youtube.music": "YouTube Music",
  "com.apple.android.music": "Apple Music",
  "com.android.chrome": "Chrome",
  "com.google.android.gm": "Gmail",
  "com.google.android.apps.maps": "Google Maps",
};

/** Name to show for a package. Aggregated rows are only ever "Alte aplicații · <category>". */
export function appLabel(appPackage: string, appCategory?: string | null): string {
  if (appPackage.startsWith(OTHER_PREFIX)) return `Alte aplicații · ${categoryOf(appPackage, appCategory).label}`;
  if (APP_NAMES[appPackage]) return APP_NAMES[appPackage];
  const last = appPackage.split(".").filter(Boolean).pop() ?? appPackage;
  const words = last.replace(/[_-]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export interface AppTotal {
  key: string;
  name: string;
  category: string;
  minutes: number;
  /** True for "_other.<category>" rows: several apps, no name. */
  aggregated: boolean;
}

/** The apps (and aggregated rows) with the most minutes over `days`. */
export function topApps(rows: UsageRow[], days: string[], limit = 5): AppTotal[] {
  const totals = new Map<string, AppTotal>();
  for (const r of rows.filter(inDays(days))) {
    const t = totals.get(r.app_package) ?? {
      key: r.app_package,
      name: appLabel(r.app_package, r.app_category),
      category: categoryOf(r.app_package, r.app_category).label,
      minutes: 0,
      aggregated: r.app_package.startsWith(OTHER_PREFIX),
    };
    t.minutes += clampMinutes(r.minutes);
    totals.set(r.app_package, t);
  }
  return [...totals.values()]
    .filter((t) => t.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/** A row of onboarding_answers (only the columns the dashboard reads). */
export interface OnboardingAnswers {
  categories: string[] | null;
  time_windows: unknown;
  want_less: string[] | null;
}

const isHabitCategory = (c: unknown): c is HabitCategory => HABIT_CATEGORIES.includes(c as HabitCategory);

/** Questionnaire time windows as habits. The table stores days with 1 = Monday; habits use 0 = Monday. */
export function questionnaireHabits(answers: OnboardingAnswers | null): QuestionnaireHabit[] {
  if (!answers || !Array.isArray(answers.time_windows)) return [];
  const habits: QuestionnaireHabit[] = [];
  for (const w of answers.time_windows as Record<string, unknown>[]) {
    const from = Number(w?.from_hour);
    const to = Number(w?.to_hour);
    if (!isHabitCategory(w?.category) || !validHour(from) || !Number.isInteger(to) || to <= from || to > 24) continue;
    const days = (Array.isArray(w.days) ? w.days : [])
      .map(Number)
      .filter((d) => Number.isInteger(d) && d >= 1 && d <= 7)
      .map((d) => d - 1)
      .sort((a, b) => a - b);
    if (days.length) habits.push({ category: w.category, fromHour: from, toHour: to, days: [...new Set(days)] });
  }
  return habits;
}

/** "09:00". */
export const formatHour = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** Local calendar day (YYYY-MM-DD) of a Date, in the browser's time zone. */
export function localDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const SHORT_DAYS = ["Lun", "Mar", "Mie", "Joi", "Vin", "Sâm", "Dum"];

/** "Azi", "Ieri", otherwise "Mie 9". */
export function dayLabel(day: string, today: string): string {
  if (day === today) return "Azi";
  if (day === addDays(today, -1)) return "Ieri";
  return `${SHORT_DAYS[weekdayOf(day)]} ${Number(day.slice(8))}`;
}
