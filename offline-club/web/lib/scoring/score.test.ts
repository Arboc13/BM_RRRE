import { describe, it, expect } from 'vitest';
import { scoreCandidate, scoreGroup, rankCandidates } from './score';
import type { Candidate, Group, UserProfile } from './types';

const r2 = (x: number) => Math.round(x * 100) / 100;
const hours = (list: number[], m = 30) => Array.from({ length: 24 }, (_, h) => (list.includes(h) ? m : 0));

const ana: UserProfile = {
  id: 'ana', age: 24, gender: 'female', hobbies: ['alergare', 'sah', 'fotografie'],
  faceVerified: true, trustScore: 60, usage: { tiktok: hours([22, 23], 50) },
  dailyMinutesNow: 240, baselineDailyMinutes: 300,
};

const base = { age: 25, gender: 'male' as const, faceVerified: true };

const bogdan: Candidate = {
  ...base, id: 'bogdan', hobbies: ['alergare', 'sah'], trustScore: 50, distanceKm: 3,
  usage: { tiktok: hours([22, 23], 40) }, dailyMinutesNow: 270, baselineDailyMinutes: 360,
};
const diana: Candidate = {
  ...base, id: 'diana', gender: 'female', hobbies: ['fotografie'], trustScore: 100, distanceKm: 15,
  usage: { instagram: hours([12, 18], 20), tiktok: hours([20], 10) }, dailyMinutesNow: 90, baselineDailyMinutes: 100,
};
const cristi: Candidate = {
  ...base, id: 'cristi', hobbies: ['alergare', 'sah', 'fotografie', 'gaming'], trustScore: 30, distanceKm: 2,
  usage: { youtube: hours([7, 8, 9], 60) }, dailyMinutesNow: 420, baselineDailyMinutes: 420,
};

describe('scoreCandidate', () => {
  it('computes components from raw profiles (Ana example)', () => {
    const b = scoreCandidate(ana, bogdan);
    expect(r2(b.components.H)).toBe(0.67);
    expect(b.components.T).toBeGreaterThan(0.9);
    expect(r2(b.components.P)).toBe(0.83);
    expect(b.components.I).toBe(0.5);
    expect(r2(b.components.D)).toBe(0.85);

    const c = scoreCandidate(ana, cristi);
    expect(c.components.P).toBe(0); // 7h constant: no bonus, but no penalty either
    expect(c.components.T).toBeLessThan(0.05);
    expect(scoreCandidate(ana, diana).components.P).toBe(1);
  });

  it('ranks Bogdan > Diana > Cristi', () => {
    expect(rankCandidates(ana, [cristi, diana, bogdan]).map((s) => s.item.id)).toEqual(['bogdan', 'diana', 'cristi']);
  });
});

describe('scoreGroup', () => {
  it('uses group hobbies and member averages for T, P and I', () => {
    const g: Group = {
      id: 'g', hobbies: ['sah'], maxSize: 4, quiet: true, womenOnly: false, distanceKm: 4,
      members: [
        { gender: 'male', usage: { tiktok: hours([22, 23]) }, trustScore: 80, dailyMinutesNow: 60, baselineDailyMinutes: null },
        { gender: 'female', usage: { youtube: hours([8]) }, trustScore: 40, dailyMinutesNow: null, baselineDailyMinutes: null },
      ],
    };
    const s = scoreGroup(ana, g);
    expect(r2(s.components.H)).toBe(0.33);
    expect(s.components.T).toBeCloseTo(0.5, 1); // ~1 and 0
    expect(s.components.P).toBe(0.75); // 1 and 0.5
    expect(s.components.I).toBeCloseTo(0.6);
    expect(s.components.D).toBeCloseTo(0.8);
  });

  it('empty groups get neutral T and P', () => {
    const s = scoreGroup(ana, { id: 'e', hobbies: ['sah'], maxSize: 6, quiet: false, womenOnly: false, distanceKm: 0, members: [] });
    expect(s.components.T).toBe(0.5);
    expect(s.components.P).toBe(0.5);
    expect(s.components.I).toBe(0);
  });
});
