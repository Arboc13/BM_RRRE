/**
 * Activity-first feed for /demo2: instead of people, Ana gets up to 10 open activities.
 * Score = 0.35·Interes + 0.25·T + 0.15·I + 0.15·D + 0.10·Mărime
 *   Interes: the activity matches a hobby of hers or an app category she uses a lot
 *   T, I:    average "same apps, same hours" and trust over the participants (lib/scoring)
 *   D:       distance to the place; Mărime: group size vs. her social style
 */
import {
  clamp01,
  distanceComponent,
  mulberry32,
  pickWithExploration,
  timeSimilarity,
  trustComponent,
  type SocialStyle,
  type UserProfile,
} from '@/lib/scoring';
import { categoryForPackage, formatSlotRo, getTemplate, type AppCategory } from '@/lib/templates';
import { TRUST_LEVEL_LABELS, trustLevel } from '@/lib/trust';
import { HOBBY_LABELS, type DemoPerson } from '@/lib/demo/data';
import { sharedHabit } from '@/lib/demo/feed';
import { ACTIVITIES, ANA_V2, personById, type OpenActivity } from './data';

export const ACTIVITY_WEIGHTS = { interest: 0.35, T: 0.25, I: 0.15, D: 0.15, size: 0.1 } as const;
export const DAILY_ACTIVITIES = 10;
export const INTROVERT_MAX_CAPACITY = 6;

const CATEGORY_LABELS: Record<AppCategory, string> = {
  games: 'jocuri',
  language: 'limbi străine',
  fitness: 'sport',
  music: 'muzică',
  creative: 'idei creative',
  video: 'filme și seriale',
  photo: 'fotografie',
  'short-video': 'clipuri scurte',
};

export interface ActivityComponents {
  interest: number;
  T: number;
  I: number;
  D: number;
  size: number;
}

export interface ParticipantView {
  id: string;
  name: string;
  age: number;
  trustLabel: string;
  common: string | null;
}

export interface ActivityCard {
  id: string;
  title: string;
  description: string;
  when: string;
  placeName: string;
  distanceKm: number;
  capacity: number;
  minParticipants: number;
  womenOnly: boolean;
  participants: ParticipantView[];
  reasons: string[];
  score: number;
  components: ActivityComponents;
  exploration: boolean;
}

export interface DemoFeedV2 {
  cards: ActivityCard[];
  hidden: { title: string; reason: string }[];
}

/** Average minutes per day the viewer spends in an app category. */
export function categoryMinutes(viewer: UserProfile, category: AppCategory): number {
  let total = 0;
  for (const [pkg, row] of Object.entries(viewer.usage ?? {})) {
    if (categoryForPackage(pkg) === category) total += row.reduce((s, v) => s + v, 0);
  }
  return total;
}

/**
 * 1 = strong match. Heavy use of the matching app category counts fully (the point of the app:
 * move what you do on the phone offline); a shared hobby alone counts 0.8; both together reach 1.
 */
export function interestScore(viewer: UserProfile, a: OpenActivity): number {
  const hobby = Boolean(a.basis.hobby && viewer.hobbies.includes(a.basis.hobby));
  const app = a.basis.category ? clamp01(categoryMinutes(viewer, a.basis.category) / 90) : 0;
  return hobby ? clamp01(0.8 + 0.2 * app) : app;
}

export function sizeFit(style: SocialStyle, capacity: number): number {
  if (style === 'introvert') return capacity <= 4 ? 1 : 0.6;
  if (style === 'extrovert') return capacity >= 6 ? 1 : capacity <= 3 ? 0.4 : 0.7;
  return capacity >= 3 && capacity <= 8 ? 1 : 0.7;
}

const mean = (xs: number[], fallback: number) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : fallback);

export function scoreActivity(viewer: UserProfile, style: SocialStyle, a: OpenActivity, people: DemoPerson[]) {
  const components: ActivityComponents = {
    interest: interestScore(viewer, a),
    T: mean(people.map((p) => timeSimilarity(viewer.usage, p.usage)), 0.5),
    I: mean(people.map((p) => trustComponent(p.trustScore)), 0),
    D: distanceComponent(a.distanceKm),
    size: sizeFit(style, a.capacity),
  };
  const w = ACTIVITY_WEIGHTS;
  const score = w.interest * components.interest + w.T * components.T + w.I * components.I + w.D * components.D + w.size * components.size;
  return { components, score };
}

