/**
 * Pure feed assembly: picks today's suggestions and turns them into cards.
 * The response never contains screen-time numbers, exact coordinates or the raw trust score.
 */
import {
  mulberry32,
  rankCandidates,
  rankGroups,
  scoreCandidate,
  scoreGroup,
  selectDailySuggestions,
  sharedTemptationWindow,
  type Candidate,
  type Components,
  type Group,
  type HourlyProfile,
  type UserProfile,
} from '@/lib/scoring';
import { formatSlotRo, getTemplate, proposeActivity, sharedCategories, type Proposal } from '@/lib/templates';
import { TRUST_LEVEL_LABELS, impressionTagLabel, isImpressionTagKey, trustLevel } from '@/lib/trust';
import type { GroupRow, ProfileRow } from './map';
import { bucharestClock, hashSeed } from './time';

export type CardKind = 'person' | 'group';

export interface FeedProposal {
  templateKey: string;
  title: string;
  description: string;
  pitchRo: string;
  /** ISO instant. */
  startsAt: string;
  format: 'in-person' | 'online';
  suggestedKind: CardKind;
  publicPlaceOnly: boolean;
  lateNightRestricted: boolean;
  maxGroupSize: number | null;
  /** Set when a person card was moved earlier to avoid the after-22:00 rule. */
  note: string | null;
}

export interface FeedCard {
  rank: number;
  kind: CardKind;
  score: number;
  targetUserId?: string;
  groupId?: string;
  name: string;
  subtitle: string;
  /** Romanian trust level label (never the number). */
  trustLevel: string;
  /** Whole km, at least 1. Never exact coordinates. */
  distanceKm: number;
  /** Romanian hobby names. */
  sharedHobbies: string[];
  /** Romanian labels of the most frequent impression tags. */
  topImpressionTags: string[];
  /** Shared phone habit, only if both users opted in (share_habits). */
  habit: string | null;
  proposal: FeedProposal;
}

export interface FeedResponse {
  day: string;
  cards: FeedCard[];
  done: false;
}

export interface PersonEntry {
  row: ProfileRow;
  candidate: Candidate;
}

export interface GroupEntry {
  row: GroupRow;
  group: Group;
  /** Merged usage of the members, used only for the proposed time. */
  usage: HourlyProfile | null;
}

/** Everything the feed needs, already mapped. Built by load.ts. */
export interface FeedContext {
  now: Date;
  day: string;
  viewerRow: ProfileRow;
  viewer: UserProfile;
  people: Map<string, PersonEntry>;
  groups: Map<string, GroupEntry>;
  /** Hobby key -> Romanian name. */
  hobbyNames: Map<string, string>;
  /** User id -> top impression tag keys. */
  impressions: Map<string, string[]>;
  /** Users the viewer already had a verified activity with. */
  metWith: Set<string>;
}

export interface Pick {
  kind: CardKind;
  id: string;
  score: number;
  /** Exact H/T/P/I/D: internal only (trust level), never sent to clients. */
  components: Components;
  /** Template stored in daily_suggestions; kept when the feed is re-read. */
  templateKey?: string | null;
}

/** Row shape of daily_suggestions as written by the feed. */
export interface SuggestionRow {
  user_id: string;
  day: string;
  rank: number;
  kind: CardKind;
  target_user_id: string | null;
  target_group_id: string | null;
  score: number;
  proposed_template_key: string | null;
}

const APP_LABELS: Record<string, string> = {
  'com.zhiliaoapp.musically': 'TikTok',
  'com.ss.android.ugc.trill': 'TikTok',
  'com.instagram.android': 'Instagram',
  'com.google.android.youtube': 'YouTube',
  'com.facebook.katana': 'Facebook',
  'com.snapchat.android': 'Snapchat',
  'com.netflix.mediaclient': 'Netflix',
  'com.spotify.music': 'Spotify',
  'com.duolingo': 'Duolingo',
  'com.strava': 'Strava',
  'com.pinterest': 'Pinterest',
  'com.roblox.client': 'Roblox',
  'com.chess': 'Chess.com',
  'tv.twitch.android.app': 'Twitch',
  'com.reddit.frontpage': 'Reddit',
  'com.whatsapp': 'WhatsApp',
};

export const appLabel = (pkg: string): string => APP_LABELS[pkg.toLowerCase()] ?? pkg.split('.').pop() ?? pkg;

const round4 = (x: number) => Math.round(x * 10000) / 10000;
const shared = (a: string[], b: string[]): string[] => a.filter((x) => b.includes(x));

function partOfDay(hour: number): string {
  if (hour >= 5 && hour < 12) return 'dimineața';
  if (hour >= 12 && hour < 15) return 'la prânz';
  if (hour >= 15 && hour < 18) return 'după-amiaza';
  if (hour >= 18) return 'seara';
  return 'noaptea';
}

