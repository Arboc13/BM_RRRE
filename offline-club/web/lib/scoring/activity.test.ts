import { describe, expect, it } from 'vitest';
import {
  activityHiddenReason,
  buildDailyFeed,
  minimumComponent,
  scoreActivity,
  styleComponent,
  type ActivityCandidate,
  type ActivityViewer,
} from './activity';

/** December 2026: Mon 14, Tue 15, Wed 16, Thu 17, Fri 18. */
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Andrei from the spec: games Mon–Thu 18:00–20:00, likes board games and series, "la mijloc". */
const ANDREI: ActivityViewer = {
  gender: 'male',
  hobbies: ['board_games', 'series', 'basketball'],
  habits: [
    { category: 'games', days: [0, 1, 2, 3], fromHour: 18, toHour: 20 },
    { category: 'short-video', days: [0, 1, 2, 3, 4, 5, 6], fromHour: 22, toHour: 24 },
  ],
  style: 'middle',
  sameGenderOnly: false,
};

const M = { gender: 'male' as const };
const F = { gender: 'female' as const };

function activity(p: Partial<ActivityCandidate> & Pick<ActivityCandidate, 'id'>): ActivityCandidate {
  return {
    category: 'games',
    hobby: null,
    format: 'group',
    startsAt: at(14, 18),
    durationMin: 90,
    distanceKm: 1,
    minParticipants: 3,
    maxParticipants: 6,
    participants: [],
    ...p,
  };
}

// The three activities from the spec example.
const BOARD = activity({ id: 'board', hobby: 'board_games', startsAt: at(17, 18, 30), distanceKm: 0.8, participants: [M, F] });
const CHESS = activity({ id: 'chess', hobby: 'chess', format: 'one-on-one', startsAt: at(15, 18), durationMin: 150, distanceKm: 0.5, minParticipants: 2, maxParticipants: 2 });
const FILM = activity({ id: 'film', category: 'streaming', hobby: 'film', startsAt: at(18, 20), durationMin: 150, distanceKm: 2, minParticipants: 4, maxParticipants: 10, participants: [F, M] });

const POOL: ActivityCandidate[] = [
  BOARD,
  CHESS,
  FILM,
  activity({ id: 'cards', hobby: 'cards', format: 'one-on-one', startsAt: at(14, 19), durationMin: 60, distanceKm: 0.3, minParticipants: 2, maxParticipants: 2, participants: [M] }),
  activity({ id: 'basketball', category: 'short-video', hobby: 'basketball', startsAt: at(16, 21, 30), distanceKm: 1.2, minParticipants: 4, participants: [M, M, M] }),
  activity({ id: 'ping-pong', hobby: 'ping_pong', startsAt: at(14, 18), durationMin: 120, distanceKm: 1.5, maxParticipants: 8, participants: [M] }),
  activity({ id: 'board-small', hobby: 'board_games', startsAt: at(16, 19), durationMin: 120, distanceKm: 0.8, maxParticipants: 4, participants: [F] }),
  activity({ id: 'series-talk', category: 'streaming', hobby: 'series', startsAt: at(14, 20, 30), distanceKm: 0.3, maxParticipants: 4, participants: [F] }),
  activity({ id: 'coffee', category: 'social', format: 'one-on-one', startsAt: at(16, 17), durationMin: 60, distanceKm: 0.3, minParticipants: 2, maxParticipants: 2, participants: [M] }),
  activity({ id: 'language', category: 'social', format: 'one-on-one', startsAt: at(15, 17, 30), durationMin: 60, distanceKm: 1, minParticipants: 2, maxParticipants: 2 }),
  activity({ id: 'women-photo', category: 'short-video', womenOnly: true, participants: [F, F] }),
  activity({ id: 'full', maxParticipants: 4, participants: [M, M, M, M] }),
  activity({ id: 'far', distanceKm: 12 }),
];

