/**
 * Activity scoring and the daily feed (spec, "Algoritmul", pasul 4, as agreed on 12 Dec 2026):
 *   Scor = 0,40·O + 0,20·H + 0,15·D + 0,15·S + 0,10·M
 * Each person sees 5 activities a day, split between 1 la 1 and group by social style.
 * Pure functions: the generator (OC26) builds the activities, the feed API (OC28) calls buildDailyFeed.
 */
import type { Gender, SocialStyle } from './types';

export type ActivityFormat = 'one-on-one' | 'group';

/** A habit window, as lib/habits produces it (only the fields scoring needs). */
export interface HabitWindow {
  /** Phone-habit category: games, social, short-video, streaming, music. */
  category: string;
  /** 0 = Monday … 6 = Sunday. */
  days: number[];
  fromHour: number;
  /** Exclusive; at most 24. */
  toHour: number;
}

export interface ActivityCandidate {
  id: string;
  /** The phone habit it replaces. */
  category: string;
  hobby?: string | null;
  format: ActivityFormat;
  startsAt: Date;
  durationMin: number;
  distanceKm: number;
  minParticipants: number;
  maxParticipants: number;
  /** People already in, without the viewer. */
  participants: { gender: Gender }[];
  womenOnly?: boolean;
}

export interface ActivityViewer {
  gender: Gender;
  hobbies: string[];
  habits: HabitWindow[];
  style: SocialStyle;
  sameGenderOnly: boolean;
}

export const ACTIVITY_WEIGHTS = { O: 0.4, H: 0.2, D: 0.15, S: 0.15, M: 0.1 } as const;
export type ActivityComponent = keyof typeof ACTIVITY_WEIGHTS;

export const DAILY_ACTIVITIES = 5;
export const MAX_ACTIVITY_DISTANCE_KM = 5;
export const INTROVERT_MAX_GROUP = 4;

/** 1 la 1 vs group activities out of the 5, per social style. */
export const ACTIVITY_SPLIT: Readonly<Record<SocialStyle, Record<ActivityFormat, number>>> = {
  introvert: { 'one-on-one': 3, group: 2 },
  middle: { 'one-on-one': 2, group: 3 },
  extrovert: { 'one-on-one': 1, group: 4 },
};

/** Hobbies that count as related (H = 0,5): key = a hobby the viewer has. */
export type RelatedHobbies = Readonly<Record<string, readonly string[]>>;

export const DEFAULT_RELATED_HOBBIES: RelatedHobbies = {
  board_games: ['chess', 'cards'],
  chess: ['board_games'],
  series: ['film'],
  film: ['series'],
  basketball: ['ping_pong', 'football'],
  football: ['basketball'],
  music: ['karaoke'],
};

/** Monday = 0 … Sunday = 6, in local time. */
const weekday = (d: Date): number => (d.getDay() + 6) % 7;

/** Minutes of the activity inside a habit of the same category, on that weekday. */
export function habitOverlapMinutes(activity: Pick<ActivityCandidate, 'category' | 'startsAt' | 'durationMin'>, habits: HabitWindow[]): number {
  const day = weekday(activity.startsAt);
  const start = activity.startsAt.getHours() * 60 + activity.startsAt.getMinutes();
  const end = start + activity.durationMin;
  let best = 0;
  for (const h of habits) {
    if (h.category !== activity.category || !h.days.includes(day)) continue;
    best = Math.max(best, Math.min(end, h.toHour * 60) - Math.max(start, h.fromHour * 60));
  }
  return Math.max(0, best);
}

/** O: share of the activity that covers the viewer's habit window. */
export function habitComponent(activity: ActivityCandidate, habits: HabitWindow[]): number {
  if (activity.durationMin <= 0) return 0;
  return Math.min(1, habitOverlapMinutes(activity, habits) / activity.durationMin);
}

/** H: 1 for one of the viewer's hobbies, 0,5 for a related one, 0 otherwise. */
export function hobbyComponent(hobby: string | null | undefined, hobbies: string[], related: RelatedHobbies = DEFAULT_RELATED_HOBBIES): number {
  if (!hobby) return 0;
  if (hobbies.includes(hobby)) return 1;
  return hobbies.some((h) => related[h]?.includes(hobby)) ? 0.5 : 0;
}

/** D: 1 − km / 5, never below 0. */
export function activityDistanceComponent(km: number): number {
  return Math.max(0, Math.min(1, 1 - km / MAX_ACTIVITY_DISTANCE_KM));
}

