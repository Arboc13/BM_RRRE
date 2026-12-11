import { describe, it, expect } from 'vitest';
import { deriveBadges } from './badges';

describe('deriveBadges', () => {
  it('returns nothing for a brand-new unverified user', () => {
    expect(deriveBadges({ faceVerified: false, verifiedActivitiesCount: 0 })).toEqual([]);
  });

  it('awards Verificat facial', () => {
    expect(deriveBadges({ faceVerified: true, verifiedActivitiesCount: 0 })).toEqual([
      { key: 'face_verified', label: 'Verificat facial' },
    ]);
  });

  it('awards activity milestones (highest one only)', () => {
    const labels = (n: number) => deriveBadges({ faceVerified: false, verifiedActivitiesCount: n }).map((b) => b.label);
    expect(labels(1)).toEqual(['Prima activitate']);
    expect(labels(4)).toEqual(['Prima activitate']);
    expect(labels(5)).toEqual(['5 activități verificate']);
    expect(labels(10)).toEqual(['10 activități verificate']);
    expect(labels(25)).toEqual(['10 activități verificate']);
  });

  it('adds top impression tags (max 3, by count, ties by list order)', () => {
    const badges = deriveBadges({
      faceVerified: true,
      verifiedActivitiesCount: 1,
      impressionTagCounts: { friendly: 4, punctual: 4, good_at_chess: 7, organized: 1, good_energy: 0 },
    });
    expect(badges.map((b) => b.key)).toEqual([
      'face_verified',
      'first_activity',
      'tag:good_at_chess',
      'tag:punctual',
      'tag:friendly',
    ]);
    expect(badges.find((b) => b.key === 'tag:good_at_chess')?.label).toBe('bun la șah');
  });

  it('ignores unknown tags and zero counts', () => {
    const badges = deriveBadges({
      faceVerified: false,
      verifiedActivitiesCount: 0,
      impressionTagCounts: { hacker: 9, punctual: 0 } as Record<string, number>,
    });
    expect(badges).toEqual([]);
  });

  it('never mentions screen time', () => {
    const badges = deriveBadges({
      faceVerified: true,
      verifiedActivitiesCount: 30,
      impressionTagCounts: { punctual: 3, friendly: 2, organized: 1 },
    });
    for (const b of badges) expect(b.label.toLowerCase()).not.toMatch(/screen|ecran|telefon|ore/);
  });
});
