import { describe, expect, it } from 'vitest';
import {
  distanceBetween,
  hobbyKey,
  isJoinable,
  isProfileComplete,
  mapGender,
  relationsFor,
  SAME_CITY_FALLBACK_KM,
  summarizeUsage,
  toCandidate,
  toGroup,
  toUserProfile,
  topImpressionTags,
  verifiedPartners,
  type GroupRow,
  type ProfileRow,
  type ScreenTimeRow,
} from './map';

const TIKTOK = 'com.zhiliaoapp.musically';

function profile(over: Partial<ProfileRow> = {}): ProfileRow {
  return {
    id: 'ana',
    display_name: 'Ana',
    birth_date: '2001-06-15',
    gender: 'F',
    city: 'Cluj-Napoca',
    lat: 46.77,
    lng: 23.59,
    social_style: 'middle',
    same_gender_only: false,
    age_range_years: 5,
    share_habits: true,
    face_verified_at: '2026-12-01T10:00:00Z',
    trust_score: 50,
    baseline_daily_minutes: 360,
    suspended: false,
    ...over,
  };
}

const st = (user_id: string, app_package: string, day: string, hour: number, minutes: number): ScreenTimeRow => ({
  user_id,
  app_package,
  day,
  hour,
  minutes,
});

describe('hobbyKey / mapGender', () => {
  it('maps DB slugs to template keys', () => {
    expect(hobbyKey('sah')).toBe('sah');
    expect(hobbyKey('board_games')).toBe('board games');
    expect(hobbyKey('limbi_straine')).toBe('limbi straine');
    expect(hobbyKey('Șah')).toBe('sah');
  });

  it('maps M/F to scoring genders', () => {
    expect(mapGender('M')).toBe('male');
    expect(mapGender('F')).toBe('female');
    expect(mapGender(null)).toBe('other');
  });
});

describe('isProfileComplete', () => {
  it('needs a row, birth date, gender, city and a hobby', () => {
    expect(isProfileComplete(profile({ city: null }), ['sah'])).toBe(false);
    expect(isProfileComplete(profile({ city: ' ' }), ['sah'])).toBe(false);
    expect(isProfileComplete(profile(), ['sah'])).toBe(true);
    expect(isProfileComplete(null, ['sah'])).toBe(false);
    expect(isProfileComplete(profile({ birth_date: null }), ['sah'])).toBe(false);
    expect(isProfileComplete(profile({ gender: null }), ['sah'])).toBe(false);
    expect(isProfileComplete(profile(), [])).toBe(false);
  });
});

describe('summarizeUsage', () => {
  const today = '2026-12-12';

  it('averages minutes per app per hour over the days with data', () => {
    const rows = [st('a', TIKTOK, '2026-12-10', 22, 60), st('a', TIKTOK, '2026-12-11', 22, 30), st('a', TIKTOK, '2026-12-11', 23, 40)];
    const s = summarizeUsage(rows, today).get('a')!;
    expect(s.usage[TIKTOK][22]).toBe(45);
    expect(s.usage[TIKTOK][23]).toBe(20);
    expect(s.usage[TIKTOK]).toHaveLength(24);
    expect(s.dailyMinutesNow).toBe(65);
  });

  it('ignores rows outside the 7 days before today plus today', () => {
    const rows = [st('a', TIKTOK, '2026-12-04', 10, 60), st('a', TIKTOK, '2026-12-05', 10, 30), st('a', TIKTOK, '2026-12-13', 10, 60)];
    const s = summarizeUsage(rows, today).get('a')!;
    expect(s.usage[TIKTOK][10]).toBe(30);
    expect(s.dailyMinutesNow).toBe(30);
  });

  it('keeps the top 10 apps but counts all of them in the daily total', () => {
    const rows = Array.from({ length: 12 }, (_, i) => st('a', `app${i}`, today, 9, i + 1));
    const s = summarizeUsage(rows, today).get('a')!;
    expect(Object.keys(s.usage)).toHaveLength(10);
    expect(s.usage.app0).toBeUndefined();
    expect(s.usage.app1).toBeUndefined();
    expect(s.dailyMinutesNow).toBe(78);
  });

  it('separates users and has nothing for users without data', () => {
    const m = summarizeUsage([st('a', TIKTOK, today, 1, 5), st('b', TIKTOK, today, 2, 7)], today);
    expect(m.get('a')!.usage[TIKTOK][1]).toBe(5);
    expect(m.get('b')!.usage[TIKTOK][2]).toBe(7);
    expect(m.get('c')).toBeUndefined();
  });
});

