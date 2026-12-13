import { describe, expect, it } from 'vitest';
import {
  buildHabitProfile,
  detectPhoneHabits,
  formatDays,
  formatHabit,
  formatMinutes,
  habitCategoryOf,
  MAX_HABITS,
  phoneDays,
  weekdayOf,
  type QuestionnaireHabit,
  type ScreenTimeRow,
} from './index';

const TODAY = '2026-12-11'; // a Friday
const GAME = 'com.supercell.clashroyale';
const TIKTOK = 'com.zhiliaoapp.musically';
const INSTAGRAM = 'com.instagram.android';

/** The last 14 days ending TODAY, newest first. */
const DAYS_14 = Array.from({ length: 14 }, (_, i) => {
  const d = new Date(Date.UTC(2026, 11, 11 - i));
  return d.toISOString().slice(0, 10);
});

function rows(spec: { app: string; category?: string; weekdays: number[]; hours: number[]; minutes: number; days?: string[] }): ScreenTimeRow[] {
  const out: ScreenTimeRow[] = [];
  for (const day of spec.days ?? DAYS_14) {
    if (!spec.weekdays.includes(weekdayOf(day))) continue;
    for (const hour of spec.hours) out.push({ app_package: spec.app, app_category: spec.category ?? null, day, hour, minutes: spec.minutes });
  }
  return out;
}

const ALL_WEEK = [0, 1, 2, 3, 4, 5, 6];
const MON_THU = [0, 1, 2, 3];

/** Andrei from the spec: games Mon–Thu 18:00–20:00 (1 h 40 min), TikTok every night, a little Instagram at lunch. */
const ANDREI_ROWS: ScreenTimeRow[] = [
  ...rows({ app: GAME, category: 'game', weekdays: MON_THU, hours: [18, 19], minutes: 50 }),
  ...rows({ app: TIKTOK, category: 'social', weekdays: ALL_WEEK, hours: [22, 23], minutes: 28 }),
  ...rows({ app: INSTAGRAM, category: 'social', weekdays: ALL_WEEK, hours: [13], minutes: 20 }),
];

describe('categories', () => {
  it('uses our list before the Android category', () => {
    expect(habitCategoryOf(TIKTOK, 'social')).toBe('short-video');
    expect(habitCategoryOf('com.spotify.music', null)).toBe('music');
  });
  it('maps Android categories and drops the rest', () => {
    expect(habitCategoryOf(GAME, 'GAME')).toBe('games');
    expect(habitCategoryOf('com.some.player', 'video')).toBe('streaming');
    expect(habitCategoryOf('com.google.android.apps.maps', 'maps')).toBeNull();
    expect(habitCategoryOf('com.unknown.app', null)).toBeNull();
  });
});

describe('detectPhoneHabits', () => {
  it('finds Andrei’s habits from the spec', () => {
    const habits = detectPhoneHabits(ANDREI_ROWS, TODAY);
    expect(habits).toHaveLength(2);
    expect(habits[0]).toEqual({ category: 'games', days: MON_THU, fromHour: 18, toHour: 20, avgMinutes: 100, source: 'phone' });
    expect(formatHabit(habits[0])).toBe('Jocuri, luni–joi, 18:00–20:00');
    expect(formatHabit(habits[0], true)).toBe('Jocuri, luni–joi, 18:00–20:00, în medie 1 h 40 min');
    expect(formatHabit(habits[1])).toBe('Video scurt, zilnic, 22:00–00:00');
  });

  it('needs more than 45 minutes in the window', () => {
    expect(detectPhoneHabits(rows({ app: GAME, category: 'game', weekdays: ALL_WEEK, hours: [18, 19], minutes: 22.5 }), TODAY)).toEqual([]);
    expect(detectPhoneHabits(rows({ app: GAME, category: 'game', weekdays: ALL_WEEK, hours: [18, 19], minutes: 23 }), TODAY)).toHaveLength(1);
  });

  it('needs at least 3 days a week', () => {
    expect(detectPhoneHabits(rows({ app: GAME, category: 'game', weekdays: [5, 6], hours: [18, 19], minutes: 60 }), TODAY)).toEqual([]);
  });

  it('averages over 14 days when 2 weeks of data exist, so one heavy week alone is not a habit', () => {
    const baselineWeek1 = rows({ app: INSTAGRAM, weekdays: ALL_WEEK, hours: [12], minutes: 10, days: DAYS_14.slice(7) });
    const lastWeekOnly = rows({ app: GAME, category: 'game', weekdays: ALL_WEEK, hours: [18, 19], minutes: 40, days: DAYS_14.slice(0, 7) });
    expect(detectPhoneHabits([...baselineWeek1, ...lastWeekOnly], TODAY)).toEqual([]);
  });

  it('averages over the observed span for a new account with only 7 days of data', () => {
    const sevenDays = rows({ app: GAME, category: 'game', weekdays: ALL_WEEK, hours: [18, 19], minutes: 40, days: DAYS_14.slice(0, 7) });
    const habits = detectPhoneHabits(sevenDays, TODAY);
    expect(habits).toHaveLength(1);
    expect(habits[0]).toMatchObject({ category: 'games', fromHour: 18, toHour: 20, avgMinutes: 80 });
  });

  it('detects habits crossing midnight (23:00–01:00)', () => {
    const lateNight: ScreenTimeRow[] = [
      ...rows({ app: TIKTOK, weekdays: MON_THU, hours: [23], minutes: 30 }),
      ...rows({ app: TIKTOK, weekdays: [1, 2, 3, 4], hours: [0], minutes: 30 }),
    ];
    const habits = detectPhoneHabits(lateNight, TODAY);
    expect(habits).toHaveLength(1);
    expect(habits[0]).toMatchObject({ category: 'short-video', days: MON_THU, fromHour: 23, toHour: 25, avgMinutes: 60 });
    expect(formatHabit(habits[0])).toBe('Video scurt, luni–joi, 23:00–01:00');
  });

  it('ignores rows older than 14 days or in the future', () => {
    const old = rows({ app: GAME, category: 'game', weekdays: ALL_WEEK, hours: [18, 19], minutes: 60, days: ['2026-11-20', '2026-11-21', '2026-11-22', '2026-12-12'] });
    expect(detectPhoneHabits(old, TODAY)).toEqual([]);
  });

  it('keeps one habit for a long 4h or 6h+ block, not splitting it into multiple habits', () => {
    const fourHours = detectPhoneHabits(rows({ app: GAME, category: 'game', weekdays: ALL_WEEK, hours: [18, 19, 20, 21], minutes: 50 }), TODAY);
    expect(fourHours.filter((h) => h.category === 'games')).toHaveLength(1);
    const sixHours = detectPhoneHabits(rows({ app: GAME, category: 'game', weekdays: ALL_WEEK, hours: [14, 15, 16, 17, 18, 19], minutes: 50 }), TODAY);
    expect(sixHours.filter((h) => h.category === 'games')).toHaveLength(1);
  });

  it('returns at most 5 habits, the most frequent first', () => {
    const many = [
      ...rows({ app: GAME, category: 'game', weekdays: ALL_WEEK, hours: [8, 9], minutes: 24 }),
      ...rows({ app: GAME, category: 'game', weekdays: ALL_WEEK, hours: [14, 15], minutes: 28 }),
      ...rows({ app: TIKTOK, weekdays: ALL_WEEK, hours: [12, 13], minutes: 25 }),
      ...rows({ app: 'com.netflix.mediaclient', weekdays: ALL_WEEK, hours: [16, 17], minutes: 26 }),
      ...rows({ app: INSTAGRAM, weekdays: ALL_WEEK, hours: [6, 7], minutes: 27 }),
      ...rows({ app: 'com.spotify.music', weekdays: ALL_WEEK, hours: [20, 21], minutes: 40 }),
    ];
    const habits = detectPhoneHabits(many, TODAY);
    expect(MAX_HABITS).toBe(5);
    expect(habits.map((h) => `${h.category}@${h.fromHour}`)).toEqual([
      'music@20',
      'games@14',
      'social@6',
      'streaming@16',
      'short-video@12',
    ]);
  });
});

