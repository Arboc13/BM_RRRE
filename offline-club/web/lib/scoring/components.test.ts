import { describe, it, expect } from 'vitest';
import {
  WEIGHTS,
  hobbySimilarity,
  timeSimilarity,
  progressScore,
  trustComponent,
  distanceComponent,
  combineScore,
  smoothHours,
  topApps,
  distanceKm,
} from './components';
import type { HourlyProfile } from './types';

const r2 = (x: number) => Math.round(x * 100) / 100;

/** Build a 24-value array with `minutes` in each listed hour. */
function hours(list: number[], minutes = 30): number[] {
  const out = new Array<number>(24).fill(0);
  for (const h of list) out[h] = minutes;
  return out;
}

describe('weights', () => {
  it('sum to 1 and match the spec', () => {
    expect(WEIGHTS).toEqual({ H: 0.3, T: 0.25, P: 0.15, I: 0.15, D: 0.15 });
    expect(Object.values(WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });
});

describe('H: plain Jaccard', () => {
  const ana = ['alergare', 'sah', 'fotografie'];
  it('reproduces the Ana example', () => {
    expect(r2(hobbySimilarity(ana, ['alergare', 'sah']))).toBe(0.67);
    expect(r2(hobbySimilarity(ana, ['fotografie']))).toBe(0.33);
    expect(r2(hobbySimilarity(ana, ['alergare', 'sah', 'fotografie', 'gaming']))).toBe(0.75);
  });
  it('is case-insensitive, ignores duplicates and handles empty sets', () => {
    expect(hobbySimilarity(['Sah', 'sah'], ['sah'])).toBe(1);
    expect(hobbySimilarity([], [])).toBe(0);
    expect(hobbySimilarity(['a'], ['b'])).toBe(0);
  });
});

describe('T: app x hour similarity', () => {
  it('smooths circularly with 0.25/0.5/0.25', () => {
    const s = smoothHours(hours([23], 40));
    expect(s[23]).toBe(20);
    expect(s[22]).toBe(10);
    expect(s[0]).toBe(10);
    expect(s[1]).toBe(0);
  });

  it('keeps only the top 10 apps by total minutes', () => {
    const p: HourlyProfile = {};
    for (let i = 0; i < 12; i++) p[`app${i}`] = hours([10], i + 1);
    const kept = Object.keys(topApps(p, 10));
    expect(kept).toHaveLength(10);
    expect(kept).not.toContain('app0');
    expect(kept).not.toContain('app1');
  });

  it('two TikTok users at 22-00 get T close to 1', () => {
    const a = { tiktok: hours([22, 23], 45) };
    const b = { tiktok: hours([22, 23], 30), youtube: hours([9], 5) };
    expect(timeSimilarity(a, b)).toBeGreaterThan(0.9);
  });

  it('tolerates a one-hour shift (22:30 vs 23:15)', () => {
    const t = timeSimilarity({ tiktok: hours([22]) }, { tiktok: hours([23]) });
    expect(t).toBeGreaterThan(0.5);
  });

  it('disjoint hours give T near 0', () => {
    const t = timeSimilarity({ tiktok: hours([22, 23]) }, { tiktok: hours([8, 9]) });
    expect(t).toBeLessThan(0.05);
  });

  it('different apps give 0', () => {
    expect(timeSimilarity({ tiktok: hours([22]) }, { youtube: hours([22]) })).toBe(0);
  });

  it('new users without data get the neutral 0.5', () => {
    expect(timeSimilarity(null, { tiktok: hours([22]) })).toBe(0.5);
    expect(timeSimilarity({}, { tiktok: hours([22]) })).toBe(0.5);
    expect(timeSimilarity({ tiktok: hours([]) }, { tiktok: hours([22]) })).toBe(0.5);
  });
});

describe('P: progress', () => {
  it('under 2 hours a day gets 1', () => {
    expect(progressScore(90, 400)).toBe(1);
    expect(progressScore(90, null)).toBe(1);
  });
  it('new users without baseline get 0.5', () => {
    expect(progressScore(300, null)).toBe(0.5);
    expect(progressScore(null, null)).toBe(0.5);
  });
  it('is the drop vs first week divided by 30%', () => {
    expect(r2(progressScore(270, 360))).toBe(0.83); // Bogdan: 6h -> 4.5h
    expect(progressScore(180, 360)).toBe(1); // capped
  });
  it('never goes below 0 (high screen time is not penalized)', () => {
    expect(progressScore(420, 420)).toBe(0); // Cristi: constant 7h
    expect(progressScore(600, 300)).toBe(0);
  });
});

describe('I and D', () => {
  it('I is trust / 100, clamped', () => {
    expect(trustComponent(50)).toBe(0.5);
    expect(trustComponent(130)).toBe(1);
    expect(trustComponent(-5)).toBe(0);
  });
  it('D is 1 - km/20, never below 0', () => {
    expect(r2(distanceComponent(3))).toBe(0.85);
    expect(r2(distanceComponent(15))).toBe(0.25);
    expect(distanceComponent(25)).toBe(0);
  });
  it('haversine distance is roughly right', () => {
    // Bucharest Piata Unirii -> Piata Victoriei, about 3 km
    const d = distanceKm({ lat: 44.4268, lng: 26.1025 }, { lat: 44.4521, lng: 26.0857 });
    expect(d).toBeGreaterThan(2.5);
    expect(d).toBeLessThan(3.5);
  });
});

describe('score oracle: "Exemplu: ce vede Ana"', () => {
  it('Bogdan 0.73, Diana 0.49, Cristi 0.43', () => {
    expect(r2(combineScore({ H: 0.67, T: 0.8, P: 0.83, I: 0.5, D: 0.85 }))).toBe(0.73);
    expect(r2(combineScore({ H: 0.33, T: 0.2, P: 1, I: 1, D: 0.25 }))).toBe(0.49);
    expect(r2(combineScore({ H: 0.75, T: 0.1, P: 0, I: 0.3, D: 0.9 }))).toBe(0.43);
  });
});

describe('usage outside hours 0-23', () => {
  const late = (): number[] => {
    const v = new Array<number>(30).fill(0);
    v[25] = 60;
    return v;
  };
  it('topApps ignores minutes past index 23', () => {
    expect(topApps({ tiktok: late(), insta: hours([20]) })).toEqual({ insta: hours([20]) });
  });
  it('timeSimilarity stays a number (neutral) when one side only has minutes past 23', () => {
    expect(timeSimilarity({ tiktok: late() }, { tiktok: hours([22]) })).toBe(0.5);
    expect(timeSimilarity({ tiktok: hours([22]) }, { tiktok: late() })).toBe(0.5);
  });
});