/** Why an activity is not shown, or null if it is eligible. */
export function filterReason(viewer: UserProfile, style: SocialStyle, a: OpenActivity, people: DemoPerson[]): string | null {
  if (a.participantIds.length >= a.capacity) return 'nu mai sunt locuri';
  if (a.womenOnly && viewer.gender !== 'female') return 'doar pentru femei';
  if (a.distanceKm > 20) return `la ${a.distanceKm} km (peste 20 km)`;
  if (people.some((p) => p.relation?.blocked)) return 'participă cineva pe care l-ai blocat';
  if (people.some((p) => !p.faceVerified)) return 'un participant nu e verificat';
  if (interestScore(viewer, a) === 0) return 'nu se leagă de ce îți place sau de ce faci pe telefon';
  if (style === 'introvert' && a.capacity > INTROVERT_MAX_CAPACITY) return `prea mare pentru un introvertit (${a.capacity} oameni)`;
  return null;
}

function reasonsFor(viewer: UserProfile, a: OpenActivity, people: DemoPerson[]): string[] {
  const out: string[] = [];
  if (a.basis.hobby && viewer.hobbies.includes(a.basis.hobby)) out.push(`Îți place ${HOBBY_LABELS[a.basis.hobby] ?? a.basis.hobby}`);
  if (a.basis.category) {
    const minutes = categoryMinutes(viewer, a.basis.category);
    if (minutes >= 30) out.push(`Stai mult pe ${CATEGORY_LABELS[a.basis.category]}: hai să le muți offline`);
  }
  const similar = people.filter((p) => timeSimilarity(viewer.usage, p.usage) >= 0.5 && p.usage).length;
  if (similar > 0) out.push(`${similar} ${similar === 1 ? 'participant folosește' : 'participanți folosesc'} aceleași aplicații la aceleași ore ca tine`);
  return out;
}

function participantView(viewer: UserProfile, p: DemoPerson): ParticipantView {
  const sharedHobbies = viewer.hobbies.filter((h) => p.hobbies.includes(h)).map((h) => HOBBY_LABELS[h] ?? h);
  const habit = sharedHabit(viewer, p);
  return {
    id: p.id,
    name: p.name,
    age: p.age,
    trustLabel: TRUST_LEVEL_LABELS[trustLevel(p.trustScore)],
    common: habit ?? (sharedHobbies.length ? `Îi place și ${p.gender === 'female' ? 'ei' : 'lui'}: ${sharedHobbies.join(', ')}` : null),
  };
}

export function buildActivityFeed(style: SocialStyle, seed: number, viewer: UserProfile = ANA_V2): DemoFeedV2 {
  const hidden: DemoFeedV2['hidden'] = [];
  const ranked: { a: OpenActivity; people: DemoPerson[]; score: number; components: ActivityComponents }[] = [];

  for (const a of ACTIVITIES) {
    const people = a.participantIds.map(personById).filter((p): p is DemoPerson => Boolean(p));
    const reason = filterReason(viewer, style, a, people);
    const title = a.title ?? getTemplate(a.templateKey).title_ro;
    if (reason) {
      hidden.push({ title, reason });
      continue;
    }
    ranked.push({ a, people, ...scoreActivity(viewer, style, a, people) });
  }
  ranked.sort((x, y) => y.score - x.score);

  const picked = pickWithExploration(ranked, DAILY_ACTIVITIES, mulberry32(seed));
  const topCut = picked.length - Math.round(picked.length * 0.2);
  const top = new Set(ranked.slice(0, topCut));

  const cards = picked
    .map(({ a, people, score, components }, i): ActivityCard => {
      const t = getTemplate(a.templateKey);
      return {
        id: a.id,
        title: a.title ?? t.title_ro,
        description: t.description_ro,
        when: formatSlotRo(a.startsAt),
        placeName: a.placeName,
        distanceKm: a.distanceKm,
        capacity: a.capacity,
        minParticipants: a.minParticipants,
        womenOnly: Boolean(a.womenOnly),
        participants: people.map((p) => participantView(viewer, p)),
        reasons: reasonsFor(viewer, a, people),
        score,
        components,
        exploration: ranked.length > DAILY_ACTIVITIES && !top.has(picked[i]),
      };
    })
    .sort((x, y) => y.score - x.score);

  return { cards, hidden };
}
