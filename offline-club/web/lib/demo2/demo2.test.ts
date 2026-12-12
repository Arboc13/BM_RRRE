import { describe, expect, it } from 'vitest';
import { ACTIVITIES, ALL_PEOPLE, ANA_V2 } from './data';
import { buildActivityFeed, interestScore, sizeFit } from './feed';
import { FUR_COLORS, START_WALLET, award, buy, canBuy, itemById, lookFor, toggleEquip } from './hamster';

describe('activity feed', () => {
  it('shows up to 10 activities, sorted by score, deterministic per seed', () => {
    const a = buildActivityFeed('middle', 3);
    expect(a.cards.length).toBeLessThanOrEqual(10);
    expect(a.cards.length).toBeGreaterThan(5);
    const scores = a.cards.map((c) => c.score);
    expect(scores).toEqual([...scores].sort((x, y) => y - x));
    expect(buildActivityFeed('middle', 3).cards.map((c) => c.id)).toEqual(a.cards.map((c) => c.id));
  });

  it('puts the Spotify karaoke example near the top for Ana', () => {
    const ids = buildActivityFeed('middle', 1).cards.map((c) => c.id);
    expect(ids.indexOf('karaoke')).toBeGreaterThanOrEqual(0);
    expect(ids.indexOf('karaoke')).toBeLessThan(3);
  });

  it('hides full, blocked, unrelated and far activities with a reason', () => {
    const hidden = buildActivityFeed('middle', 1).hidden.map((h) => h.reason);
    expect(hidden).toEqual(expect.arrayContaining([
      'nu mai sunt locuri',
      'participă cineva pe care l-ai blocat',
      'nu se leagă de ce îți place sau de ce faci pe telefon',
      'la 70 km (peste 20 km)',
    ]));
  });

  it('gives introverts only small activities', () => {
    for (const c of buildActivityFeed('introvert', 1).cards) expect(c.capacity).toBeLessThanOrEqual(6);
  });

  it('scores interest from hobbies and from app minutes', () => {
    const byId = (id: string) => ACTIVITIES.find((a) => a.id === id)!;
    expect(interestScore(ANA_V2, byId('chess-cafe'))).toBe(0.8);
    expect(interestScore(ANA_V2, byId('karaoke'))).toBeGreaterThan(0.9);
    expect(interestScore(ANA_V2, byId('language'))).toBe(0);
    expect(sizeFit('introvert', 4)).toBe(1);
    expect(sizeFit('extrovert', 3)).toBeLessThan(sizeFit('extrovert', 8));
  });
});

describe('hamster wallet', () => {
  it('earns coins only from offline rewards and buys cosmetics', () => {
    const w = award(START_WALLET, 'verifiedActivity');
    expect(w.coins).toBe(START_WALLET.coins + 30);
    const hat = itemById('hat-beanie')!;
    const bought = buy(w, hat);
    expect(bought.coins).toBe(w.coins - hat.price);
    expect(bought.equipped.hat).toBe('hat-beanie');
    expect(canBuy(bought, hat)).toBe(false);
  });

  it('cannot buy without enough coins or buy earned items', () => {
    const poor = { ...START_WALLET, coins: 10 };
    expect(buy(poor, itemById('hat-sun')!)).toBe(poor);
    expect(canBuy(START_WALLET, itemById('badge-runner')!)).toBe(false);
  });

  it('unlocks the runner medal after 3 verified runs and toggles equipment', () => {
    const medal = itemById('badge-runner')!;
    expect(toggleEquip(START_WALLET, medal)).toBe(START_WALLET);
    const runner = { ...START_WALLET, verifiedRuns: 3 };
    expect(toggleEquip(runner, medal).equipped.badge).toBe('badge-runner');
    expect(toggleEquip(toggleEquip(runner, medal), medal).equipped.badge).toBeUndefined();
    expect(toggleEquip(START_WALLET, itemById('fur-golden')!).equipped.fur).toBe('fur-golden');
  });
});

describe('lookFor', () => {
  it('gives every demo person a defined fur', () => {
    const ids = [...ALL_PEOPLE.map((p) => p.id), 'ana', 'x', 'zzzzzzzzzzzz', 'a-very-long-user-id-1234567890'];
    for (const id of ids) {
      const fur = lookFor(id).fur;
      expect(fur, id).toBeDefined();
      expect(FUR_COLORS).toHaveProperty(fur!);
    }
  });
});