describe('toUserProfile', () => {
  it('maps a row to the scoring profile', () => {
    const usage = summarizeUsage([st('ana', TIKTOK, '2026-12-12', 22, 60)], '2026-12-12').get('ana');
    const p = toUserProfile(profile(), ['sah', 'alergare', 'sah'], usage, '2026-12-12');
    expect(p).toMatchObject({
      id: 'ana',
      age: 25,
      gender: 'female',
      location: { lat: 46.77, lng: 23.59 },
      hobbies: ['sah', 'alergare'],
      faceVerified: true,
      trustScore: 50,
      dailyMinutesNow: 60,
      baselineDailyMinutes: 360,
      sameGenderOnly: false,
      ageRange: 5,
      socialStyle: 'middle',
    });
    expect(p.usage?.[TIKTOK][22]).toBe(60);
  });

  it('gives new users null usage (neutral T and P)', () => {
    const p = toUserProfile(profile({ face_verified_at: null, baseline_daily_minutes: null }), ['sah'], undefined, '2026-12-12');
    expect(p.usage).toBeNull();
    expect(p.dailyMinutesNow).toBeNull();
    expect(p.baselineDailyMinutes).toBeNull();
    expect(p.faceVerified).toBe(false);
  });

  it('computes age on the given day', () => {
    expect(toUserProfile(profile({ birth_date: '2001-12-13' }), [], undefined, '2026-12-12').age).toBe(24);
    expect(toUserProfile(profile({ birth_date: '2001-12-12' }), [], undefined, '2026-12-12').age).toBe(25);
  });
});

describe('distanceBetween', () => {
  it('uses coordinates', () => {
    const d = distanceBetween(profile(), { lat: 46.77, lng: 23.63, city: null })!;
    expect(d).toBeGreaterThan(2.5);
    expect(d).toBeLessThan(3.5);
  });

  it('falls back to the same city, else unknown', () => {
    expect(distanceBetween(profile({ lat: null }), { lat: 1, lng: 1, city: 'cluj-napoca ' })).toBe(SAME_CITY_FALLBACK_KM);
    expect(distanceBetween(profile({ lat: null }), { lat: 1, lng: 1, city: 'Iași' })).toBeUndefined();
  });
});

describe('relationsFor', () => {
  const now = new Date('2026-12-12T12:00:00Z');
  const fr = (from_user: string, to_user: string, status: 'pending' | 'accepted' | 'declined', responded_at: string | null = null) => ({
    from_user,
    to_user,
    status,
    created_at: '2026-10-01T00:00:00Z',
    responded_at,
  });

  it('accepted in either direction = friend', () => {
    const r = relationsFor('ana', [fr('ana', 'b', 'accepted'), fr('c', 'ana', 'accepted')], [], now);
    expect(r.get('b')?.friend).toBe(true);
    expect(r.get('c')?.friend).toBe(true);
  });

  it('declined only counts within 30 days', () => {
    const r = relationsFor(
      'ana',
      [fr('ana', 'b', 'declined', '2026-12-01T00:00:00Z'), fr('c', 'ana', 'declined', '2026-11-01T00:00:00Z')],
      [],
      now,
    );
    expect(r.get('b')?.declinedWithin30Days).toBe(true);
    expect(r.get('c')?.declinedWithin30Days).toBeUndefined();
  });

  it('pending is not a relation; requests between others are ignored', () => {
    const r = relationsFor('ana', [fr('ana', 'b', 'pending'), fr('x', 'y', 'accepted')], [], now);
    expect(r.get('b')).toBeUndefined();
    expect(r.get('x')).toBeUndefined();
  });

  it('blocks count in both directions', () => {
    const r = relationsFor('ana', [], [{ blocker: 'ana', blocked: 'b' }, { blocker: 'c', blocked: 'ana' }, { blocker: 'x', blocked: 'y' }], now);
    expect(r.get('b')?.blocked).toBe(true);
    expect(r.get('c')?.blocked).toBe(true);
    expect(r.get('y')).toBeUndefined();
  });
});

