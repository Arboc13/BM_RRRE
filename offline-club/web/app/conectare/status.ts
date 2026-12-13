/** Pure helpers for /conectare: which pairing code to show and how fresh the phone data is. */

export interface PairingCodeRow {
  code: string;
  expires_at: string;
  used_at: string | null;
  created_at: string;
}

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

/** The newest code that is unused and hasn't expired yet, or null. Codes are single use. */
export function activeCode(codes: PairingCodeRow[], now: Date): PairingCodeRow | null {
  const valid = codes.filter((c) => c.used_at === null && new Date(c.expires_at).getTime() > now.getTime());
  valid.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return valid[0] ?? null;
}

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

/** "expiră azi la 18:30" / "expiră pe 19 dec." */
export function formatExpiry(expiresAt: string, now: Date): string {
  const e = new Date(expiresAt);
  if (localDay(e) === localDay(now)) {
    return `expiră azi la ${String(e.getHours()).padStart(2, "0")}:${String(e.getMinutes()).padStart(2, "0")}`;
  }
  return `expiră pe ${e.getDate()} ${MONTHS[e.getMonth()]}`;
}

/** Poll every 15 s while waiting for a phone to pair (the user watches the status), every 60 s once one is connected. */
export const POLL_WAITING_MS = 15_000;
export const POLL_CONNECTED_MS = 60_000;

export function pollIntervalMs(connected: boolean): number {
  return connected ? POLL_CONNECTED_MS : POLL_WAITING_MS;
}

/** Milliseconds until the code expires (0 if already expired), capped so it fits in setTimeout. */
export function msUntilExpiry(expiresAt: string, now: Date): number {
  return Math.min(Math.max(0, new Date(expiresAt).getTime() - now.getTime()), 2_147_483_647);
}