/**
 * "Și el stă pe TikTok seara, 22–00": the app both use most at the same hours, at their shared
 * window. Only when both opted in to share habits; no minutes are ever mentioned.
 */
export function sharedHabit(
  viewer: { usage: HourlyProfile | null; shareHabits: boolean },
  other: { usage: HourlyProfile | null; shareHabits: boolean; gender: UserProfile['gender'] },
): string | null {
  if (!viewer.shareHabits || !other.shareHabits || !viewer.usage || !other.usage) return null;
  let best: { app: string; overlap: number } | null = null;
  for (const [app, a] of Object.entries(viewer.usage)) {
    const b = other.usage[app];
    if (!b) continue;
    const overlap = a.reduce((s, v, h) => s + Math.min(v, b[h] ?? 0), 0);
    if (overlap > 0 && (!best || overlap > best.overlap)) best = { app, overlap };
  }
  if (!best) return null;
  const start = sharedTemptationWindow({ [best.app]: viewer.usage[best.app] }, { [best.app]: other.usage[best.app] });
  if (start === null) return null;
  const end = String((start + 2) % 24).padStart(2, '0');
  const pronoun = other.gender === 'female' ? 'ea' : 'el';
  return `Și ${pronoun} stă pe ${appLabel(best.app)} ${partOfDay(start)}, ${start}–${end}`;
}

/** Sum of the members' hourly profiles (only the shape matters for the shared window). */
export function mergeUsage(profiles: (HourlyProfile | null)[]): HourlyProfile | null {
  const out: HourlyProfile = {};
  for (const p of profiles)
    for (const [app, row] of Object.entries(p ?? {})) {
      const acc = out[app] ?? new Array<number>(24).fill(0);
      row.forEach((v, h) => (acc[h] += v));
      out[app] = acc;
    }
  return Object.keys(out).length ? out : null;
}

/** Seed for the day's exploration picks: same user + same day = same feed. */
export const daySeed = (userId: string, day: string): number => hashSeed(`${userId}:${day}`);

