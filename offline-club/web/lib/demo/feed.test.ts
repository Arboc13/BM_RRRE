import { describe, expect, it } from 'vitest';
import { ANA, PEOPLE } from './data';
import { buildDemoFeed, sharedHabit } from './feed';

describe('demo feed', () => {
  it.each([
    ['introvert', 7, 3],
    ['middle', 5, 5],
    ['extrovert', 3, 7],
  ] as const)('%s gets %i people and %i groups', (style, people, groups) => {
    const feed = buildDemoFeed(style, 1);
    expect(feed.cards).toHaveLength(10);
    expect(feed.cards.filter((c) => c.kind === 'person')).toHaveLength(people);
    expect(feed.cards.filter((c) => c.kind === 'group')).toHaveLength(groups);
  });

  it('is deterministic for a seed and sorted by score', () => {
    const a = buildDemoFeed('middle', 7);
    expect(buildDemoFeed('middle', 7).cards.map((c) => c.id)).toEqual(a.cards.map((c) => c.id));
    const scores = a.cards.map((c) => c.score);
    expect(scores).toEqual([...scores].sort((x, y) => y - x));
  });

  it('filters the five ineligible people with a reason each', () => {
    const { filteredOut } = buildDemoFeed('middle', 1);
    expect(filteredOut.map((f) => f.name).sort()).toEqual(['Alex', 'Dan', 'George', 'Irina', 'Paul']);
  });

  it('keeps the spec ordering: Bogdan above Diana above Cristi', () => {
    const cards = buildDemoFeed('introvert', 1).cards;
    const score = (id: string) => cards.find((c) => c.id === id)?.score ?? -1;
    expect(score('bogdan')).toBeGreaterThan(score('diana'));
    expect(score('diana')).toBeGreaterThan(score('cristi'));
  });

  it('describes the shared TikTok habit and hides it without consent', () => {
    const bogdan = PEOPLE.find((p) => p.id === 'bogdan')!;
    expect(sharedHabit(ANA, bogdan)).toBe('Și el stă pe TikTok seara, 22–00');
    expect(sharedHabit(ANA, { ...bogdan, shareHabits: false })).toBeNull();
  });
});
