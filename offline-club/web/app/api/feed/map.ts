/**
 * Pure mapping from Supabase rows to the lib/scoring input types. No I/O here, so it is unit-tested.
 * Screen-time data stays inside these server-side structures and never reaches the response.
 */
import { distanceKm, TOP_APPS, type Candidate, type Gender, type Group, type HourlyProfile, type LatLng, type Relation, type SocialStyle, type UserProfile } from '@/lib/scoring';
import { normalizeHobby } from '@/lib/templates';
import { addDays, ageOn } from './time';

export const USAGE_WINDOW_DAYS = 7;
export const DECLINE_COOLDOWN_DAYS = 30;
/** Used only when coordinates are missing but both sides gave the same city. */
export const SAME_CITY_FALLBACK_KM = 5;

export interface ProfileRow {
  id: string;
  display_name: string;
  birth_date: string | null;
  gender: 'M' | 'F' | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  social_style: SocialStyle;
  same_gender_only: boolean;
  age_range_years: number;
  share_habits: boolean;
  face_verified_at: string | null;
  trust_score: number;
  baseline_daily_minutes: number | null;
  suspended: boolean;
}

export interface ScreenTimeRow {
  user_id: string;
  app_package: string;
  day: string;
  hour: number;
  minutes: number;
}

export interface FriendRequestRow {
  from_user: string;
  to_user: string;
  status: 'pending' | 'accepted' | 'declined';
  created_at: string;
  responded_at: string | null;
}

export interface BlockRow {
  blocker: string;
  blocked: string;
}

export interface GroupRow {
  id: string;
  name: string;
  description: string | null;
  hobby_slug: string | null;
  max_size: number;
  women_only: boolean;
  quiet: boolean;
  city: string | null;
  lat: number | null;
  lng: number | null;
  member_ids: string[];
}

export interface ImpressionRow {
  to_user: string;
  tags: string[];
}

export interface UsageSummary {
  usage: HourlyProfile;
  /** Average total minutes per day over the days that have data. */
  dailyMinutesNow: number;
}

/** DB hobby slug ('board_games') to the key used by lib/scoring and lib/templates ('board games'). */
export const hobbyKey = (slug: string): string => normalizeHobby(slug.replace(/_/g, ' '));

export const mapGender = (g: ProfileRow['gender']): Gender => (g === 'M' ? 'male' : g === 'F' ? 'female' : 'other');

/** Same rule as onboarding (OC4): birth date, gender, city and at least one hobby. */
export const isProfileComplete = (row: ProfileRow | null, hobbies: string[]): row is ProfileRow =>
  !!row && !!row.birth_date && !!row.gender && !!row.city?.trim() && hobbies.length > 0;

/**
 * Hourly profile per user: average minutes per app per hour over the 7 days before today plus today
 * (the Android app uploads full past days; today may be partial),
 * divided by the number of days that actually have data, top 10 apps only.
 */
export function summarizeUsage(rows: ScreenTimeRow[], today: string): Map<string, UsageSummary> {
  const from = addDays(today, -USAGE_WINDOW_DAYS);
  const perUser = new Map<string, { days: Set<string>; apps: Map<string, number[]> }>();
  for (const r of rows) {
    const day = r.day.slice(0, 10);
    if (day < from || day > today || r.hour < 0 || r.hour > 23) continue;
    let u = perUser.get(r.user_id);
    if (!u) perUser.set(r.user_id, (u = { days: new Set(), apps: new Map() }));
    u.days.add(day);
    let hours = u.apps.get(r.app_package);
    if (!hours) u.apps.set(r.app_package, (hours = new Array<number>(24).fill(0)));
    hours[r.hour] += r.minutes;
  }
  const out = new Map<string, UsageSummary>();
  for (const [userId, { days, apps }] of perUser) {
    const n = days.size;
    const totals = [...apps.entries()].map(([app, hours]) => ({ app, hours, total: hours.reduce((s, v) => s + v, 0) }));
    const dailyMinutesNow = totals.reduce((s, t) => s + t.total, 0) / n;
    const usage: HourlyProfile = {};
    totals
      .filter((t) => t.total > 0)
      .sort((a, b) => b.total - a.total || a.app.localeCompare(b.app))
      .slice(0, TOP_APPS)
      .forEach((t) => (usage[t.app] = t.hours.map((v) => v / n)));
    out.set(userId, { usage, dailyMinutesNow });
  }
  return out;
}

const locationOf = (r: { lat: number | null; lng: number | null }): LatLng | undefined =>
  r.lat !== null && r.lng !== null ? { lat: r.lat, lng: r.lng } : undefined;

const sameCity = (a: string | null, b: string | null) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

