/** Time helpers for the feed. Everything user-facing runs on Europe/Bucharest time. */

export const FEED_TIME_ZONE = 'Europe/Bucharest';

interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function wallClock(now: Date, timeZone: string): WallClock {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour') % 24,
    minute: get('minute'),
    second: get('second'),
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Calendar day (YYYY-MM-DD) of `now` in Bucharest. */
export function feedDay(now: Date, timeZone = FEED_TIME_ZONE): string {
  const w = wallClock(now, timeZone);
  return `${w.year}-${pad(w.month)}-${pad(w.day)}`;
}

/** YYYY-MM-DD `days` before `day` (calendar arithmetic, no time zone involved). */
export function addDays(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole years between a birth date (YYYY-MM-DD) and `day` (YYYY-MM-DD). */
export function ageOn(birthDate: string, day: string): number {
  const [by, bm, bd] = birthDate.slice(0, 10).split('-').map(Number);
  const [y, m, d] = day.split('-').map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

/**
 * lib/templates works in the process' local time (its tests inject a local "now"). The server runs
 * in UTC, so we hand it a Date whose *local* fields show the Bucharest wall clock, then shift the
 * result back to a real instant with `toInstant`.
 */
export function bucharestClock(now: Date, timeZone = FEED_TIME_ZONE): { local: Date; toInstant: (d: Date) => Date } {
  const w = wallClock(now, timeZone);
  const local = new Date(w.year, w.month - 1, w.day, w.hour, w.minute, w.second, now.getMilliseconds());
  const offset = local.getTime() - now.getTime();
  return { local, toInstant: (d: Date) => new Date(d.getTime() - offset) };
}

/** 32-bit FNV-1a hash, used to seed the daily RNG from user id + day. */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
