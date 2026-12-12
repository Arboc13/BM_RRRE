import { describe, expect, it } from 'vitest';
import { ACTIVITIES, ANDREI, meetingCode } from './data';
import { buildFeed, formatDays, minimumScore, scoreActivity, trustBreakdown, usageGrid } from './feed';

const byId = (id: string) => {
  const a = ACTIVITIES.find((x) => x.id === id);
  if (!a) throw new Error(id);
  return a;
};
const round2 = (n: number) => Math.round(n * 100) / 100;

describe('demo3 scoring', () => {
  it('reproduces the spec example for Andrei (0,98 / 0,71 / 0,39)', () => {
    const board = scoreActivity(byId('board-games'), ANDREI, 'middle');
    expect(board.parts).toEqual({ O: 1, H: 1, D: expect.closeTo(0.84, 5), S: 1, M: 1 });
    expect(round2(board.score)).toBe(0.98);

    const chess = scoreActivity(byId('chess'), ANDREI, 'middle');
    expect(chess.parts).toEqual({ O: 0.8, H: 0.5, D: expect.closeTo(0.9, 5), S: 1, M: 0 });
    expect(round2(chess.score)).toBe(0.71);

    const film = scoreActivity(byId('film'), ANDREI, 'middle');
    expect(film.parts).toEqual({ O: 0, H: 0.5, D: expect.closeTo(0.6, 5), S: 1, M: 0.5 });
    expect(round2(film.score)).toBe(0.39);
  });

  it('gives M = 1 when exactly one person is missing', () => {
    expect(minimumScore(2, 3)).toBe(1);
    expect(minimumScore(0, 2)).toBe(0);
    expect(minimumScore(2, 4)).toBe(0.5);
    expect(minimumScore(4, 4)).toBe(0.5);
  });
});

describe('demo3 feed', () => {
  it('shows 5 activities split by social style', () => {
    const count = (style: 'introvert' | 'middle' | 'extrovert') => {
      const { cards } = buildFeed(ANDREI, { style, sameGenderOnly: false });
      return { total: cards.length, one: cards.filter((c) => c.activity.format === 'one-on-one').length };
    };
    expect(count('introvert')).toEqual({ total: 5, one: 3 });
    expect(count('middle')).toEqual({ total: 5, one: 2 });
    expect(count('extrovert')).toEqual({ total: 5, one: 1 });
  });

  it('puts board games first for Andrei and sorts by score', () => {
    const { cards } = buildFeed(ANDREI, { style: 'middle', sameGenderOnly: false });
    expect(cards[0].activity.id).toBe('board-games');
    for (let i = 1; i < cards.length; i++) expect(cards[i - 1].score).toBeGreaterThanOrEqual(cards[i].score);
  });

  it('hides women-only, full and far activities', () => {
    const { hidden } = buildFeed(ANDREI, { style: 'middle', sameGenderOnly: false });
    const reasons = Object.fromEntries(hidden.map((h) => [h.activity.id, h.reason]));
    expect(reasons['photo-women']).toBe('doar pentru femei');
    expect(reasons['ping-pong-full']).toBe('nu mai sunt locuri');
    expect(reasons.hike).toContain('peste 5 km');
  });

  it('keeps introverts in groups of at most 4', () => {
    const { cards } = buildFeed(ANDREI, { style: 'introvert', sameGenderOnly: false });
    for (const c of cards) if (c.activity.format === 'group') expect(c.activity.maxParticipants).toBeLessThanOrEqual(4);
  });

  it('respects the same-gender filter and still fills 5', () => {
    const { cards } = buildFeed(ANDREI, { style: 'middle', sameGenderOnly: true });
    expect(cards).toHaveLength(5);
    expect(cards.map((c) => c.activity.id)).not.toContain('board-games');
  });
});

describe('demo3 helpers', () => {
  it('computes trust without face verification', () => {
    expect(trustBreakdown(ANDREI).total).toBe(ANDREI.trustScore);
  });

  it('formats habit days', () => {
    expect(formatDays([0, 1, 2, 3])).toBe('luni–joi');
    expect(formatDays([0, 1, 2, 3, 4, 5, 6])).toBe('zilnic');
    expect(formatDays([5, 6])).toBe('sâmbătă și duminică');
  });

  it('builds a 7×24 usage grid that peaks in the habit windows', () => {
    const grid = usageGrid(ANDREI.habits);
    expect(grid).toHaveLength(7);
    expect(grid[0]).toHaveLength(24);
    expect(grid[0][18]).toBeGreaterThan(grid[0][15]);
  });

  it('makes stable 4-digit meeting codes', () => {
    expect(meetingCode('board-games', 'radu')).toMatch(/^\d{4}$/);
    expect(meetingCode('board-games', 'radu')).toBe(meetingCode('board-games', 'radu'));
  });
});
