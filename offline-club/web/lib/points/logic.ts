/** Pure helpers for the points card: weeks, streaks, balance and history labels. */
import { POINT_REASONS, isPointReason, type PointEvent, type PointReason } from "./rewards";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_RE = /^(\d{4})-W(\d{2})$/;
const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTHS = ["ian.", "feb.", "mar.", "apr.", "mai", "iun.", "iul.", "aug.", "sept.", "oct.", "nov.", "dec."];

/** ISO week of a local calendar day, as the database writes it: "2026-W50". */
export function isoWeek(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const weekday = d.getUTCDay() || 7; // Monday = 1 ... Sunday = 7
  d.setUTCDate(d.getUTCDate() + 4 - weekday); // the Thursday decides the year
  const year = d.getUTCFullYear();
  const week = Math.floor((d.getTime() - Date.UTC(year, 0, 1)) / DAY_MS / 7) + 1;
  return `${year}-W${String(week).padStart(2, "0")}`;
}

/** Monday (local midnight) of an ISO week "2026-W50", or null if it is not one. */
export function weekStart(ref: string): Date | null {
  const m = WEEK_RE.exec(ref);
  if (!m) return null;
  const year = Number(m[1]);
  const week = Number(m[2]);
  if (week < 1 || week > 53) return null;
  const jan4Weekday = new Date(Date.UTC(year, 0, 4)).getUTCDay() || 7; // Jan 4 is always in week 1
  const monday = new Date(Date.UTC(year, 0, 4 - (jan4Weekday - 1) + (week - 1) * 7));
  return new Date(monday.getUTCFullYear(), monday.getUTCMonth(), monday.getUTCDate());
}

/** "7–13 dec.", or "28 dec. – 3 ian." across months. Anything else is returned as is. */
export function formatWeek(ref: string): string {
  const mon = weekStart(ref);
  if (!mon) return ref;
  const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
  return mon.getMonth() === sun.getMonth()
    ? `${mon.getDate()}–${sun.getDate()} ${MONTHS[sun.getMonth()]}`
    : `${mon.getDate()} ${MONTHS[mon.getMonth()]} – ${sun.getDate()} ${MONTHS[sun.getMonth()]}`;
}

function previousWeek(ref: string): string {
  const mon = weekStart(ref)!;
  return isoWeek(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() - 7));
}

/**
 * Weeks in a row with at least one verified outing. This week counts if it already has one;
 * if not, the streak from last week is still alive until the week is over.
 */
export function streakWeeks(weeks: readonly string[], today: Date): number {
  const set = new Set(weeks);
  let ref = isoWeek(today);
  if (!set.has(ref)) ref = previousWeek(ref);
  let n = 0;
  while (set.has(ref)) {
    n++;
    ref = previousWeek(ref);
  }
  return n;
}