/** Distance from the viewer, from coordinates, else a same-city fallback, else unknown (filtered out). */
export function distanceBetween(
  viewer: Pick<ProfileRow, 'lat' | 'lng' | 'city'>,
  target: { lat: number | null; lng: number | null; city: string | null },
): number | undefined {
  const a = locationOf(viewer);
  const b = locationOf(target);
  if (a && b) return distanceKm(a, b);
  if (sameCity(viewer.city, target.city)) return SAME_CITY_FALLBACK_KM;
  return undefined;
}

export function toUserProfile(row: ProfileRow, hobbies: string[], usage: UsageSummary | undefined, today: string): UserProfile {
  return {
    id: row.id,
    age: row.birth_date ? ageOn(row.birth_date, today) : 0,
    gender: mapGender(row.gender),
    location: locationOf(row),
    hobbies: [...new Set(hobbies.map(hobbyKey))],
    faceVerified: row.face_verified_at !== null,
    trustScore: row.trust_score,
    usage: usage && Object.keys(usage.usage).length ? usage.usage : null,
    dailyMinutesNow: usage ? usage.dailyMinutesNow : null,
    baselineDailyMinutes: row.baseline_daily_minutes,
    sameGenderOnly: row.same_gender_only,
    ageRange: row.age_range_years,
    socialStyle: row.social_style,
  };
}

/**
 * Relation of every other user to the viewer: accepted request in either direction = friend,
 * declined in the last 30 days (either direction), block in either direction.
 */
export function relationsFor(viewerId: string, requests: FriendRequestRow[], blocks: BlockRow[], now: Date): Map<string, Relation> {
  const out = new Map<string, Relation>();
  const rel = (id: string) => {
    let r = out.get(id);
    if (!r) out.set(id, (r = {}));
    return r;
  };
  const cutoff = now.getTime() - DECLINE_COOLDOWN_DAYS * 24 * 3600 * 1000;
  for (const fr of requests) {
    if (fr.from_user !== viewerId && fr.to_user !== viewerId) continue;
    const other = fr.from_user === viewerId ? fr.to_user : fr.from_user;
    if (fr.status === 'accepted') rel(other).friend = true;
    if (fr.status === 'declined' && Date.parse(fr.responded_at ?? fr.created_at) >= cutoff) rel(other).declinedWithin30Days = true;
  }
  for (const b of blocks) {
    if (b.blocker === viewerId) rel(b.blocked).blocked = true;
    else if (b.blocked === viewerId) rel(b.blocker).blocked = true;
  }
  return out;
}

export function toCandidate(profile: UserProfile, row: ProfileRow, viewerRow: ProfileRow, relation: Relation | undefined): Candidate {
  return { ...profile, distanceKm: distanceBetween(viewerRow, row), relation: relation ?? {} };
}

/** Group with its members' scoring data. Members without a known profile are skipped. */
export function toGroup(row: GroupRow, members: Map<string, UserProfile>, viewerRow: ProfileRow): Group {
  return {
    id: row.id,
    hobbies: row.hobby_slug ? [hobbyKey(row.hobby_slug)] : [],
    maxSize: row.max_size,
    quiet: row.quiet,
    womenOnly: row.women_only,
    location: locationOf(row),
    distanceKm: distanceBetween(viewerRow, row),
    members: row.member_ids
      .map((id) => members.get(id))
      .filter((m): m is UserProfile => !!m)
      .map(({ gender, usage, trustScore, dailyMinutesNow, baselineDailyMinutes }) => ({
        gender,
        usage,
        trustScore,
        dailyMinutesNow,
        baselineDailyMinutes,
      })),
  };
}

/** Groups the viewer could join: not already a member and not full. */
export const isJoinable = (row: GroupRow, viewerId: string): boolean =>
  !row.member_ids.includes(viewerId) && row.member_ids.length < row.max_size;

/** Most frequent impression tags per user (ties by key), at most `limit`. */
export function topImpressionTags(rows: ImpressionRow[], limit = 3): Map<string, string[]> {
  const counts = new Map<string, Map<string, number>>();
  for (const r of rows) {
    let c = counts.get(r.to_user);
    if (!c) counts.set(r.to_user, (c = new Map()));
    for (const tag of r.tags) c.set(tag, (c.get(tag) ?? 0) + 1);
  }
  const out = new Map<string, string[]>();
  for (const [user, c] of counts)
    out.set(
      user,
      [...c.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, limit)
        .map(([tag]) => tag),
    );
  return out;
}

/** Users the viewer already did a verified activity with, from participant rows of verified activities. */
export function verifiedPartners(viewerId: string, rows: { activity_id: string; user_id: string }[]): Set<string> {
  const mine = new Set(rows.filter((r) => r.user_id === viewerId).map((r) => r.activity_id));
  return new Set(rows.filter((r) => mine.has(r.activity_id) && r.user_id !== viewerId).map((r) => r.user_id));
}
