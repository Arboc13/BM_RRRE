import type { Components, HourlyProfile, LatLng } from './types';

/** Score weights from the spec. Starting point, tune after the demo. */
export const WEIGHTS: Readonly<Components> = Object.freeze({ H: 0.3, T: 0.25, P: 0.15, I: 0.15, D: 0.15 });

export const MAX_DISTANCE_KM = 20;
export const NEUTRAL = 0.5;
export const LOW_USAGE_MINUTES = 120;
export const TARGET_DROP = 0.3;
export const TOP_APPS = 10;
/** Weights for (previous hour, same hour, next hour) when smoothing. */
export const SMOOTHING = [0.25, 0.5, 0.25] as const;

export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/** H: plain Jaccard similarity of two hobby sets (case-insensitive). */
export function hobbySimilarity(a: string[], b: string[]): number {
  const A = new Set(a.map((h) => h.trim().toLowerCase()));
  const B = new Set(b.map((h) => h.trim().toLowerCase()));
  let shared = 0;
  for (const h of A) if (B.has(h)) shared++;
  const union = A.size + B.size - shared;
  return union === 0 ? 0 : shared / union;
}

/** Smooth each hour with its neighbours, circular over 24h. */
export function smoothHours(values: number[]): number[] {
  const [prev, self, next] = SMOOTHING;
  return Array.from({ length: 24 }, (_, h) =>
    prev * (values[(h + 23) % 24] ?? 0) + self * (values[h] ?? 0) + next * (values[(h + 1) % 24] ?? 0),
  );
}

/** Minutes in hours 0-23 only, the same hours smoothHours reads. */
const total = (values: number[]): number => values.slice(0, 24).reduce((s, v) => s + (v ?? 0), 0);

/** Keep the `n` apps with the most total minutes. */
export function topApps(profile: HourlyProfile, n = TOP_APPS): HourlyProfile {
  const entries = Object.entries(profile)
    .map(([app, v]) => [app, v, total(v)] as const)
    .filter(([, , t]) => t > 0)
    .sort((x, y) => y[2] - x[2])
    .slice(0, n);
  return Object.fromEntries(entries.map(([app, v]) => [app, v]));
}

/**
 * T: cosine similarity of the smoothed app x hour matrices (union of apps).
 * Users without usage data get the neutral 0.5.
 */
export function timeSimilarity(a: HourlyProfile | null, b: HourlyProfile | null): number {
  if (!a || !b) return NEUTRAL;
  const A = topApps(a);
  const B = topApps(b);
  if (Object.keys(A).length === 0 || Object.keys(B).length === 0) return NEUTRAL;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const app of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const va = A[app] ? smoothHours(A[app]) : null;
    const vb = B[app] ? smoothHours(B[app]) : null;
    for (let h = 0; h < 24; h++) {
      const x = va ? va[h] : 0;
      const y = vb ? vb[h] : 0;
      dot += x * y;
      na += x * x;
      nb += y * y;
    }
  }
  return na * nb === 0 ? NEUTRAL : clamp01(dot / Math.sqrt(na * nb));
}

/**
 * P: screen-time progress vs the first week, divided by the 30% target.
 * Under 2h/day -> 1, no baseline (new user) -> 0.5, never below 0.
 */
export function progressScore(dailyMinutesNow: number | null, baselineDailyMinutes: number | null): number {
  if (dailyMinutesNow !== null && dailyMinutesNow < LOW_USAGE_MINUTES) return 1;
  if (dailyMinutesNow === null || baselineDailyMinutes === null || baselineDailyMinutes <= 0) return NEUTRAL;
  const drop = (baselineDailyMinutes - dailyMinutesNow) / baselineDailyMinutes;
  return clamp01(drop / TARGET_DROP);
}

/** I: trust score / 100. */
export const trustComponent = (trustScore: number): number => clamp01(trustScore / 100);

/** D: 1 - km / 20, never below 0. */
export const distanceComponent = (km: number): number => clamp01(1 - km / MAX_DISTANCE_KM);

/** Great-circle distance in km. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(s));
}

/** score = 0.30H + 0.25T + 0.15P + 0.15I + 0.15D */
export function combineScore(c: Components): number {
  return WEIGHTS.H * c.H + WEIGHTS.T * c.T + WEIGHTS.P * c.P + WEIGHTS.I * c.I + WEIGHTS.D * c.D;
}
