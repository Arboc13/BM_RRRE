import { describe, it, expect } from 'vitest';
import { filterCandidates, filterGroups, isEligibleCandidate, isEligibleGroup } from './filter';
import type { Candidate, Group, UserProfile } from './types';

const viewer: UserProfile = {
  id: 'ana', age: 25, gender: 'female', hobbies: ['alergare', 'sah', 'fotografie'],
  faceVerified: true, trustScore: 60, usage: null, dailyMinutesNow: 300, baselineDailyMinutes: 360,
};

const cand = (over: Partial<Candidate> = {}): Candidate => ({
  id: 'c', age: 26, gender: 'male', hobbies: ['sah'], faceVerified: true, trustScore: 50,
  usage: null, dailyMinutesNow: null, baselineDailyMinutes: null, distanceKm: 3, ...over,
});

const group = (over: Partial<Group> = {}): Group => ({
  id: 'g', hobbies: ['sah'], maxSize: 4, quiet: true, womenOnly: false, distanceKm: 2,
  members: [{ gender: 'male', usage: null, trustScore: 40, dailyMinutesNow: null, baselineDailyMinutes: null }],
  ...over,
});

describe('filterCandidates', () => {
  it('keeps a valid candidate', () => {
    expect(isEligibleCandidate(viewer, cand())).toBe(true);
  });

  it.each([
    ['not face-verified', { faceVerified: false }],
    ['farther than 20 km', { distanceKm: 20.5 }],
    ['under 18', { age: 17 }],
    ['older than the age range', { age: 31 }],
    ['younger than the age range', { age: 19 }],
    ['an existing friend', { relation: { friend: true } }],
    ['blocked', { relation: { blocked: true } }],
    ['declined in the last 30 days', { relation: { declinedWithin30Days: true } }],
    ['without shared hobbies', { hobbies: ['gaming'] }],
    ['the viewer itself', { id: 'ana' }],
  ] as const)('drops a candidate who is %s', (_label, over) => {
    expect(isEligibleCandidate(viewer, cand(over as Partial<Candidate>))).toBe(false);
  });

  it('respects a custom age range and exactly 20 km', () => {
    expect(isEligibleCandidate({ ...viewer, ageRange: 10 }, cand({ age: 34 }))).toBe(true);
    expect(isEligibleCandidate(viewer, cand({ distanceKm: 20 }))).toBe(true);
  });

  it('computes distance from locations when not precomputed', () => {
    const v = { ...viewer, location: { lat: 44.43, lng: 26.1 } };
    expect(isEligibleCandidate(v, cand({ distanceKm: undefined, location: { lat: 44.45, lng: 26.09 } }))).toBe(true);
    expect(isEligibleCandidate(v, cand({ distanceKm: undefined, location: { lat: 44.8, lng: 26.1 } }))).toBe(false);
    expect(isEligibleCandidate(v, cand({ distanceKm: undefined }))).toBe(false); // unknown distance
  });

  it('same-gender filter keeps only the same gender, both ways', () => {
    const v = { ...viewer, sameGenderOnly: true };
    expect(isEligibleCandidate(v, cand({ gender: 'male' }))).toBe(false);
    expect(isEligibleCandidate(v, cand({ gender: 'female' }))).toBe(true);
    expect(isEligibleCandidate(viewer, cand({ gender: 'male', sameGenderOnly: true }))).toBe(false);
  });

  it('filters a list', () => {
    const out = filterCandidates(viewer, [cand({ id: 'a' }), cand({ id: 'b', faceVerified: false })]);
    expect(out.map((c) => c.id)).toEqual(['a']);
  });
});

describe('filterGroups', () => {
  it('keeps a valid group and drops far or unrelated ones', () => {
    expect(isEligibleGroup(viewer, group())).toBe(true);
    expect(isEligibleGroup(viewer, group({ distanceKm: 25 }))).toBe(false);
    expect(isEligibleGroup(viewer, group({ hobbies: ['gaming'] }))).toBe(false);
  });

  it('women-only groups are shown only to women', () => {
    const g = group({ womenOnly: true });
    expect(isEligibleGroup(viewer, g)).toBe(true);
    expect(isEligibleGroup({ ...viewer, gender: 'male' }, g)).toBe(false);
  });

  it('same-gender viewers only see groups whose members share their gender', () => {
    const v = { ...viewer, sameGenderOnly: true };
    expect(isEligibleGroup(v, group())).toBe(false);
    const fem = group({ members: [{ gender: 'female', usage: null, trustScore: 40, dailyMinutesNow: null, baselineDailyMinutes: null }] });
    expect(isEligibleGroup(v, fem)).toBe(true);
    expect(filterGroups(v, [group({ id: 'm' }), { ...fem, id: 'f' }]).map((g) => g.id)).toEqual(['f']);
  });
});
