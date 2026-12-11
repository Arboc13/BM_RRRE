import { describe, it, expect } from 'vitest';
import { formatSlotRo, nextOccurrenceOfHour, ROMANIAN_WEEKDAYS } from './format';

describe('ROMANIAN_WEEKDAYS', () => {
  it('starts on Sunday like Date#getDay and uses diacritics', () => {
    expect(ROMANIAN_WEEKDAYS).toEqual([
      'duminică',
      'luni',
      'marți',
      'miercuri',
      'joi',
      'vineri',
      'sâmbătă',
    ]);
  });
});

describe('formatSlotRo', () => {
  it('formats weekday and zero-padded time', () => {
    // 2026-12-17 is a Thursday
    expect(formatSlotRo(new Date(2026, 11, 17, 19, 0))).toBe('joi 19:00');
    expect(formatSlotRo(new Date(2026, 11, 19, 9, 5))).toBe('sâmbătă 09:05');
    expect(formatSlotRo(new Date(2026, 11, 15, 0, 0))).toBe('marți 00:00');
  });
});

describe('nextOccurrenceOfHour', () => {
  it('returns today when the hour is still ahead', () => {
    const now = new Date(2026, 11, 14, 10, 30); // Monday
    expect(nextOccurrenceOfHour(19, now)).toEqual(new Date(2026, 11, 14, 19, 0));
  });

  it('returns tomorrow when the hour has passed or is exactly now', () => {
    expect(nextOccurrenceOfHour(19, new Date(2026, 11, 14, 20, 0))).toEqual(
      new Date(2026, 11, 15, 19, 0),
    );
    expect(nextOccurrenceOfHour(19, new Date(2026, 11, 14, 19, 0))).toEqual(
      new Date(2026, 11, 15, 19, 0),
    );
  });

  it('rolls over month and year boundaries', () => {
    expect(nextOccurrenceOfHour(8, new Date(2026, 11, 31, 23, 0))).toEqual(
      new Date(2027, 0, 1, 8, 0),
    );
  });

  it('normalizes out-of-range and fractional hours', () => {
    expect(nextOccurrenceOfHour(24, new Date(2026, 11, 14, 10, 0))).toEqual(
      new Date(2026, 11, 15, 0, 0),
    );
    expect(nextOccurrenceOfHour(21.7, new Date(2026, 11, 14, 10, 0))).toEqual(
      new Date(2026, 11, 14, 21, 0),
    );
  });

  it('does not mutate the input date', () => {
    const now = new Date(2026, 11, 14, 10, 0);
    nextOccurrenceOfHour(19, now);
    expect(now).toEqual(new Date(2026, 11, 14, 10, 0));
  });
});