/** A local calendar day as the database writes it for streak_day: "2026-12-13". */
export function dayKey(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

/** Local midnight of a day "2026-12-13", or null if it is not a real day. */
export function parseDay(ref: string): Date | null {
  const m = DAY_RE.exec(ref);
  if (!m) return null;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return dayKey(date) === ref ? date : null;
}

/** "13 dec.". Anything that is not a day is returned as is. */
export function formatDay(ref: string): string {
  const d = parseDay(ref);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]}` : ref;
}

function dayBefore(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
}

/**
 * Days in a row with at least one verified outing (OC75). Today counts if it already has one;
 * if not, yesterday's streak is still alive until today is over.
 */
export function streakDays(days: readonly string[], today: Date): number {
  const set = new Set(days);
  let d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!set.has(dayKey(d))) d = dayBefore(d);
  let n = 0;
  while (set.has(dayKey(d))) {
    n++;
    d = dayBefore(d);
  }
  return n;
}

/** For every day with an outing, how many days in a row it closes: { "2026-12-13": 3, ... }. */
export function streakLengths(days: readonly string[]): Record<string, number> {
  const sorted = [...new Set(days)].filter((ref) => parseDay(ref)).sort();
  const out: Record<string, number> = {};
  for (const ref of sorted) {
    out[ref] = (out[dayKey(dayBefore(parseDay(ref)!))] ?? 0) + 1;
  }
  return out;
}

export interface PointsSummary {
  balance: number;
  /** Everything ever earned (positive amounts). */
  earned: number;
  /** Spent in the hamster shop (OC50), as a positive number. */
  spent: number;
  byReason: Record<PointReason, { count: number; points: number }>;
  streakWeeks: number;
  /** Days in a row with a verified outing, up to today or yesterday (OC75). */
  streakDays: number;
  /** The longest run of days in a row ever. */
  bestStreakDays: number;
  /** Today already has a verified outing, so the streak is safe for today. */
  outingToday: boolean;
  /** People met for the first time. */
  peopleMet: number;
  /** Times you met up with someone at a verified activity, old friends included (OC75). */
  meetups: number;
}

export function summarizePoints(events: readonly PointEvent[], today: Date): PointsSummary {
  const byReason = Object.fromEntries(POINT_REASONS.map((r) => [r, { count: 0, points: 0 }])) as PointsSummary["byReason"];
  let balance = 0;
  let earned = 0;
  let spent = 0;
  for (const e of events) {
    balance += e.amount;
    if (e.amount > 0) earned += e.amount;
    else spent -= e.amount;
    if (isPointReason(e.reason)) {
      byReason[e.reason].count++;
      byReason[e.reason].points += e.amount;
    }
  }
  const weeks = events.filter((e) => e.reason === "offline_week").map((e) => e.ref);
  const days = events.filter((e) => e.reason === "streak_day").map((e) => e.ref);
  return {
    balance,
    earned,
    spent,
    byReason,
    streakWeeks: streakWeeks(weeks, today),
    streakDays: streakDays(days, today),
    bestStreakDays: Math.max(0, ...Object.values(streakLengths(days))),
    outingToday: days.includes(dayKey(today)),
    peopleMet: byReason.first_meeting.count,
    meetups: byReason.met_up.count,
  };
}

/** The other person in a met_up ref "<activity id>:<person id>". */
export function metUpPerson(ref: string): string | undefined {
  const i = ref.indexOf(":");
  return i > 0 ? ref.slice(i + 1) || undefined : undefined;
}

export interface PointsContext {
  /** Activity titles by id (only activities you can see). */
  titles: Readonly<Record<string, string>>;
  /** Display names by user id (only people visible to you). */
  names: Readonly<Record<string, string>>;
  /** Hamster shop item names by id, for purchases. */
  items?: Readonly<Record<string, string>>;
  /** Days in a row each streak_day closes (streakLengths), for "Ziua 3 la rând". */
  streaks?: Readonly<Record<string, number>>;
}

/** One line of the history: what happened, and where or with whom when we know it. */
export function describeEvent(e: PointEvent, ctx: PointsContext): { title: string; detail?: string } {
  const activity = e.activity_id ? ctx.titles[e.activity_id] : undefined;
  switch (e.reason) {
    case "verified_activity":
      return { title: "Activitate verificată cu codul", detail: activity };
    case "first_meeting":
      return { title: "Ai cunoscut pe cineva nou", detail: ctx.names[e.ref] };
    case "impression_received":
      return { title: "Impresie pozitivă primită", detail: activity };
    case "offline_week":
      return { title: "Săptămână cu cel puțin o ieșire", detail: formatWeek(e.ref) };
    case "screen_time_drop":
      return { title: "Mai puțin timp pe telefon", detail: `${formatWeek(e.ref)}, față de săptămâna dinainte` };
    case "shop_purchase":
      return { title: "Cumpărat din magazin", detail: ctx.items?.[e.ref] };
    case "met_up": {
      const person = metUpPerson(e.ref);
      const name = person ? ctx.names[person] : undefined;
      return { title: name ? `Te-ai văzut cu ${name}` : "Te-ai văzut cu cineva", detail: activity };
    }
    case "streak_day": {
      const n = ctx.streaks?.[e.ref];
      const title =
        n === undefined ? "Zi cu o ieșire" : n > 1 ? `Ziua ${n} la rând cu o ieșire` : "Zi cu o ieșire, începe streak-ul";
      // The card already shows the date; say where you went, or the day if the activity is hidden.
      return { title, detail: activity ?? formatDay(e.ref) };
    }
    default:
      return { title: "Bănuți" };
  }
}
