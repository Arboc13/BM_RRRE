/** Romanian weekday names indexed like Date#getDay (0 = Sunday). */
export const ROMANIAN_WEEKDAYS = [
  'duminică',
  'luni',
  'marți',
  'miercuri',
  'joi',
  'vineri',
  'sâmbătă',
] as const;

/** Normalizes any number to an integer hour in 0..23. */
export function normalizeHour(hour: number): number {
  return ((Math.floor(hour) % 24) + 24) % 24;
}

/**
 * Next local time strictly after `now` whose clock reads `hour`:00.
 * Pure: never reads the real clock and never mutates `now`.
 */
export function nextOccurrenceOfHour(hour: number, now: Date): Date {
  const h = normalizeHour(hour);
  const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, 0, 0, 0);
  if (candidate.getTime() <= now.getTime()) {
    candidate.setDate(candidate.getDate() + 1);
    candidate.setHours(h, 0, 0, 0);
  }
  return candidate;
}

/** "joi 19:00" (local time). */
export function formatSlotRo(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${ROMANIAN_WEEKDAYS[date.getDay()]} ${hh}:${mm}`;
}
