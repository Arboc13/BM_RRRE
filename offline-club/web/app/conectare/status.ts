/** Pure helpers for /conectare (Get the app): what the app still needs and how fresh the phone data is. */

export interface DeviceRow {
  id: string;
  device_name: string | null;
  created_at: string;
  last_seen: string | null;
}

export interface HourRow {
  /** Local day on the phone, YYYY-MM-DD. */
  day: string;
  /** Local hour on the phone, 0-23. */
  hour: number;
}

/** After this many hours without new data the page warns that the phone stopped sending. */
export const STALE_AFTER_HOURS = 3;

/** "acum 5 min", "acum 3 h", "acum 2 zile", or "niciodată". */
export function formatAgo(iso: string | null, now: Date): string {
  if (!iso) return "niciodată";
  const min = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (min < 1) return "chiar acum";
  if (min < 60) return `acum ${min} min`;
  if (min < 48 * 60) return `acum ${Math.floor(min / 60)} h`;
  return `acum ${Math.floor(min / 1440)} zile`;
}

/** Local date as YYYY-MM-DD (the format the phone uses for `day`). */
export function localDay(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function startOfHour(row: HourRow): Date {
  const [y, m, d] = row.day.split("-").map(Number);
  return new Date(y, m - 1, d, row.hour);
}

const MONTHS = ["ian.", "feb.", "mar.", "apr.", "mai", "iun.", "iul.", "aug.", "sept.", "oct.", "nov.", "dec."];

/** "azi, ora 15", "ieri, ora 22" or "9 dec., ora 8". */
export function formatHourRow(row: HourRow, now: Date): string {
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const [, m, d] = row.day.split("-").map(Number);
  const when =
    row.day === localDay(now) ? "azi" : row.day === localDay(yesterday) ? "ieri" : `${d} ${MONTHS[m - 1]}`;
  return `${when}, ora ${row.hour}`;
}

/** Whole hours since the start of the newest hour with data. */
export function hoursSince(row: HourRow, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - startOfHour(row).getTime()) / 3_600_000));
}

export function isStale(row: HourRow, now: Date): boolean {
  return hoursSince(row, now) >= STALE_AFTER_HOURS;
}

/** "45 min" or "2 h 05 min". */
export function formatMinutes(total: number): string {
  if (total < 60) return `${total} min`;
  return `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, "0")} min`;
}

/** Poll the phone status once a minute; app events and coming back to the tab refresh it sooner. */
export const POLL_MS = 60_000;

/** What the app still needs, inside the app: pairing (automatic after login), then usage access. */
export type AppStep = "connecting" | "needs-access" | "ready";

export function appStep(paired: boolean, usageAccess: boolean): AppStep {
  if (!usageAccess) return "needs-access";
  return paired ? "ready" : "connecting";
}
