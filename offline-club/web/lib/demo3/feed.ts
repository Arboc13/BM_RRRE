/**
 * Scoring and the daily feed for /demo3, as in the spec (section "Algoritmul", pasul 4):
 *   Scor = 0,40·O + 0,20·H + 0,15·D + 0,15·S + 0,10·M
 * 5 activities a day, split between 1 la 1 and group by social style.
 */
import {
  ACTIVITIES,
  RELATED_HOBBIES,
  placeById,
  personById,
  type Activity,
  type Format,
  type Habit,
  type Me,
  type SocialStyle,
} from './data';

export const WEIGHTS = { O: 0.4, H: 0.2, D: 0.15, S: 0.15, M: 0.1 } as const;
export type Component = keyof typeof WEIGHTS;

export const COMPONENT_LABELS: Record<Component, { name: string; hint: string }> = {
  O: { name: 'Obicei', hint: 'cât din intervalul tău de pe telefon acoperă activitatea' },
  H: { name: 'Hobby', hint: '1 dacă ține de hobby-urile tale, 0,5 dacă e înrudită' },
  D: { name: 'Distanță', hint: '1 − km / 5' },
  S: { name: 'Stil social', hint: '1 dacă formatul ți se potrivește, 0,5 altfel' },
  M: { name: 'Minim', hint: '1 dacă mai lipsește un singur om ca să fie confirmată' },
};

export const DAILY_COUNT = 5;
export const MAX_DISTANCE_KM = 5;
export const INTROVERT_MAX_GROUP = 4;
export const CANCEL_HOURS_BEFORE = 3;

/** How many 1 la 1 and group activities each style sees out of the 5. */
export const SPLIT: Record<SocialStyle, Record<Format, number>> = {
  introvert: { 'one-on-one': 3, group: 2 },
  middle: { 'one-on-one': 2, group: 3 },
  extrovert: { 'one-on-one': 1, group: 4 },
};

/** Monday = 0 … Sunday = 6. */
export const weekday = (d: Date): number => (d.getDay() + 6) % 7;

