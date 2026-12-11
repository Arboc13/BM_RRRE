import { describe, it, expect } from 'vitest';
import { hourlyTotals, temptationWindow, sharedTemptationWindow } from './temptation';

const hours = (list: number[], m = 30) => Array.from({ length: 24 }, (_, h) => (list.includes(h) ? m : 0));

describe('temptationWindow', () => {
  it('sums all apps per hour', () => {
    expect(hourlyTotals({ a: hours([5], 10), b: hours([5], 5) })[5]).toBe(15);
  });
  it('returns the start of the peak 2-hour window', () => {
    expect(temptationWindow({ tiktok: hours([22, 23], 50), youtube: hours([8], 60) })).toBe(22);
  });
  it('wraps around midnight', () => {
    expect(temptationWindow({ tiktok: hours([23, 0], 40), x: hours([12], 50) })).toBe(23);
  });
  it('returns null without data', () => {
    expect(temptationWindow(null)).toBeNull();
    expect(temptationWindow({ tiktok: hours([]) })).toBeNull();
  });
});

describe('sharedTemptationWindow', () => {
  it('finds the window both users are on their phones', () => {
    const a = { tiktok: hours([21, 22, 23], 40), news: hours([7], 100) };
    const b = { tiktok: hours([22, 23], 30), youtube: hours([13], 100) };
    expect(sharedTemptationWindow(a, b)).toBe(22);
  });
  it('falls back to combined usage when windows do not overlap', () => {
    expect(sharedTemptationWindow({ a: hours([8], 50) }, { b: hours([20], 30) })).toBe(7);
  });
  it('falls back to the user who has data', () => {
    expect(sharedTemptationWindow(null, { a: hours([18, 19]) })).toBe(18);
    expect(sharedTemptationWindow(null, null)).toBeNull();
  });
});
