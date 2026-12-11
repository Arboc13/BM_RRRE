import type { HourlyProfile } from './types';

/** Total minutes per hour across all apps. */
export function hourlyTotals(profile: HourlyProfile | null): number[] {
  const out = new Array<number>(24).fill(0);
  for (const values of Object.values(profile ?? {})) for (let h = 0; h < 24; h++) out[h] += values[h] ?? 0;
  return out;
}

/** Minutes in the 2-hour window starting at each hour (circular). */
const windows = (totals: number[]): number[] => totals.map((v, h) => v + totals[(h + 1) % 24]);

/** Earliest hour with the maximum value, or null if everything is 0. */
function argmax(xs: number[]): number | null {
  let best = 0;
  for (let h = 1; h < 24; h++) if (xs[h] > xs[best]) best = h;
  return xs[best] > 0 ? best : null;
}

/** Start hour (0-23) of the user's peak 2-hour usage window, or null without data. */
export const temptationWindow = (profile: HourlyProfile | null): number | null =>
  argmax(windows(hourlyTotals(profile)));

/**
 * Start hour of the 2-hour window when both users tend to be on their phones
 * (product of their normalized windows). Falls back to combined usage.
 */
export function sharedTemptationWindow(a: HourlyProfile | null, b: HourlyProfile | null): number | null {
  const wa = windows(hourlyTotals(a));
  const wb = windows(hourlyTotals(b));
  const sa = wa.reduce((s, v) => s + v, 0) || 1;
  const sb = wb.reduce((s, v) => s + v, 0) || 1;
  return argmax(wa.map((v, h) => (v / sa) * (wb[h] / sb))) ?? argmax(wa.map((v, h) => v / sa + wb[h] / sb));
}
