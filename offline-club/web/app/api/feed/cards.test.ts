import { describe, expect, it } from 'vitest';
import type { HourlyProfile } from '@/lib/scoring';
import {
  buildCards,
  daySeed,
  MOVED_EARLIER_NOTE,
  mergeUsage,
  picksFromRows,
  selectPicks,
  sharedHabit,
  toSuggestionRows,
  type FeedContext,
  type GroupEntry,
  type PersonEntry,
} from './cards';
import { toCandidate, toGroup, toUserProfile, type GroupRow, type ProfileRow } from './map';

const TIKTOK = 'com.zhiliaoapp.musically';
const DAY = '2026-12-12';
const NOW = new Date('2026-12-12T10:00:00Z'); // 12:00 in Bucharest

const hours = (from: number, to: number, minutes: number): number[] =>
  Array.from({ length: 24 }, (_, h) => (h >= from && h < to ? minutes : 0));

function row(id: string, over: Partial<ProfileRow> = {}): ProfileRow {
  return {
    id,
    display_name: id[0].toUpperCase() + id.slice(1),
    birth_date: '2001-01-01',
    gender: 'M',
    city: 'Cluj-Napoca',
    lat: 46.77,
    lng: 23.59,
    social_style: 'middle',
    same_gender_only: false,
    age_range_years: 5,
    share_habits: true,
    face_verified_at: '2026-12-01T00:00:00Z',
    trust_score: 50,
    baseline_daily_minutes: null,
    suspended: false,
    ...over,
  };
}

const ANA = row('ana', { gender: 'F' });
const ANA_USAGE: HourlyProfile = { [TIKTOK]: hours(22, 24, 50) };

function person(r: ProfileRow, hobbies: string[], usage: HourlyProfile | null, blocked = false): PersonEntry {
  const p = toUserProfile(r, hobbies, usage ? { usage, dailyMinutesNow: 200 } : undefined, DAY);
  return { row: r, candidate: toCandidate(p, r, ANA, blocked ? { blocked: true } : undefined) };
}

function ctx(over: Partial<FeedContext> = {}): FeedContext {
  const viewer = toUserProfile(ANA, ['alergare', 'sah', 'fotografie'], { usage: ANA_USAGE, dailyMinutesNow: 120 }, DAY);
  const people = [
    person(row('bogdan', { lng: 23.63 }), ['alergare', 'sah'], { [TIKTOK]: hours(22, 24, 40) }),
    person(row('diana', { gender: 'F', share_habits: false, lng: 23.75, trust_score: 100 }), ['fotografie'], { [TIKTOK]: hours(22, 24, 10) }),
    person(row('cristi', { lng: 23.61 }), ['alergare', 'sah', 'fotografie', 'gaming'], null),
    person(row('blocat', {}), ['sah'], null, true),
  ];
  const groupRow: GroupRow = {
    id: 'g-sah',
    name: 'Șah la cafenea',
    description: null,
    hobby_slug: 'sah',
    max_size: 4,
    women_only: true,
    quiet: true,
    city: 'Cluj-Napoca',
    lat: 46.77,
    lng: 23.6,
    member_ids: ['diana'],
  };
  const members = new Map(people.map((p) => [p.row.id, p.candidate]));
  const group: GroupEntry = {
    row: groupRow,
    group: toGroup(groupRow, members, ANA),
    usage: mergeUsage([members.get('diana')!.usage]),
  };
  return {
    now: NOW,
    day: DAY,
    viewerRow: ANA,
    viewer,
    people: new Map(people.map((p) => [p.row.id, p])),
    groups: new Map([[group.row.id, group]]),
    hobbyNames: new Map([
      ['alergare', 'alergare'],
      ['sah', 'șah'],
      ['fotografie', 'fotografie'],
    ]),
    impressions: new Map([['bogdan', ['punctual', 'not_a_tag']]]),
    metWith: new Set(['cristi']),
    ...over,
  };
}

describe('sharedHabit', () => {
  const tiktok = { [TIKTOK]: hours(22, 24, 30) };

  it('describes the shared app and window without numbers of minutes', () => {
    expect(sharedHabit({ usage: tiktok, shareHabits: true }, { usage: tiktok, shareHabits: true, gender: 'male' })).toBe(
      'Și el stă pe TikTok seara, 22–00',
    );
    expect(sharedHabit({ usage: tiktok, shareHabits: true }, { usage: tiktok, shareHabits: true, gender: 'female' })).toMatch(/^Și ea/);
  });

  it('needs both users to opt in and a shared app', () => {
    expect(sharedHabit({ usage: tiktok, shareHabits: false }, { usage: tiktok, shareHabits: true, gender: 'male' })).toBeNull();
    expect(sharedHabit({ usage: tiktok, shareHabits: true }, { usage: tiktok, shareHabits: false, gender: 'male' })).toBeNull();
    expect(
      sharedHabit({ usage: tiktok, shareHabits: true }, { usage: { other: hours(22, 24, 30) }, shareHabits: true, gender: 'male' }),
    ).toBeNull();
  });
});