/** Step 1-3 of the algorithm: filter, score, select 10 with seeded 80/20 exploration. Sorted by score. */
export function selectPicks(ctx: FeedContext): Pick[] {
  const candidates = [...ctx.people.values()].map((p) => p.candidate);
  const groups = [...ctx.groups.values()].map((g) => g.group);
  const rankedPeople = rankCandidates(ctx.viewer, candidates);
  const rankedGroups = rankGroups(ctx.viewer, groups);
  const rng = mulberry32(daySeed(ctx.viewer.id, ctx.day));
  const picked = selectDailySuggestions(rankedPeople, rankedGroups, ctx.viewer.socialStyle ?? 'middle', rng);
  return [
    ...picked.people.map((s): Pick => ({ kind: 'person', id: s.item.id, score: s.score, components: s.components })),
    ...picked.groups.map((s): Pick => ({ kind: 'group', id: s.item.id, score: s.score, components: s.components })),
  ].sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

/** Picks back from stored rows (rank order). Targets that vanished or got blocked are dropped. */
export function picksFromRows(ctx: FeedContext, rows: SuggestionRow[]): Pick[] {
  const out: Pick[] = [];
  for (const r of [...rows].sort((a, b) => a.rank - b.rank)) {
    if (r.kind === 'person' && r.target_user_id) {
      const p = ctx.people.get(r.target_user_id);
      if (!p || p.candidate.relation?.blocked) continue;
      const { components } = scoreCandidate(ctx.viewer, p.candidate);
      out.push({ kind: 'person', id: p.row.id, score: Number(r.score), components, templateKey: r.proposed_template_key });
    } else if (r.kind === 'group' && r.target_group_id) {
      const g = ctx.groups.get(r.target_group_id);
      if (!g) continue;
      const { components } = scoreGroup(ctx.viewer, g.group);
      out.push({ kind: 'group', id: g.row.id, score: Number(r.score), components, templateKey: r.proposed_template_key });
    }
  }
  return out;
}

/** Last start hour before the late-night rule (>= 22:00 with someone new: group/online only). */
export const LAST_PERSON_SLOT_HOUR = 21;
export const MOVED_EARLIER_NOTE = 'Mutat la 21:00: după 22:00, cu cineva nou, propunem doar activități de grup sau online.';

function toFeedProposal(
  p: Proposal,
  storedKey: string | null | undefined,
  toInstant: (d: Date) => Date,
  note: string | null = null,
): FeedProposal {
  let template = p.template;
  let pitchRo = p.pitchRo;
  if (storedKey && storedKey !== template.key) {
    // Keep the activity that was shown earlier today, with today's time.
    try {
      template = getTemplate(storedKey);
      pitchRo = `${template.title_ro}, ${formatSlotRo(p.startsAt)}`;
    } catch {
      // Unknown key (catalog changed): keep the fresh proposal.
    }
  }
  return {
    templateKey: template.key,
    title: template.title_ro,
    description: template.description_ro,
    pitchRo,
    startsAt: toInstant(p.startsAt).toISOString(),
    format: p.format,
    suggestedKind: p.suggestedKind,
    publicPlaceOnly: p.publicPlaceOnly,
    lateNightRestricted: p.lateNightRestricted,
    maxGroupSize: p.maxGroupSize,
    note,
  };
}

const displayKm = (km: number | undefined) => Math.max(1, Math.round(km ?? 0));

/** Builds the card for one pick, or null if the target is no longer in the context. */
export function buildCard(ctx: FeedContext, pick: Pick, rank: number): FeedCard | null {
  const { viewer } = ctx;
  const clock = bucharestClock(ctx.now);
  const style = viewer.socialStyle ?? 'middle';
  const hobbyLabel = (k: string) => ctx.hobbyNames.get(k) ?? k;
  const propose = (
    kind: CardKind,
    hobbies: string[],
    usage: HourlyProfile | null,
    firstMeeting: boolean,
    hour: number | null = sharedTemptationWindow(viewer.usage, usage),
  ) =>
    proposeActivity({
      sharedHobbies: shared(viewer.hobbies, hobbies),
      sharedAppCategories: sharedCategories(Object.keys(viewer.usage ?? {}), Object.keys(usage ?? {})),
      socialStyle: style,
      kind,
      isFirstMeetingWithThisPerson: firstMeeting,
      sharedTemptationStartHour: hour,
      now: clock.local,
    });
  const base = { rank, kind: pick.kind, score: round4(pick.score) };

  if (pick.kind === 'person') {
    const entry = ctx.people.get(pick.id);
    if (!entry) return null;
    const { row, candidate: c } = entry;
    const firstMeeting = !ctx.metWith.has(c.id);
    let proposal = propose('person', c.hobbies, c.usage, firstMeeting);
    let note: string | null = null;
    if (proposal.lateNightRestricted) {
      // POST /api/activity (OC11) refuses 1:1 first meetings after 22:00 unless online-friendly,
      // so a person card moves to the last slot before the late-night rule instead.
      proposal = propose('person', c.hobbies, c.usage, firstMeeting, LAST_PERSON_SLOT_HOUR);
      note = MOVED_EARLIER_NOTE;
    }
    return {
      ...base,
      targetUserId: c.id,
      name: row.display_name,
      subtitle: [`${c.age} ani`, row.city].filter(Boolean).join(' · '),
      trustLevel: TRUST_LEVEL_LABELS[trustLevel(c.trustScore)],
      distanceKm: displayKm(c.distanceKm),
      sharedHobbies: shared(viewer.hobbies, c.hobbies).map(hobbyLabel),
      topImpressionTags: (ctx.impressions.get(c.id) ?? []).filter(isImpressionTagKey).map(impressionTagLabel),
      habit: sharedHabit(
        { usage: viewer.usage, shareHabits: ctx.viewerRow.share_habits },
        { usage: c.usage, shareHabits: row.share_habits, gender: c.gender },
      ),
      proposal: toFeedProposal(proposal, pick.templateKey, clock.toInstant, note),
    };
  }

  const entry = ctx.groups.get(pick.id);
  if (!entry) return null;
  const { row, group: g } = entry;
  const members = row.member_ids.length;
  const proposal = propose('group', g.hobbies, entry.usage, true);
  return {
    ...base,
    groupId: g.id,
    name: row.name,
    subtitle: [`${members}/${g.maxSize} membri`, g.womenOnly && 'doar femei', g.quiet && 'liniștit'].filter(Boolean).join(' · '),
    trustLevel: TRUST_LEVEL_LABELS[trustLevel(Math.round(pick.components.I * 100))],
    distanceKm: displayKm(g.distanceKm),
    sharedHobbies: shared(viewer.hobbies, g.hobbies).map(hobbyLabel),
    topImpressionTags: [],
    habit: null,
    proposal: toFeedProposal(proposal, pick.templateKey, clock.toInstant),
  };
}

/** Cards in rank order (1..n), skipping picks whose target disappeared. */
export function buildCards(ctx: FeedContext, picks: Pick[]): FeedCard[] {
  const cards: FeedCard[] = [];
  for (const pick of picks) {
    const card = buildCard(ctx, pick, cards.length + 1);
    if (card) cards.push(card);
  }
  return cards;
}

export function toSuggestionRows(userId: string, day: string, cards: FeedCard[]): SuggestionRow[] {
  return cards.map((c) => ({
    user_id: userId,
    day,
    rank: c.rank,
    kind: c.kind,
    target_user_id: c.kind === 'person' ? (c.targetUserId ?? null) : null,
    target_group_id: c.kind === 'group' ? (c.groupId ?? null) : null,
    score: c.score,
    proposed_template_key: c.proposal.templateKey,
  }));
}
