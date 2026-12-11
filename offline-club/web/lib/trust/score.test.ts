import { describe, it, expect } from 'vitest';
import { computeTrustScore, trustScoreBreakdown, type TrustInput } from './score';

const base: TrustInput = {
  faceVerified: false,
  verifiedActivitiesCount: 0,
  positiveImpressionsCount: 0,
  accountAgeDays: 0,
  idVerified: false,
  noShowCount: 0,
  confirmedReportsCount: 0,
};

const score = (over: Partial<TrustInput>) => computeTrustScore({ ...base, ...over }).score;

describe('computeTrustScore', () => {
  it('starts at 0 / Nou for an empty profile', () => {
    expect(computeTrustScore(base)).toEqual({ score: 0, level: 'new', suspended: false });
  });

  it('face-verified only gives 30 and level Verificat', () => {
    expect(computeTrustScore({ ...base, faceVerified: true })).toEqual({
      score: 30,
      level: 'verified',
      suspended: false,
    });
  });

  it('adds +5 per verified activity, capped at +30', () => {
    expect(score({ verifiedActivitiesCount: 1 })).toBe(5);
    expect(score({ verifiedActivitiesCount: 5 })).toBe(25);
    expect(score({ verifiedActivitiesCount: 6 })).toBe(30);
    expect(score({ verifiedActivitiesCount: 50 })).toBe(30);
  });

  it('adds +3 per positive impression, capped at +20', () => {
    expect(score({ positiveImpressionsCount: 1 })).toBe(3);
    expect(score({ positiveImpressionsCount: 6 })).toBe(18);
    expect(score({ positiveImpressionsCount: 7 })).toBe(20);
    expect(score({ positiveImpressionsCount: 100 })).toBe(20);
  });

  it('adds +10 only for accounts strictly older than 30 days', () => {
    expect(score({ accountAgeDays: 30 })).toBe(0);
    expect(score({ accountAgeDays: 31 })).toBe(10);
  });

  it('adds +10 for ID verification (future)', () => {
    expect(score({ idVerified: true })).toBe(10);
  });

  it('subtracts 15 per no-show', () => {
    expect(score({ faceVerified: true, verifiedActivitiesCount: 6, noShowCount: 1 })).toBe(45);
    expect(score({ faceVerified: true, verifiedActivitiesCount: 6, noShowCount: 2 })).toBe(30);
  });

  it('subtracts 25 per confirmed report', () => {
    expect(score({ faceVerified: true, verifiedActivitiesCount: 6, confirmedReportsCount: 1 })).toBe(35);
  });

  it('clamps at 0', () => {
    expect(score({ faceVerified: true, noShowCount: 5 })).toBe(0);
    expect(score({ confirmedReportsCount: 1 })).toBe(0);
  });

  it('clamps at 100', () => {
    const max = computeTrustScore({
      faceVerified: true,
      verifiedActivitiesCount: 10,
      positiveImpressionsCount: 10,
      accountAgeDays: 365,
      idVerified: true,
      noShowCount: 0,
      confirmedReportsCount: 0,
    });
    expect(max.score).toBe(100);
    expect(max.level).toBe('core');
  });

  it('suspends at 2 confirmed reports, not at 1', () => {
    expect(computeTrustScore({ ...base, confirmedReportsCount: 1 }).suspended).toBe(false);
    expect(computeTrustScore({ ...base, confirmedReportsCount: 2 }).suspended).toBe(true);
    expect(computeTrustScore({ ...base, confirmedReportsCount: 3 }).suspended).toBe(true);
  });

  it('treats negative or non-integer counts defensively', () => {
    expect(score({ verifiedActivitiesCount: -3, positiveImpressionsCount: 2.9 })).toBe(6);
    expect(score({ faceVerified: true, noShowCount: -1 })).toBe(30);
  });

  it('ignores optional fields when omitted', () => {
    expect(computeTrustScore({ faceVerified: true }).score).toBe(30);
  });
});

describe('trustScoreBreakdown', () => {
  it('lists each non-zero contribution with a Romanian label', () => {
    const b = trustScoreBreakdown({
      ...base,
      faceVerified: true,
      verifiedActivitiesCount: 2,
      positiveImpressionsCount: 10,
      accountAgeDays: 40,
      noShowCount: 1,
    });
    expect(b.items.map((i) => [i.key, i.points])).toEqual([
      ['faceVerified', 30],
      ['verifiedActivities', 10],
      ['positiveImpressions', 20],
      ['accountAge', 10],
      ['noShows', -15],
    ]);
    expect(b.items.every((i) => i.label.length > 0)).toBe(true);
    expect(b.rawTotal).toBe(55);
    expect(b.score).toBe(55);
  });

  it('exposes the unclamped raw total', () => {
    const b = trustScoreBreakdown({ ...base, confirmedReportsCount: 2 });
    expect(b.rawTotal).toBe(-50);
    expect(b.score).toBe(0);
  });
});