describe('scoreActivity', () => {
  it('reproduces the spec example for Andrei: 0,98 / 0,71 / 0,39', () => {
    const board = scoreActivity(BOARD, ANDREI);
    expect(board.components).toEqual({ O: 1, H: 1, D: expect.closeTo(0.84, 6), S: 1, M: 1 });
    expect(round2(board.score)).toBe(0.98);

    const chess = scoreActivity(CHESS, ANDREI);
    expect(chess.components).toEqual({ O: 0.8, H: 0.5, D: expect.closeTo(0.9, 6), S: 1, M: 0 });
    expect(round2(chess.score)).toBe(0.71);

    const film = scoreActivity(FILM, ANDREI);
    expect(film.components).toEqual({ O: 0, H: 0.5, D: expect.closeTo(0.6, 6), S: 1, M: 0.5 });
    expect(round2(film.score)).toBe(0.39);
  });

  it('gives H = 0 for an unrelated hobby', () => {
    expect(scoreActivity(FILM, { ...ANDREI, hobbies: ['board_games'] }).components.H).toBe(0);
  });

  it('gives O = 0 for a habit of another category or another day', () => {
    expect(scoreActivity(activity({ id: 'x', category: 'music' }), ANDREI).components.O).toBe(0);
    expect(scoreActivity(activity({ id: 'y', startsAt: at(18, 18) }), ANDREI).components.O).toBe(0);
  });
});

describe('components', () => {
  it('M is 1 when exactly one person is missing', () => {
    expect(minimumComponent(2, 3)).toBe(1);
    expect(minimumComponent(0, 2)).toBe(0);
    expect(minimumComponent(2, 4)).toBe(0.5);
    expect(minimumComponent(5, 4)).toBe(0.5);
  });
  it('S follows the social style', () => {
    expect(styleComponent('one-on-one', 'introvert')).toBe(1);
    expect(styleComponent('group', 'introvert')).toBe(0.5);
    expect(styleComponent('group', 'extrovert')).toBe(1);
    expect(styleComponent('one-on-one', 'extrovert')).toBe(0.5);
    expect(styleComponent('group', 'middle')).toBe(1);
  });
});

describe('activityHiddenReason', () => {
  it('hides women-only, full, far and started activities', () => {
    expect(activityHiddenReason(POOL.find((a) => a.id === 'women-photo')!, ANDREI)).toBe('women_only');
    expect(activityHiddenReason(POOL.find((a) => a.id === 'full')!, ANDREI)).toBe('full');
    expect(activityHiddenReason(POOL.find((a) => a.id === 'far')!, ANDREI)).toBe('too_far');
    expect(activityHiddenReason(BOARD, ANDREI, at(17, 19))).toBe('started');
    expect(activityHiddenReason(POOL.find((a) => a.id === 'women-photo')!, { ...ANDREI, gender: 'female' })).toBeNull();
  });
  it('respects the same-gender filter and the introvert group cap', () => {
    expect(activityHiddenReason(BOARD, { ...ANDREI, sameGenderOnly: true })).toBe('same_gender');
    expect(activityHiddenReason(BOARD, { ...ANDREI, style: 'introvert' })).toBe('group_too_big');
  });
});

describe('buildDailyFeed', () => {
  const formats = (style: ActivityViewer['style']) => {
    const { cards } = buildDailyFeed(POOL, { ...ANDREI, style });
    return { total: cards.length, one: cards.filter((c) => c.activity.format === 'one-on-one').length };
  };

  it('shows 5 a day in the style split: 3/2, 2/3, 1/4', () => {
    expect(formats('introvert')).toEqual({ total: 5, one: 3 });
    expect(formats('middle')).toEqual({ total: 5, one: 2 });
    expect(formats('extrovert')).toEqual({ total: 5, one: 1 });
  });

  it('puts board games first for Andrei, sorted by score', () => {
    const { cards, hidden } = buildDailyFeed(POOL, ANDREI);
    expect(cards[0].activity.id).toBe('board');
    for (let i = 1; i < cards.length; i++) expect(cards[i - 1].score).toBeGreaterThanOrEqual(cards[i].score);
    expect(hidden.map((h) => h.activity.id).sort()).toEqual(['far', 'full', 'women-photo']);
  });

  it('fills from the other format when one runs short', () => {
    const { cards } = buildDailyFeed(POOL, { ...ANDREI, sameGenderOnly: true });
    expect(cards).toHaveLength(5);
    expect(cards.every((c) => c.activity.participants.every((p) => p.gender === 'male'))).toBe(true);
  });

  it('returns fewer cards when there are not enough activities', () => {
    expect(buildDailyFeed([BOARD, CHESS], ANDREI).cards).toHaveLength(2);
    expect(buildDailyFeed([], ANDREI).cards).toEqual([]);
  });
});
