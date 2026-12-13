/** Builds Ana's daily feed for the /demo page from the fake data, using the real modules. */
import {
  EXPLORATION_SHARE,
  groupPool,
  isEligibleCandidate,
  isEligibleGroup,
  mulberry32,
  rankCandidates,
  rankGroups,
  selectDailySuggestions,
  sharedTemptationWindow,
  type Components,
  type HourlyProfile,
  type Scored,
  type SocialStyle,
  type UserProfile,
} from '@/lib/scoring';
import { proposeActivity, sharedCategories, type Proposal } from '@/lib/templates';
import { TRUST_LEVEL_LABELS, trustLevel } from '@/lib/trust';
import { ANA, APP_LABELS, GROUPS, PEOPLE, type DemoGroup, type DemoPerson } from './data';

/** Fixed "today" so the page renders the same on server and client (Saturday 12 Dec 2026, 12:00). */
export const DEMO_NOW = new Date(2026, 11, 12, 12, 0, 0);

export interface FeedCard {
  id: string;
  kind: 'person' | 'group';
  name: string;
  subtitle: string;
  score: number;
  components: Components;
  trustLabel: string;
  distanceKm: number;
  sharedHobbies: string[];
  habit: string | null;
  proposal: Proposal;
  /** Picked by the 20% exploration share, not by top score. */
  exploration: boolean;
}

export interface DemoFeed {
  cards: FeedCard[];
  filteredOut: { name: string; reason: string }[];
  eligiblePeople: number;
  eligibleGroups: number;
}

const shared = (a: string[], b: string[]): string[] => a.filter((x) => b.includes(x));

function mergeUsage(profiles: (HourlyProfile | null)[]): HourlyProfile | null {
  const out: HourlyProfile = {};
  for (const p of profiles)
    for (const [app, row] of Object.entries(p ?? {})) {
      const acc = out[app] ?? new Array<number>(24).fill(0);
      row.forEach((v, h) => (acc[h] += v));
      out[app] = acc;
    }
  return Object.keys(out).length ? out : null;
}

function partOfDay(hour: number): string {
  if (hour >= 5 && hour < 12) return 'dimineața';
  if (hour >= 12 && hour < 15) return 'la prânz';
  if (hour >= 15 && hour < 18) return 'după-amiaza';
  if (hour >= 18) return 'seara';
  return 'noaptea';
}

/** "Și el stă pe TikTok seara, 22–00": the app with the largest hourly overlap, at the shared window. */
export function sharedHabit(viewer: UserProfile, p: DemoPerson): string | null {
  if (!p.shareHabits || !viewer.usage || !p.usage) return null;
  let best: { app: string; overlap: number } | null = null;
  for (const app of Object.keys(viewer.usage)) {
    const a = viewer.usage[app];
    const b = p.usage[app];
    if (!b) continue;
    const overlap = a.reduce((s, v, h) => s + Math.min(v, b[h] ?? 0), 0);
    if (overlap > 0 && (!best || overlap > best.overlap)) best = { app, overlap };
  }
  if (!best) return null;
  const start = sharedTemptationWindow({ [best.app]: viewer.usage[best.app] }, { [best.app]: p.usage[best.app] });
  if (start === null) return null;
  const end = String((start + 2) % 24).padStart(2, '0');
  const pronoun = p.gender === 'female' ? 'ea' : 'el';
  return `Și ${pronoun} stă pe ${APP_LABELS[best.app] ?? best.app} ${partOfDay(start)}, ${start}–${end}`;
}

