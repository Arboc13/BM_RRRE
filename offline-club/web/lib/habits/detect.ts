/**
 * Habit profile (spec, "Algoritmul", pasul 1):
 * - minutes per category, for every hour of every weekday, averaged over the last 14 days;
 * - a habit is a category and a 2-hour window with more than 45 minutes on average,
 *   on at least 3 days of the week;
 * - each person has at most 5 habits, the most frequent first (docs/functionalitati.md:
 *   "Maximum 5 obiceiuri, cele mai dese"); with too little phone data they come from the questionnaire.
 * Nobody is ranked by screen time: habits only decide what we propose and when.
 */
import { habitCategoryOf, type HabitCategory } from './categories';

/** One row of screen_time_hourly, as the Android collector sends it. */
export interface ScreenTimeRow {
  app_package: string;
  app_category?: string | null;
  /** Local calendar day, YYYY-MM-DD. */
  day: string;
  hour: number;
  minutes: number;
}

export interface Habit {
  category: HabitCategory;
  /** 0 = Monday … 6 = Sunday, ascending. */
  days: number[];
  fromHour: number;
  /** Exclusive; may exceed 24 for windows crossing midnight (e.g. 25 = 01:00). */
  toHour: number;
  /** Average minutes in the window, over the days that qualify. */
  avgMinutes: number;
  source: 'phone' | 'questionnaire';
}

/** A habit the person described in the initial questionnaire. */
export type QuestionnaireHabit = Omit<Habit, 'source' | 'avgMinutes'> & { avgMinutes?: number };

export const WINDOW_DAYS = 14;
export const WINDOW_HOURS = 2;
export const MIN_WINDOW_MINUTES = 45;
export const MIN_DAYS_PER_WEEK = 3;
export const MAX_HABITS = 5;
/** Fewer days of phone data than this and the questionnaire leads. */
export const MIN_PHONE_DAYS = 3;

