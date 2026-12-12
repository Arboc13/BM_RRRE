/** Pure helpers for the points card: weeks, streak, balance and history labels. */
import { POINT_REASONS, isPointReason, type PointEvent, type PointReason } from "./rewards";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_RE = /^(\d{4})-W(\d{2})$/;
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

export interface PointsSummary {
  balance: number;
  /** Everything ever earned (positive amounts). */
  earned: number;
  /** Spent in the hamster shop (OC50), as a positive number. */
  spent: number;
  byReason: Record<PointReason, { count: number; points: number }>;
  streakWeeks: number;
  peopleMet: number;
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
  return { balance, earned, spent, byReason, streakWeeks: streakWeeks(weeks, today), peopleMet: byReason.first_meeting.count };
}

export interface PointsContext {
  /** Activity titles by id (only activities you can see). */
  titles: Readonly<Record<string, string>>;
  /** Display names by user id (only people visible to you). */
  names: Readonly<Record<string, string>>;
  /** Hamster shop item names by id, for purchases. */
  items?: Readonly<Record<string, string>>;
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
    default:
      return { title: "Bănuți" };
  }
}
