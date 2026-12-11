import type { AppCategory } from './categories';
import {
  CATEGORY_HOOKS_RO,
  CATEGORY_TEMPLATES,
  FALLBACK_TEMPLATES,
  HOBBY_TEMPLATES,
  ONLINE_FALLBACK_TEMPLATE,
  getTemplate,
  hobbyHookRo,
  normalizeHobby,
  type ActivityTemplate,
} from './catalog';
import { formatSlotRo, nextOccurrenceOfHour, normalizeHour } from './format';

export type SocialStyle = 'introvert' | 'ambivert' | 'extrovert';
export type ProposalKind = 'person' | 'group';

export interface ProposeInput {
  /** Hobbies both sides have (any casing/diacritics). */
  sharedHobbies: readonly string[];
  /** App categories both sides use (see categories.ts). */
  sharedAppCategories: readonly AppCategory[];
  /** Social style of the viewer. */
  socialStyle: SocialStyle;
  kind: ProposalKind;
  isFirstMeetingWithThisPerson: boolean;
  /** Start hour (0-23) of the shared temptation window, or null if none. */
  sharedTemptationStartHour: number | null;
  /** Injected clock, so results are deterministic. */
  now: Date;
}

export type ProposalReason =
  | { type: 'hobby'; hobby: string }
  | { type: 'app'; category: AppCategory }
  | { type: 'fallback' };

export interface Proposal {
  template: ActivityTemplate;
  startsAt: Date;
  reason: ProposalReason;
  format: 'in-person' | 'online';
  /** May differ from input.kind: late at night with someone new, a person becomes a group. */
  suggestedKind: ProposalKind;
  /** True when the first-meeting rule restricted choices to public places. */
  publicPlaceOnly: boolean;
  /** True when the late-night rule (>= 22:00 or before 05:00, someone new) applied. */
  lateNightRestricted: boolean;
  /** Introverts get small groups (max 4 people); null when no cap applies. */
  maxGroupSize: number | null;
  /** E.g. "Stai mult pe jocuri? Seară de board games, joi 19:00". */
  pitchRo: string;
}

export const DEFAULT_START_HOUR = 19;
export const LATE_NIGHT_FROM_HOUR = 22;
export const LATE_NIGHT_UNTIL_HOUR = 5;
export const INTROVERT_MAX_GROUP_SIZE = 4;

export function isLateNightHour(hour: number): boolean {
  const h = normalizeHour(hour);
  return h >= LATE_NIGHT_FROM_HOUR || h < LATE_NIGHT_UNTIL_HOUR;
}

interface Constraints {
  kind: ProposalKind;
  publicOnly: boolean;
  online: boolean;
}

function fits(t: ActivityTemplate, c: Constraints): boolean {
  if (c.online) return t.onlineFriendly;
  if (c.publicOnly && !t.isPublicPlace) return false;
  return c.kind === 'group' ? t.groupFriendly : t.oneOnOneFriendly;
}

/** First fitting template, ordered by social style: introverts quiet first, extroverts lively first. */
function pick(keys: readonly string[], style: SocialStyle, c: Constraints): ActivityTemplate | null {
  const eligible = keys.map(getTemplate).filter((t) => fits(t, c));
  if (style === 'introvert') return eligible.find((t) => t.quiet) ?? eligible[0] ?? null;
  if (style === 'extrovert') return eligible.find((t) => !t.quiet) ?? eligible[0] ?? null;
  return eligible[0] ?? null;
}

interface Candidate {
  reason: ProposalReason;
  keys: readonly string[];
}

function candidates(input: ProposeInput): Candidate[] {
  const result: Candidate[] = [];
  const seenHobbies = new Set<string>();
  for (const raw of input.sharedHobbies) {
    const hobby = normalizeHobby(raw);
    if (seenHobbies.has(hobby) || !Object.hasOwn(HOBBY_TEMPLATES, hobby)) continue;
    seenHobbies.add(hobby);
    result.push({ reason: { type: 'hobby', hobby }, keys: HOBBY_TEMPLATES[hobby] });
  }
  const seenCategories = new Set<AppCategory>();
  for (const category of input.sharedAppCategories) {
    if (seenCategories.has(category) || !Object.hasOwn(CATEGORY_TEMPLATES, category)) continue;
    seenCategories.add(category);
    result.push({ reason: { type: 'app', category }, keys: CATEGORY_TEMPLATES[category] });
  }
  result.push({ reason: { type: 'fallback' }, keys: FALLBACK_TEMPLATES });
  return result;
}

function hookFor(reason: ProposalReason): string {
  switch (reason.type) {
    case 'hobby':
      return hobbyHookRo(reason.hobby) ?? 'Aveți un hobby comun?';
    case 'app':
      return CATEGORY_HOOKS_RO[reason.category];
    case 'fallback':
      return 'Hai offline:';
  }
}

/**
 * Proposes one activity for a feed card. Pure and deterministic: same input, same output.
 *
 * Rules (spec, "Pasul 4" and "Siguranță și etică"):
 * 1. Shared hobby first, then shared app categories, then a generic fallback.
 * 2. Introverts get the quiet variant; extroverts the lively one.
 * 3. Start = next occurrence of the shared temptation window start (fallback 19:00).
 * 4. First meeting with someone new: public places only.
 * 5. Late (>= 22:00 or before 05:00) with someone new: group variant, else online.
 *    With nothing in common, late with someone new always goes online.
 */
export function proposeActivity(input: ProposeInput): Proposal {
  const hour = input.sharedTemptationStartHour ?? DEFAULT_START_HOUR;
  const startsAt = nextOccurrenceOfHour(hour, input.now);
  const publicOnly = input.isFirstMeetingWithThisPerson;
  const late = input.isFirstMeetingWithThisPerson && isLateNightHour(hour);
  const style = input.socialStyle;

  const build = (
    reason: ProposalReason,
    template: ActivityTemplate,
    suggestedKind: ProposalKind,
    format: Proposal['format'],
  ): Proposal => {
    const suffix = format === 'online' ? ' (online)' : late && suggestedKind === 'group' ? ' (în grup)' : '';
    return {
      template,
      startsAt,
      reason,
      format,
      suggestedKind,
      publicPlaceOnly: publicOnly,
      lateNightRestricted: late,
      maxGroupSize: style === 'introvert' && suggestedKind === 'group' ? INTROVERT_MAX_GROUP_SIZE : null,
      pitchRo: `${hookFor(reason)} ${template.title_ro}, ${formatSlotRo(startsAt)}${suffix}`,
    };
  };

  for (const { reason, keys } of candidates(input)) {
    if (!late) {
      const t = pick(keys, style, { kind: input.kind, publicOnly, online: false });
      if (t) return build(reason, t, input.kind, 'in-person');
      continue;
    }
    if (reason.type !== 'fallback') {
      const group = pick(keys, style, { kind: 'group', publicOnly: true, online: false });
      if (group) return build(reason, group, 'group', 'in-person');
    }
    const online = pick(keys, style, { kind: input.kind, publicOnly: true, online: true });
    if (online) return build(reason, online, input.kind, 'online');
  }

  return build({ type: 'fallback' }, getTemplate(ONLINE_FALLBACK_TEMPLATE), input.kind, 'online');
}