/** Monday = 0 … Sunday = 6, for a YYYY-MM-DD day (calendar date, no time zone). */
export function weekdayOf(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

function addDays(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

/** How many times each weekday occurs in [fromDay, today] (inclusive). */
function weekdayCounts(fromDay: string, today: string): number[] {
  const counts = new Array<number>(7).fill(0);
  for (let i = 0; i < WINDOW_DAYS; i++) {
    const day = addDays(today, -i);
    if (day < fromDay) break;
    counts[weekdayOf(day)]++;
  }
  return counts;
}

/** avg[category][weekday][hour] = average minutes over the observed span (up to 14 days). */
export function averageGrid(rows: ScreenTimeRow[], today: string): Map<HabitCategory, number[][]> {
  const first = addDays(today, -(WINDOW_DAYS - 1));
  let earliest: string | null = null;
  for (const r of rows) {
    if (r.day < first || r.day > today || r.hour < 0 || r.hour > 23) continue;
    if (earliest === null || r.day < earliest) earliest = r.day;
  }
  const grid = new Map<HabitCategory, number[][]>();
  if (earliest === null) return grid;
  const counts = weekdayCounts(earliest, today);
  for (const r of rows) {
    if (r.day < first || r.day > today || r.hour < 0 || r.hour > 23) continue;
    const category = habitCategoryOf(r.app_package, r.app_category);
    if (!category) continue;
    let byDay = grid.get(category);
    if (!byDay) {
      byDay = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
      grid.set(category, byDay);
    }
    const wd = weekdayOf(r.day);
    byDay[wd][r.hour] += Math.max(0, Math.min(60, r.minutes)) / (counts[wd] || 1);
  }
  return grid;
}

/** Distinct days with any phone data in the last 14 days. */
export function phoneDays(rows: ScreenTimeRow[], today: string): number {
  const first = addDays(today, -(WINDOW_DAYS - 1));
  return new Set(rows.filter((r) => r.day >= first && r.day <= today).map((r) => r.day)).size;
}

interface Candidate extends Habit {
  weight: number;
}

/** Shortest distance in hours between two start hours on the 24-hour clock. */
function circularHourDistance(a: number, b: number): number {
  const diff = Math.abs(a - b) % 24;
  return Math.min(diff, 24 - diff);
}

/**
 * Collapses every contiguous block of qualifying windows of one category (e.g. a 6h+ evening
 * session, or a block wrapping past midnight) into its strongest 2-hour peak.
 */
function collapseCategoryBlocks(candidates: Candidate[]): Candidate[] {
  const seen = new Array<boolean>(candidates.length).fill(false);
  const winners: Candidate[] = [];
  for (let i = 0; i < candidates.length; i++) {
    if (seen[i]) continue;
    seen[i] = true;
    const queue = [i];
    let best = candidates[i];
    while (queue.length > 0) {
      const cur = candidates[queue.pop()!];
      if (cur.weight > best.weight || (cur.weight === best.weight && cur.fromHour < best.fromHour)) {
        best = cur;
      }
      for (let j = 0; j < candidates.length; j++) {
        if (seen[j]) continue;
        if (circularHourDistance(cur.fromHour, candidates[j].fromHour) <= WINDOW_HOURS) {
          seen[j] = true;
          queue.push(j);
        }
      }
    }
    winners.push(best);
  }
  return winners;
}

/** Habits found in phone data, most frequent first (total minutes), at most MAX_HABITS (5); two habits of one category are at least 2 hours apart. */
export function detectPhoneHabits(rows: ScreenTimeRow[], today: string): Habit[] {
  const winners: Candidate[] = [];
  for (const [category, byDay] of averageGrid(rows, today)) {
    const categoryCandidates: Candidate[] = [];
    for (let from = 0; from < 24; from++) {
      const days: number[] = [];
      let total = 0;
      for (let wd = 0; wd < 7; wd++) {
        let minutes = 0;
        for (let offset = 0; offset < WINDOW_HOURS; offset++) {
          const h = from + offset;
          minutes += h < 24 ? byDay[wd][h] : byDay[(wd + 1) % 7][h - 24];
        }
        if (minutes > MIN_WINDOW_MINUTES) {
          days.push(wd);
          total += minutes;
        }
      }
      if (days.length < MIN_DAYS_PER_WEEK) continue;
      const avgMinutes = Math.round(total / days.length);
      categoryCandidates.push({
        category,
        days,
        fromHour: from,
        toHour: from + WINDOW_HOURS,
        avgMinutes,
        source: 'phone',
        weight: total,
      });
    }
    winners.push(...collapseCategoryBlocks(categoryCandidates));
  }
  winners.sort((a, b) => b.weight - a.weight || a.fromHour - b.fromHour);
  const picked: Habit[] = [];
  for (const c of winners) {
    if (picked.length >= MAX_HABITS) break;
    // Same category: keep at least one window length (2 h) between separate habits on the 24 h clock.
    const clash = picked.some(
      (p) => p.category === c.category && circularHourDistance(p.fromHour, c.fromHour) < WINDOW_HOURS * 2,
    );
    if (clash) continue;
    const { weight: _weight, ...habit } = c;
    void _weight;
    picked.push(habit);
  }
  return picked;
}

/**
 * The habits shown on the profile and used by the generator: phone habits when there are
 * at least 3 days of data, then questionnaire habits for categories the phone did not find,
 * up to MAX_HABITS (5) in all.
 */
export function buildHabitProfile(rows: ScreenTimeRow[], questionnaire: QuestionnaireHabit[], today: string): Habit[] {
  const fromPhone = phoneDays(rows, today) >= MIN_PHONE_DAYS ? detectPhoneHabits(rows, today) : [];
  const covered = new Set(fromPhone.map((h) => h.category));
  const fromQuestionnaire: Habit[] = questionnaire
    .filter((q) => !covered.has(q.category))
    .map((q) => ({ ...q, days: [...q.days].sort((a, b) => a - b), avgMinutes: q.avgMinutes ?? 0, source: 'questionnaire' as const }));
  return [...fromPhone, ...fromQuestionnaire].slice(0, MAX_HABITS);
}
