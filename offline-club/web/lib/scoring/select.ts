import type { Group, Scored, SocialStyle } from './types';

export type Rng = () => number;

export const DAILY_TOTAL = 10;
export const EXPLORATION_SHARE = 0.2;
export const INTROVERT_MAX_GROUP_SIZE = 4;

/** People (1:1) vs groups in the 10 daily suggestions, by social style. */
export const STYLE_SPLIT: Readonly<Record<SocialStyle, { people: number; groups: number }>> = Object.freeze({
  introvert: { people: 7, groups: 3 },
  middle: { people: 5, groups: 5 },
  extrovert: { people: 3, groups: 7 },
});

/** Small seeded PRNG (mulberry32) so selections are reproducible in tests and per day. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pick `k` items from a ranked list: ~80% are the top ones, ~20% are drawn
 * at random from the rest, so nobody stays invisible.
 */
export function pickWithExploration<T>(ranked: T[], k: number, rng: Rng = Math.random): T[] {
  k = Math.max(0, k);
  if (ranked.length <= k) return [...ranked];
  const explore = Math.round(k * EXPLORATION_SHARE);
  const top = ranked.slice(0, k - explore);
  const rest = ranked.slice(k - explore);
  // Partial Fisher-Yates over the remainder.
  for (let i = 0; i < explore; i++) {
    const j = i + Math.floor(rng() * (rest.length - i));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [...top, ...rest.slice(0, explore)];
}

const sorted = <T extends { score: number }>(xs: T[]): T[] => [...xs].sort((a, b) => b.score - a.score);

const suitsIntrovert = (g: Group): boolean => g.quiet && g.maxSize <= INTROVERT_MAX_GROUP_SIZE;

/** The ranked group list selection picks from: sorted, and only small quiet groups for introverts. */
export const groupPool = <G extends Group>(groups: Scored<G>[], style: SocialStyle): Scored<G>[] =>
  sorted(style === 'introvert' ? groups.filter((g) => suitsIntrovert(g.item)) : groups);

/**
 * Step 3: choose the daily suggestions. Splits people/groups by social style,
 * backfills from the other kind when one is short, and applies 80/20 exploration.
 */
export function selectDailySuggestions<P, G extends Group>(
  people: Scored<P>[],
  groups: Scored<G>[],
  style: SocialStyle,
  rng: Rng = Math.random,
  total = DAILY_TOTAL,
): { people: Scored<P>[]; groups: Scored<G>[] } {
  const ps = sorted(people);
  const gs = groupPool(groups, style);
  const split = STYLE_SPLIT[style];
  total = Math.max(0, total);
  // Scale the style quota to `total` (7/3 of 10 -> 4/1 of 5); the two always add up to `total`.
  const quota = Math.round((split.people * total) / (split.people + split.groups));
  let np = Math.min(quota, ps.length);
  let ng = Math.min(total - quota, gs.length);
  np += Math.min(total - np - ng, ps.length - np);
  ng += Math.min(total - np - ng, gs.length - ng);
  return { people: pickWithExploration(ps, np, rng), groups: pickWithExploration(gs, ng, rng) };
}