describe('selectPicks / buildCards', () => {
  it('ranks eligible people and groups and never includes blocked users or women-only groups for men', () => {
    const c = ctx();
    const picks = selectPicks(c);
    expect(picks.map((p) => p.id).sort()).toEqual(['bogdan', 'cristi', 'diana', 'g-sah']);
    expect(picks[0].id).toBe('bogdan');
    const scores = picks.map((p) => p.score);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);

    const male = ctx({ viewer: { ...c.viewer, gender: 'male' } });
    expect(selectPicks(male).some((p) => p.kind === 'group')).toBe(false);
  });

  it('is reproducible for the same user and day', () => {
    expect(selectPicks(ctx())).toEqual(selectPicks(ctx()));
    expect(daySeed('ana', DAY)).not.toBe(daySeed('ana', '2026-12-13'));
  });

  it('builds safe cards', () => {
    const cards = buildCards(ctx(), selectPicks(ctx()));
    expect(cards.map((c) => c.rank)).toEqual([1, 2, 3, 4]);

    const bogdan = cards.find((c) => c.targetUserId === 'bogdan')!;
    expect(bogdan).toMatchObject({
      kind: 'person',
      name: 'Bogdan',
      subtitle: '25 ani · Cluj-Napoca',
      trustLevel: 'Membru de bază',
      distanceKm: 3,
      sharedHobbies: ['alergare', 'șah'],
      topImpressionTags: ['punctual'],
      habit: 'Și el stă pe TikTok seara, 22–00',
    });
    expect(bogdan.proposal.publicPlaceOnly).toBe(true);
    // Shared window 22:00 with someone new: moved to 21:00 instead of the late-night group/online variant.
    expect(bogdan.proposal.lateNightRestricted).toBe(false);
    expect(bogdan.proposal.suggestedKind).toBe('person');
    expect(bogdan.proposal.format).toBe('in-person');
    expect(bogdan.proposal.startsAt).toBe('2026-12-12T19:00:00.000Z');
    expect(bogdan.proposal.templateKey).toBeTruthy();
    expect(bogdan.proposal.pitchRo).toContain('21:00');
    expect(bogdan.proposal.note).toBe(MOVED_EARLIER_NOTE);

    // Diana did not opt in to share habits.
    expect(cards.find((c) => c.targetUserId === 'diana')!.habit).toBeNull();

    // Cristi already met Ana in a verified activity: not a first meeting.
    expect(cards.find((c) => c.targetUserId === 'cristi')!.proposal.publicPlaceOnly).toBe(false);

    // Cristi (not a first meeting) keeps his window without a note.
    expect(cards.find((c) => c.targetUserId === 'cristi')!.proposal.note).toBeNull();

    const group = cards.find((c) => c.kind === 'group')!;
    expect(group.proposal.note).toBeNull();
    expect(group).toMatchObject({ groupId: 'g-sah', name: 'Șah la cafenea', subtitle: '1/4 membri · doar femei · liniștit', habit: null });
    expect(group.trustLevel).toBe('Membru de bază');
  });

  it('never leaks screen time, coordinates or the trust number', () => {
    const json = JSON.stringify(buildCards(ctx(), selectPicks(ctx())));
    for (const key of ['usage', 'dailyMinutes', 'baseline', '"lat"', '"lng"', 'trustScore', 'trust_score', TIKTOK]) {
      expect(json).not.toContain(key);
    }
    // The exact score components would give away trust (I), distance (D) and screen-time-derived values.
    expect(json).not.toContain('components');
  });
});

describe('persistence round-trip', () => {
  it('rebuilds the same cards from stored rows', () => {
    const c = ctx();
    const cards = buildCards(c, selectPicks(c));
    const rows = toSuggestionRows('ana', DAY, cards);
    expect(rows[0]).toMatchObject({ user_id: 'ana', day: DAY, rank: 1, kind: 'person', target_group_id: null });
    expect(rows.find((r) => r.kind === 'group')).toMatchObject({ target_user_id: null, target_group_id: 'g-sah' });
    expect(buildCards(c, picksFromRows(c, rows))).toEqual(cards);
  });

  it('drops targets blocked since and keeps the stored template', () => {
    const c = ctx();
    const rows = toSuggestionRows('ana', DAY, buildCards(c, selectPicks(c)));
    const bogdanRow = rows.find((r) => r.target_user_id === 'bogdan')!;
    bogdanRow.proposed_template_key = 'cafe-walk';
    const later = ctx();
    later.people.set('diana', { ...later.people.get('diana')!, candidate: { ...later.people.get('diana')!.candidate, relation: { blocked: true } } });
    const cards = buildCards(later, picksFromRows(later, rows));
    expect(cards.some((x) => x.targetUserId === 'diana')).toBe(false);
    expect(cards.map((x) => x.rank)).toEqual([1, 2, 3]);
    expect(cards.find((x) => x.targetUserId === 'bogdan')!.proposal.templateKey).toBe('cafe-walk');
  });
});