describe('toCandidate / toGroup', () => {
  const viewer = profile();

  it('adds distance and relation', () => {
    const row = profile({ id: 'b', lng: 23.63 });
    const c = toCandidate(toUserProfile(row, ['sah'], undefined, '2026-12-12'), row, viewer, { friend: true });
    expect(c.distanceKm).toBeGreaterThan(2);
    expect(c.relation).toEqual({ friend: true });
    expect(toCandidate(toUserProfile(row, [], undefined, '2026-12-12'), row, viewer, undefined).relation).toEqual({});
  });

  const groupRow = (over: Partial<GroupRow> = {}): GroupRow => ({
    id: 'g1',
    name: 'Șah la cafenea',
    description: null,
    hobby_slug: 'sah',
    max_size: 4,
    women_only: false,
    quiet: true,
    city: 'Cluj-Napoca',
    lat: 46.77,
    lng: 23.6,
    member_ids: ['m1', 'm2', 'gone'],
    ...over,
  });

  it('maps a group with its known members', () => {
    const m1 = toUserProfile(profile({ id: 'm1', trust_score: 40 }), [], undefined, '2026-12-12');
    const m2 = toUserProfile(profile({ id: 'm2', gender: 'M', trust_score: 80 }), [], undefined, '2026-12-12');
    const g = toGroup(groupRow(), new Map([['m1', m1], ['m2', m2]]), viewer);
    expect(g).toMatchObject({ id: 'g1', hobbies: ['sah'], maxSize: 4, quiet: true, womenOnly: false });
    expect(g.members.map((m) => [m.gender, m.trustScore])).toEqual([['female', 40], ['male', 80]]);
    expect(g.distanceKm).toBeLessThan(2);
  });

  it('only suggests groups the viewer is not in and that are not full', () => {
    expect(isJoinable(groupRow(), 'ana')).toBe(true);
    expect(isJoinable(groupRow({ member_ids: ['ana'] }), 'ana')).toBe(false);
    expect(isJoinable(groupRow({ member_ids: ['a', 'b', 'c', 'd'] }), 'ana')).toBe(false);
  });
});

describe('topImpressionTags / verifiedPartners', () => {
  it('returns the most frequent tags, max 3', () => {
    const m = topImpressionTags([
      { to_user: 'b', tags: ['punctual', 'friendly'] },
      { to_user: 'b', tags: ['punctual', 'funny', 'good_energy'] },
      { to_user: 'b', tags: ['friendly'] },
      { to_user: 'c', tags: ['organized'] },
    ]);
    expect(m.get('b')).toEqual(['friendly', 'punctual', 'funny']);
    expect(m.get('c')).toEqual(['organized']);
  });

  it('finds people the viewer met in verified activities', () => {
    const s = verifiedPartners('ana', [
      { activity_id: 'a1', user_id: 'ana' },
      { activity_id: 'a1', user_id: 'b' },
      { activity_id: 'a2', user_id: 'c' },
      { activity_id: 'a2', user_id: 'd' },
    ]);
    expect([...s]).toEqual(['b']);
  });
});
