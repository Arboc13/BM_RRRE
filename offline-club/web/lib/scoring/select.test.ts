import { describe, it, expect } from 'vitest';
import { STYLE_SPLIT, mulberry32, pickWithExploration, selectDailySuggestions } from './select';
import type { Candidate, Group, Scored } from './types';

const comps = { H: 0, T: 0, P: 0, I: 0, D: 0 };
const people = (n: number): Scored<Candidate>[] =>
  Array.from({ length: n }, (_, i) => ({ item: { id: `p${i}` } as Candidate, components: comps, score: 1 - i / 100 }));
const groups = (n: number, over: Partial<Group> = {}): Scored<Group>[] =>
  Array.from({ length: n }, (_, i) => ({
    item: { id: `g${i}`, maxSize: 4, quiet: true, ...over } as Group, components: comps, score: 1 - i / 100,
  }));
const ids = (xs: Scored<{ id: string }>[]) => xs.map((x) => x.item.id);

describe('mulberry32', () => {
  it('is deterministic and in [0, 1)', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 100; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});

describe('pickWithExploration', () => {
  const ranked = Array.from({ length: 30 }, (_, i) => i);
  it('takes 80% from the top and 20% at random from the rest', () => {
    const out = pickWithExploration(ranked, 10, mulberry32(1));
    expect(out).toHaveLength(10);
    expect(out.slice(0, 8)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    for (const x of out.slice(8)) expect(x).toBeGreaterThanOrEqual(8);
    expect(new Set(out).size).toBe(10);
  });
  it('gives every k >= 3 at least one exploration slot', () => {
    for (const k of [3, 5, 7]) {
      const out = pickWithExploration(ranked, k, mulberry32(7));
      expect(out.slice(0, k - 1)).toEqual(ranked.slice(0, k - 1));
      expect(out[k - 1]).toBeGreaterThanOrEqual(k - 1);
    }
  });
  it('returns everything when there are not enough items', () => {
    expect(pickWithExploration([1, 2], 5, mulberry32(1))).toEqual([1, 2]);
  });
  it('different seeds can explore different items', () => {
    const picks = new Set<number>();
    for (let s = 0; s < 20; s++) picks.add(pickWithExploration(ranked, 5, mulberry32(s))[4]);
    expect(picks.size).toBeGreaterThan(1);
  });
});

describe('selectDailySuggestions', () => {
  it.each([
    ['introvert', 7, 3],
    ['middle', 5, 5],
    ['extrovert', 3, 7],
  ] as const)('%s gets %i people and %i groups', (style, p, g) => {
    expect(STYLE_SPLIT[style]).toEqual({ people: p, groups: g });
    const out = selectDailySuggestions(people(20), groups(20), style, mulberry32(3));
    expect(out.people).toHaveLength(p);
    expect(out.groups).toHaveLength(g);
  });

  it('introverts only get small, quiet groups', () => {
    const gs = [...groups(5, { maxSize: 8 }), ...groups(5, { quiet: false }), ...groups(2).map((g, i) => ({ ...g, item: { ...g.item, id: `ok${i}` } }))];
    const out = selectDailySuggestions(people(20), gs, 'introvert', mulberry32(3));
    expect(ids(out.groups).sort()).toEqual(['ok0', 'ok1']);
    expect(out.people).toHaveLength(8); // backfilled
  });

  it('backfills from the other kind up to 10', () => {
    const out = selectDailySuggestions(people(2), groups(20), 'introvert', mulberry32(3));
    expect(out.people).toHaveLength(2);
    expect(out.groups).toHaveLength(8);
  });

  it('returns fewer than 10 only when not enough candidates exist', () => {
    const out = selectDailySuggestions(people(3), groups(2), 'middle', mulberry32(3));
    expect(out.people).toHaveLength(3);
    expect(out.groups).toHaveLength(2);
    expect(selectDailySuggestions([], [], 'middle').people).toEqual([]);
  });

  it('sorts unsorted input and is deterministic with a seeded RNG', () => {
    const shuffled = people(20).reverse();
    const a = selectDailySuggestions(shuffled, groups(20), 'middle', mulberry32(9));
    const b = selectDailySuggestions(shuffled, groups(20), 'middle', mulberry32(9));
    expect(ids(a.people)).toEqual(ids(b.people));
    expect(ids(a.people).slice(0, 4)).toEqual(['p0', 'p1', 'p2', 'p3']);
  });
});
