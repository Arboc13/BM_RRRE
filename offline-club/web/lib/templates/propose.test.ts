import { describe, it, expect } from 'vitest';
import { proposeActivity, type ProposeInput } from './propose';
import { TEMPLATES, CATEGORY_TEMPLATES, HOBBY_TEMPLATES } from './catalog';
import { APP_CATEGORIES } from './categories';

// Monday 2026-12-14, 10:00 local time.
const MONDAY_MORNING = new Date(2026, 11, 14, 10, 0);
// Thursday 2026-12-17, 10:00 local time.
const THURSDAY_MORNING = new Date(2026, 11, 17, 10, 0);

function input(overrides: Partial<ProposeInput> = {}): ProposeInput {
  return {
    sharedHobbies: [],
    sharedAppCategories: [],
    socialStyle: 'ambivert',
    kind: 'person',
    isFirstMeetingWithThisPerson: false,
    sharedTemptationStartHour: null,
    now: MONDAY_MORNING,
    ...overrides,
  };
}

describe('catalog', () => {
  it('has unique template keys', () => {
    const keys = TEMPLATES.map((t) => t.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('maps every app category to at least one template', () => {
    for (const category of APP_CATEGORIES) {
      expect(CATEGORY_TEMPLATES[category].length).toBeGreaterThan(0);
    }
  });

  it('only references existing templates', () => {
    const keys = new Set(TEMPLATES.map((t) => t.key));
    const referenced = [
      ...Object.values(CATEGORY_TEMPLATES).flat(),
      ...Object.values(HOBBY_TEMPLATES).flat(),
    ];
    for (const key of referenced) expect(keys.has(key)).toBe(true);
  });

  it('has Romanian title and description for every template', () => {
    for (const t of TEMPLATES) {
      expect(t.title_ro.length).toBeGreaterThan(0);
      expect(t.description_ro.length).toBeGreaterThan(0);
    }
  });

  it('defaults isPublicPlace to true; cooking at home is the private exception', () => {
    const privatePlaces = TEMPLATES.filter((t) => !t.isPublicPlace).map((t) => t.key);
    expect(privatePlaces).toEqual(['cooking-at-home']);
  });
});

describe('proposeActivity: source priority', () => {
  it('prefers a shared hobby over shared app categories', () => {
    const p = proposeActivity(input({ sharedHobbies: ['alergare'], sharedAppCategories: ['games'] }));
    expect(p.reason).toEqual({ type: 'hobby', hobby: 'alergare' });
    expect(p.template.key).toMatch(/^running-/);
  });

  it('normalizes hobby names (case and diacritics)', () => {
    const p = proposeActivity(input({ sharedHobbies: ['  Șah '] }));
    expect(p.reason).toEqual({ type: 'hobby', hobby: 'sah' });
  });

  it('skips unknown hobbies and falls back to app categories', () => {
    const p = proposeActivity(input({ sharedHobbies: ['origami-subacvatic'], sharedAppCategories: ['music'] }));
    expect(p.reason).toEqual({ type: 'app', category: 'music' });
  });

  it('maps each app category from the spec table to its activity', () => {
    const expected: Record<string, string> = {
      language: 'language-exchange-cafe',
      fitness: 'gym-together',
      creative: 'drawing-workshop',
      video: 'movie-night-discussion',
      photo: 'photo-walk',
    };
    for (const [category, key] of Object.entries(expected)) {
      const p = proposeActivity(
        input({ sharedAppCategories: [category as ProposeInput['sharedAppCategories'][number]] }),
      );
      expect(p.template.key).toBe(key);
      expect(p.template.source).toBe('app');
    }
  });

  it('uses a generic public fallback when nothing is shared', () => {
    const p = proposeActivity(input());
    expect(p.reason).toEqual({ type: 'fallback' });
    expect(p.template.isPublicPlace).toBe(true);
  });
});

describe('proposeActivity: social style and kind', () => {
  it('gives introverts the quiet variant (chess instead of a tournament)', () => {
    const extro = proposeActivity(input({ sharedHobbies: ['sah'], socialStyle: 'extrovert', kind: 'group' }));
    const intro = proposeActivity(input({ sharedHobbies: ['sah'], socialStyle: 'introvert', kind: 'group' }));
    expect(extro.template.key).toBe('chess-tournament');
    expect(intro.template.key).toBe('chess-cafe');
    expect(intro.template.quiet).toBe(true);
  });

  it('gives introverts chess instead of a gaming tournament for games', () => {
    const extro = proposeActivity(input({ sharedAppCategories: ['games'], socialStyle: 'extrovert', kind: 'group' }));
    const intro = proposeActivity(input({ sharedAppCategories: ['games'], socialStyle: 'introvert', kind: 'group' }));
    expect(extro.template.key).toBe('gaming-tournament');
    expect(intro.template.key).toBe('chess-cafe');
  });

  it('only proposes one-on-one friendly templates for a person', () => {
    const p = proposeActivity(input({ sharedAppCategories: ['games'], socialStyle: 'extrovert', kind: 'person' }));
    expect(p.template.key).toBe('board-games-night');
    expect(p.template.oneOnOneFriendly).toBe(true);
  });

  it('caps group size at 4 for introverts in groups', () => {
    expect(proposeActivity(input({ socialStyle: 'introvert', kind: 'group' })).maxGroupSize).toBe(4);
    expect(proposeActivity(input({ socialStyle: 'extrovert', kind: 'group' })).maxGroupSize).toBeNull();
    expect(proposeActivity(input({ socialStyle: 'introvert', kind: 'person' })).maxGroupSize).toBeNull();
  });
});

describe('proposeActivity: time', () => {
  it('starts at the next occurrence of the shared temptation window', () => {
    const p = proposeActivity(input({ sharedTemptationStartHour: 21 }));
    expect(p.startsAt).toEqual(new Date(2026, 11, 14, 21, 0));
  });

  it('falls back to 19:00 when there is no shared window', () => {
    const p = proposeActivity(input({ sharedTemptationStartHour: null }));
    expect(p.startsAt).toEqual(new Date(2026, 11, 14, 19, 0));
  });

  it('moves to the next day when the window already started', () => {
    const p = proposeActivity(input({ sharedTemptationStartHour: 8 }));
    expect(p.startsAt).toEqual(new Date(2026, 11, 15, 8, 0));
  });
});

describe('proposeActivity: safety', () => {
  it('first meeting with someone new: public places only', () => {
    const known = proposeActivity(input({ sharedHobbies: ['gatit'], socialStyle: 'introvert' }));
    const first = proposeActivity(
      input({ sharedHobbies: ['gatit'], socialStyle: 'introvert', isFirstMeetingWithThisPerson: true }),
    );
    expect(known.template.key).toBe('cooking-at-home');
    expect(first.template.key).toBe('cooking-class');
    expect(first.template.isPublicPlace).toBe(true);
    expect(first.publicPlaceOnly).toBe(true);
    expect(known.publicPlaceOnly).toBe(false);
  });

  it('at/after 22:00 with someone new: switches to a group variant and flags it', () => {
    const p = proposeActivity(
      input({ sharedHobbies: ['sah'], sharedTemptationStartHour: 22, isFirstMeetingWithThisPerson: true }),
    );
    expect(p.startsAt).toEqual(new Date(2026, 11, 14, 22, 0));
    expect(p.lateNightRestricted).toBe(true);
    expect(p.suggestedKind).toBe('group');
    expect(p.format).toBe('in-person');
    expect(p.template.groupFriendly).toBe(true);
    expect(p.template.isPublicPlace).toBe(true);
  });

  it('after midnight counts as late too', () => {
    const p = proposeActivity(
      input({ sharedHobbies: ['sah'], sharedTemptationStartHour: 1, isFirstMeetingWithThisPerson: true }),
    );
    expect(p.lateNightRestricted).toBe(true);
    expect(p.suggestedKind).toBe('group');
  });

  it('late with someone new and no group-friendly option: goes online', () => {
    const p = proposeActivity(
      input({ sharedTemptationStartHour: 23, isFirstMeetingWithThisPerson: true }),
    );
    expect(p.reason).toEqual({ type: 'fallback' });
    expect(p.lateNightRestricted).toBe(true);
    expect(p.format).toBe('online');
    expect(p.template.onlineFriendly).toBe(true);
  });

  it('late with someone already known: no restriction', () => {
    const p = proposeActivity(input({ sharedHobbies: ['sah'], sharedTemptationStartHour: 22 }));
    expect(p.lateNightRestricted).toBe(false);
    expect(p.suggestedKind).toBe('person');
    expect(p.format).toBe('in-person');
  });

  it('21:00 with someone new is not late', () => {
    const p = proposeActivity(
      input({ sharedHobbies: ['sah'], sharedTemptationStartHour: 21, isFirstMeetingWithThisPerson: true }),
    );
    expect(p.lateNightRestricted).toBe(false);
    expect(p.suggestedKind).toBe('person');
  });
});

describe('proposeActivity: Romanian pitch', () => {
  it('builds the app-based pitch with weekday and time', () => {
    const p = proposeActivity(
      input({ sharedAppCategories: ['games'], socialStyle: 'extrovert', now: THURSDAY_MORNING }),
    );
    expect(p.pitchRo).toBe('Stai mult pe jocuri? Seară de board games, joi 19:00');
  });

  it('builds the hobby-based pitch', () => {
    const p = proposeActivity(
      input({ sharedHobbies: ['sah'], socialStyle: 'introvert', sharedTemptationStartHour: 20, now: THURSDAY_MORNING }),
    );
    expect(p.pitchRo).toBe('Vă place amândurora șahul? Șah la o cafenea, joi 20:00');
  });

  it('marks group and online variants in the pitch', () => {
    const group = proposeActivity(
      input({ sharedHobbies: ['sah'], sharedTemptationStartHour: 22, isFirstMeetingWithThisPerson: true }),
    );
    expect(group.pitchRo.endsWith('luni 22:00 (în grup)')).toBe(true);
    const online = proposeActivity(input({ sharedTemptationStartHour: 23, isFirstMeetingWithThisPerson: true }));
    expect(online.pitchRo.endsWith('luni 23:00 (online)')).toBe(true);
  });

  it('uses a generic pitch for the fallback', () => {
    const p = proposeActivity(input({ now: THURSDAY_MORNING }));
    expect(p.pitchRo).toBe('Hai offline: Cafea și o plimbare, joi 19:00');
  });
});

describe('proposeActivity: determinism', () => {
  it('returns the same proposal for the same input, regardless of the real clock', () => {
    const args = input({
      sharedHobbies: ['fotografie', 'alergare'],
      sharedAppCategories: ['photo'],
      sharedTemptationStartHour: 22,
      now: new Date(2020, 0, 1, 12, 0),
    });
    const a = proposeActivity(args);
    const b = proposeActivity({ ...args, sharedHobbies: [...args.sharedHobbies] });
    expect(a).toEqual(b);
    expect(a.startsAt).toEqual(new Date(2020, 0, 1, 22, 0));
  });

  it('does not mutate its input', () => {
    const args = input({ sharedHobbies: ['sah'], sharedAppCategories: ['games'] });
    const snapshot = JSON.stringify(args);
    proposeActivity(args);
    expect(JSON.stringify(args)).toBe(snapshot);
  });
});
