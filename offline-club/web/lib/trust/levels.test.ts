import { describe, it, expect } from 'vitest';
import { trustLevel, TRUST_LEVEL_LABELS, TRUST_LEVELS } from './levels';

describe('trustLevel', () => {
  it.each([
    [0, 'new'],
    [14, 'new'],
    [15, 'verified'],
    [34, 'verified'],
    [35, 'trusted'],
    [49, 'trusted'],
    [50, 'core'],
    [100, 'core'],
  ] as const)('score %i -> %s', (s, level) => {
    expect(trustLevel(s)).toBe(level);
  });

  it('clamps out-of-range scores', () => {
    expect(trustLevel(-10)).toBe('new');
    expect(trustLevel(150)).toBe('core');
  });

  it('has Romanian labels for every level', () => {
    expect(TRUST_LEVEL_LABELS).toEqual({
      new: 'Nou',
      verified: 'Verificat',
      trusted: 'De încredere',
      core: 'Membru de bază',
    });
    expect(TRUST_LEVELS).toEqual(['new', 'verified', 'trusted', 'core']);
  });
});