export function filterReason(viewer: UserProfile, p: DemoPerson): string {
  if (!p.faceVerified) return 'neverificat facial';
  if ((p.distanceKm ?? 0) > 20) return `la ${p.distanceKm} km (peste 20 km)`;
  if (p.relation?.blocked) return 'blocat';
  if (p.relation?.friend) return 'deja prieteni';
  if (p.relation?.declinedWithin30Days) return 'refuzat în ultimele 30 de zile';
  if (Math.abs(p.age - viewer.age) > (viewer.ageRange ?? 5) || p.age < 18) return `${p.age} ani (în afara intervalului de vârstă)`;
  if (shared(viewer.hobbies, p.hobbies).length === 0) return 'niciun hobby comun';
  return 'filtrul de gen';
}

/** Items pickWithExploration drew from the exploration pool of `pool` (the same ranked list selection used). */
function markExploration<T>(picked: Scored<T>[], pool: Scored<T>[]): Set<T> {
  if (pool.length <= picked.length) return new Set(); // everything was shown, nothing explored
  const topCut = picked.length - Math.round(picked.length * EXPLORATION_SHARE);
  const topItems = new Set(pool.slice(0, topCut).map((s) => s.item));
  return new Set(picked.filter((s) => !topItems.has(s.item)).map((s) => s.item));
}

export function buildDemoFeed(style: SocialStyle, seed: number, viewer: UserProfile = ANA): DemoFeed {
  const me = { ...viewer, socialStyle: style };
  const rankedPeople = rankCandidates(me, PEOPLE) as Scored<DemoPerson>[];
  const rankedGroups = rankGroups(me, GROUPS) as Scored<DemoGroup>[];
  const picked = selectDailySuggestions(rankedPeople, rankedGroups, style, mulberry32(seed));
  const exploredPeople = markExploration(picked.people, [...rankedPeople].sort((a, b) => b.score - a.score));
  const exploredGroups = markExploration(picked.groups, groupPool(rankedGroups, style));

  const base = (kind: 'person' | 'group', hobbies: string[], usage: HourlyProfile | null) =>
    proposeActivity({
      sharedHobbies: shared(me.hobbies, hobbies),
      sharedAppCategories: sharedCategories(Object.keys(me.usage ?? {}), Object.keys(usage ?? {})),
      socialStyle: style,
      kind,
      isFirstMeetingWithThisPerson: true,
      sharedTemptationStartHour: sharedTemptationWindow(me.usage, usage),
      now: DEMO_NOW,
    });

  const people: FeedCard[] = picked.people.map(({ item: p, components, score }) => ({
    id: p.id,
    kind: 'person',
    name: p.name,
    subtitle: `${p.age} ani`,
    score,
    components,
    trustLabel: TRUST_LEVEL_LABELS[trustLevel(p.trustScore)],
    distanceKm: p.distanceKm ?? 0,
    sharedHobbies: shared(me.hobbies, p.hobbies),
    habit: sharedHabit(me, p),
    proposal: base('person', p.hobbies, p.usage),
    exploration: exploredPeople.has(p),
  }));

  const groups: FeedCard[] = picked.groups.map(({ item: g, components, score }) => ({
    id: g.id,
    kind: 'group',
    name: g.name,
    subtitle: `${g.members.length}/${g.maxSize} membri${g.womenOnly ? ' · doar femei' : ''}${g.quiet ? ' · liniștit' : ''} · ${g.description}`,
    score,
    components,
    trustLabel: TRUST_LEVEL_LABELS[trustLevel(Math.round(components.I * 100))],
    distanceKm: g.distanceKm ?? 0,
    sharedHobbies: shared(me.hobbies, g.hobbies),
    habit: null,
    proposal: base('group', g.hobbies, mergeUsage(g.members.map((x) => x.usage))),
    exploration: exploredGroups.has(g),
  }));

  return {
    cards: [...people, ...groups].sort((a, b) => b.score - a.score),
    filteredOut: PEOPLE.filter((p) => !isEligibleCandidate(me, p)).map((p) => ({ name: p.name, reason: filterReason(me, p) })),
    eligiblePeople: rankedPeople.length,
    eligibleGroups: GROUPS.filter((g) => isEligibleGroup(me, g)).length,
  };
}