/** S: 1 when the format suits the style (both suit "middle"), 0,5 otherwise. */
export function styleComponent(format: ActivityFormat, style: SocialStyle): number {
  if (style === 'middle') return 1;
  return (style === 'introvert') === (format === 'one-on-one') ? 1 : 0.5;
}

/** M: 1 when exactly one person is missing; otherwise progress towards the minimum; 0,5 once confirmed. */
export function minimumComponent(joined: number, minParticipants: number): number {
  const missing = minParticipants - joined;
  if (missing <= 0) return 0.5;
  if (missing === 1) return 1;
  return Math.max(0, joined) / minParticipants;
}

export interface ScoredActivity {
  activity: ActivityCandidate;
  components: Record<ActivityComponent, number>;
  score: number;
}

export function scoreActivity(activity: ActivityCandidate, viewer: ActivityViewer, related: RelatedHobbies = DEFAULT_RELATED_HOBBIES): ScoredActivity {
  const components: Record<ActivityComponent, number> = {
    O: habitComponent(activity, viewer.habits),
    H: hobbyComponent(activity.hobby, viewer.hobbies, related),
    D: activityDistanceComponent(activity.distanceKm),
    S: styleComponent(activity.format, viewer.style),
    M: minimumComponent(activity.participants.length, activity.minParticipants),
  };
  const score = (Object.keys(ACTIVITY_WEIGHTS) as ActivityComponent[]).reduce((s, k) => s + ACTIVITY_WEIGHTS[k] * components[k], 0);
  return { activity, components, score };
}

export type HiddenReason = 'women_only' | 'full' | 'too_far' | 'same_gender' | 'group_too_big' | 'started';

export const HIDDEN_REASON_LABELS: Readonly<Record<HiddenReason, string>> = {
  women_only: 'doar pentru femei',
  full: 'nu mai sunt locuri',
  too_far: `la peste ${MAX_ACTIVITY_DISTANCE_KM} km`,
  same_gender: 'filtrul „doar același gen”',
  group_too_big: `grup de peste ${INTROVERT_MAX_GROUP} oameni, prea mare pentru stilul introvertit`,
  started: 'a început deja',
};

/** Why the viewer must not see this activity, or null. */
export function activityHiddenReason(activity: ActivityCandidate, viewer: ActivityViewer, now?: Date): HiddenReason | null {
  if (activity.womenOnly && viewer.gender !== 'female') return 'women_only';
  if (activity.participants.length >= activity.maxParticipants) return 'full';
  if (activity.distanceKm > MAX_ACTIVITY_DISTANCE_KM) return 'too_far';
  if (now && activity.startsAt.getTime() <= now.getTime()) return 'started';
  if (viewer.sameGenderOnly && activity.participants.some((p) => p.gender !== viewer.gender)) return 'same_gender';
  if (viewer.style === 'introvert' && activity.format === 'group' && activity.maxParticipants > INTROVERT_MAX_GROUP) return 'group_too_big';
  return null;
}

export interface DailyFeed {
  cards: ScoredActivity[];
  hidden: { activity: ActivityCandidate; reason: HiddenReason }[];
}

/**
 * The day's activities: the best of each format in the style's proportion; if one format runs short,
 * the rest is filled with the best of the other. Cards are sorted by score, best first.
 */
export function buildDailyFeed(
  activities: ActivityCandidate[],
  viewer: ActivityViewer,
  options: { now?: Date; count?: number; related?: RelatedHobbies } = {},
): DailyFeed {
  const count = options.count ?? DAILY_ACTIVITIES;
  const hidden: DailyFeed['hidden'] = [];
  const visible: ScoredActivity[] = [];
  for (const a of activities) {
    const reason = activityHiddenReason(a, viewer, options.now);
    if (reason) hidden.push({ activity: a, reason });
    else visible.push(scoreActivity(a, viewer, options.related));
  }
  const byScore = (x: ScoredActivity, y: ScoredActivity) => y.score - x.score || x.activity.id.localeCompare(y.activity.id);
  const one = visible.filter((s) => s.activity.format === 'one-on-one').sort(byScore);
  const group = visible.filter((s) => s.activity.format === 'group').sort(byScore);
  const split = ACTIVITY_SPLIT[viewer.style];
  const wantOne = Math.round((split['one-on-one'] * count) / DAILY_ACTIVITIES);
  const picked = [...one.slice(0, wantOne), ...group.slice(0, count - wantOne)];
  const rest = [...one.slice(wantOne), ...group.slice(count - wantOne)].sort(byScore);
  while (picked.length < count && rest.length > 0) picked.push(rest.shift() as ScoredActivity);
  return { cards: picked.sort(byScore), hidden };
}