function minutesOfDay(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

/** Minutes of the activity that fall inside one of the user's habits of the same category. */
export function habitOverlapMinutes(activity: Activity, habits: Habit[]): number {
  const day = weekday(activity.startsAt);
  const start = minutesOfDay(activity.startsAt);
  const end = start + activity.durationMin;
  let best = 0;
  for (const h of habits) {
    if (h.category !== activity.category || !h.days.includes(day)) continue;
    const overlap = Math.min(end, h.toHour * 60) - Math.max(start, h.fromHour * 60);
    best = Math.max(best, overlap);
  }
  return Math.max(0, best);
}

export function habitScore(activity: Activity, habits: Habit[]): number {
  return habitOverlapMinutes(activity, habits) / activity.durationMin;
}

export function hobbyScore(activity: Activity, hobbies: string[]): number {
  if (!activity.hobby) return 0;
  if (hobbies.includes(activity.hobby)) return 1;
  return hobbies.some((h) => RELATED_HOBBIES[h]?.includes(activity.hobby as string)) ? 0.5 : 0;
}

export function distanceScore(km: number): number {
  return Math.max(0, 1 - km / MAX_DISTANCE_KM);
}

export function styleScore(format: Format, style: SocialStyle): number {
  if (style === 'middle') return 1;
  return (style === 'introvert') === (format === 'one-on-one') ? 1 : 0.5;
}

/** 1 when exactly one person is missing; otherwise progress towards the minimum. Already confirmed: 0,5. */
export function minimumScore(joined: number, minParticipants: number): number {
  const missing = minParticipants - joined;
  if (missing <= 0) return 0.5;
  if (missing === 1) return 1;
  return joined / minParticipants;
}

export interface ScoredActivity {
  activity: Activity;
  parts: Record<Component, number>;
  score: number;
}

export function scoreActivity(activity: Activity, me: Me, style: SocialStyle): ScoredActivity {
  const parts: Record<Component, number> = {
    O: habitScore(activity, me.habits),
    H: hobbyScore(activity, me.hobbies),
    D: distanceScore(placeById(activity.placeId).distanceKm),
    S: styleScore(activity.format, style),
    M: minimumScore(activity.participantIds.length, activity.minParticipants),
  };
  const score = (Object.keys(WEIGHTS) as Component[]).reduce((s, k) => s + WEIGHTS[k] * parts[k], 0);
  return { activity, parts, score };
}

export interface FeedOptions {
  style: SocialStyle;
  sameGenderOnly: boolean;
}

/** Why an activity is not shown to this user, or null if it can be shown. */
export function hiddenReason(activity: Activity, me: Me, { style, sameGenderOnly }: FeedOptions): string | null {
  const place = placeById(activity.placeId);
  if (activity.womenOnly && me.gender !== 'F') return 'doar pentru femei';
  if (activity.participantIds.length >= activity.maxParticipants) return 'nu mai sunt locuri';
  if (place.distanceKm > MAX_DISTANCE_KM) return `la ${place.distanceKm} km (peste ${MAX_DISTANCE_KM} km)`;
  if (sameGenderOnly && activity.participantIds.some((id) => personById(id)?.gender !== me.gender)) {
    return 'ai pornit filtrul „doar același gen”';
  }
  if (style === 'introvert' && activity.format === 'group' && activity.maxParticipants > INTROVERT_MAX_GROUP) {
    return `grup de peste ${INTROVERT_MAX_GROUP} oameni, prea mare pentru stilul introvertit`;
  }
  return null;
}

export interface Feed {
  cards: ScoredActivity[];
  hidden: { activity: Activity; reason: string }[];
}

/** The 5 activities of the day: best of each format in the style's proportion, short formats filled from the other. */
export function buildFeed(me: Me, options: FeedOptions, activities: Activity[] = ACTIVITIES): Feed {
  const hidden: Feed['hidden'] = [];
  const visible: ScoredActivity[] = [];
  for (const a of activities) {
    const reason = hiddenReason(a, me, options);
    if (reason) hidden.push({ activity: a, reason });
    else visible.push(scoreActivity(a, me, options.style));
  }
  const byScore = (x: ScoredActivity, y: ScoredActivity) => y.score - x.score;
  const one = visible.filter((s) => s.activity.format === 'one-on-one').sort(byScore);
  const group = visible.filter((s) => s.activity.format === 'group').sort(byScore);
  const split = SPLIT[options.style];
  const picked = [...one.slice(0, split['one-on-one']), ...group.slice(0, split.group)];
  const rest = [...one.slice(split['one-on-one']), ...group.slice(split.group)].sort(byScore);
  while (picked.length < DAILY_COUNT && rest.length > 0) picked.push(rest.shift() as ScoredActivity);
  return { cards: picked.sort(byScore), hidden };
}

/** Trust score without face verification (the team dropped it from the MVP). */
export function trustBreakdown(me: Pick<Me, 'verifiedActivities' | 'positiveImpressions' | 'accountOlderThan30Days'>) {
  const rows = [
    { label: 'Activități verificate', detail: `${me.verifiedActivities} × 5, maximum 30`, points: Math.min(30, me.verifiedActivities * 5) },
    { label: 'Impresii pozitive', detail: `${me.positiveImpressions} × 3, maximum 20`, points: Math.min(20, me.positiveImpressions * 3) },
    { label: 'Cont mai vechi de 30 de zile', detail: '+10', points: me.accountOlderThan30Days ? 10 : 0 },
  ];
  return { rows, total: Math.min(100, rows.reduce((s, r) => s + r.points, 0)) };
}

const DAYS = ['luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă', 'duminică'];
const MONTHS = ['ian.', 'feb.', 'mar.', 'apr.', 'mai', 'iun.', 'iul.', 'aug.', 'sept.', 'oct.', 'nov.', 'dec.'];
const pad = (n: number) => String(n).padStart(2, '0');

export const dayName = (dayIndex: number): string => DAYS[dayIndex];
export const formatTime = (d: Date): string => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const formatWhen = (d: Date): string => `${DAYS[weekday(d)]}, ${d.getDate()} ${MONTHS[d.getMonth()]}, ${formatTime(d)}`;

export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = Math.round(total % 60);
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function formatDays(days: number[]): string {
  if (days.length === 7) return 'zilnic';
  const contiguous = days.every((d, i) => i === 0 || d === days[i - 1] + 1);
  if (contiguous && days.length > 2) return `${DAYS[days[0]]}–${DAYS[days[days.length - 1]]}`;
  return days.map((d) => DAYS[d]).join(' și ');
}

/** "18:00–20:00" for a habit window. */
export const formatWindow = (h: Habit): string => `${pad(h.fromHour)}:00–${pad(h.toHour % 24)}:00`;

export function cancelDeadline(activity: Activity): Date {
  return new Date(activity.startsAt.getTime() - CANCEL_HOURS_BEFORE * 3600_000);
}

/**
 * Average minutes per hour on the phone, by weekday (rows) and hour (columns), last 14 days.
 * Built from the habits plus a little deterministic background use, for the profile heatmap.
 */
export function usageGrid(habits: Habit[]): number[][] {
  return Array.from({ length: 7 }, (_, day) =>
    Array.from({ length: 24 }, (_, hour) => {
      const background = hour >= 8 && hour < 23 ? ((day * 7 + hour * 13) % 9) + 2 : 0;
      const fromHabits = habits
        .filter((h) => h.source === 'phone' && h.days.includes(day) && hour >= h.fromHour && hour < h.toHour)
        .reduce((s, h) => s + h.avgMinutes / (h.toHour - h.fromHour), 0);
      return Math.min(60, Math.round(background + fromHabits));
    }),
  );
}
