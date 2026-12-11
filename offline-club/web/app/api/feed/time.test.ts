import { describe, expect, it } from 'vitest';
import { addDays, ageOn, bucharestClock, feedDay, hashSeed } from './time';

describe('feedDay', () => {
  it('uses the Bucharest calendar day', () => {
    // 22:30 UTC on 11 Dec = 00:30 on 12 Dec in Bucharest (UTC+2 in winter).
    expect(feedDay(new Date('2026-12-11T22:30:00Z'))).toBe('2026-12-12');
    expect(feedDay(new Date('2026-12-11T21:30:00Z'))).toBe('2026-12-11');
    // Summer: UTC+3.
    expect(feedDay(new Date('2026-07-01T21:30:00Z'))).toBe('2026-07-02');
  });
});

describe('addDays / ageOn', () => {
  it('does calendar arithmetic', () => {
    expect(addDays('2026-12-12', -6)).toBe('2026-12-06');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('counts whole years', () => {
    expect(ageOn('2000-12-12', '2026-12-12')).toBe(26);
    expect(ageOn('2000-12-13', '2026-12-12')).toBe(25);
    expect(ageOn('2000-01-01T00:00:00', '2026-12-12')).toBe(26);
  });
});

describe('bucharestClock', () => {
  it('shows the Bucharest wall clock in local fields and maps back to the real instant', () => {
    const now = new Date('2026-12-12T10:15:00Z');
    const { local, toInstant } = bucharestClock(now);
    expect([local.getHours(), local.getMinutes()]).toEqual([12, 15]);
    const sevenPmLocal = new Date(local.getFullYear(), local.getMonth(), local.getDate(), 19, 0, 0, 0);
    expect(toInstant(sevenPmLocal).toISOString()).toBe('2026-12-12T17:00:00.000Z');
  });
});

describe('hashSeed', () => {
  it('is deterministic and varies with input', () => {
    expect(hashSeed('ana:2026-12-12')).toBe(hashSeed('ana:2026-12-12'));
    expect(hashSeed('ana:2026-12-12')).not.toBe(hashSeed('ana:2026-12-13'));
    expect(hashSeed('x')).toBeGreaterThanOrEqual(0);
  });
});