describe('buildHabitProfile', () => {
  const questionnaire: QuestionnaireHabit[] = [
    { category: 'streaming', days: [6, 5], fromHour: 20, toHour: 22, avgMinutes: 70 },
    { category: 'games', days: [0, 1], fromHour: 17, toHour: 19 },
  ];

  it('uses the questionnaire while there is too little phone data', () => {
    const twoDays = ANDREI_ROWS.filter((r) => r.day >= '2026-12-10');
    expect(phoneDays(twoDays, TODAY)).toBe(2);
    const profile = buildHabitProfile(twoDays, questionnaire, TODAY);
    expect(profile.map((h) => h.source)).toEqual(['questionnaire', 'questionnaire']);
    expect(profile[0].days).toEqual([5, 6]);
    expect(profile[1].avgMinutes).toBe(0);
  });

  it('puts phone habits first and fills missing categories from the questionnaire', () => {
    const profile = buildHabitProfile(ANDREI_ROWS, questionnaire, TODAY);
    expect(profile.map((h) => `${h.category}:${h.source}`)).toEqual(['games:phone', 'short-video:phone', 'streaming:questionnaire']);
  });

  it('stops at 5 habits in all', () => {
    const more: QuestionnaireHabit[] = [
      ...questionnaire,
      { category: 'music', days: [2], fromHour: 8, toHour: 10 },
      { category: 'social', days: [3], fromHour: 12, toHour: 14 },
    ];
    const profile = buildHabitProfile(ANDREI_ROWS, [...more, { category: 'social', days: [4], fromHour: 9, toHour: 11 }], TODAY);
    expect(profile.map((h) => `${h.category}:${h.source}`)).toEqual([
      'games:phone',
      'short-video:phone',
      'streaming:questionnaire',
      'music:questionnaire',
      'social:questionnaire',
    ]);
  });

  it('is empty with no data and no questionnaire', () => {
    expect(buildHabitProfile([], [], TODAY)).toEqual([]);
  });
});

describe('formatDays', () => {
  it('formats ranges, every day and lists', () => {
    expect(formatDays([3, 0, 1, 2])).toBe('luni–joi');
    expect(formatDays(ALL_WEEK)).toBe('zilnic');
    expect(formatDays([5, 6])).toBe('sâmbătă și duminică');
    expect(formatDays([0, 2, 4])).toBe('luni, miercuri și vineri');
    expect(formatDays([2])).toBe('miercuri');
  });
});

describe('formatMinutes', () => {
  it('rounds total minutes before splitting hours so 119.6 becomes 2 h, not 1 h 60 min', () => {
    expect(formatMinutes(119.6)).toBe('2 h');
    expect(formatMinutes(59.6)).toBe('1 h');
    expect(formatMinutes(100)).toBe('1 h 40 min');
    expect(formatMinutes(0)).toBe('0 min');
  });
});
