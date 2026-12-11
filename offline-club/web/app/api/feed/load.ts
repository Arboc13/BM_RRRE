/**
 * Loads and maps everything the feed needs with the service-role client (bypasses RLS:
 * screen time and trust scores are private). Server-only.
 * Hackathon scale: loads all users/groups and scores them in memory.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { UserProfile } from '@/lib/scoring';
import type { FeedContext, GroupEntry, PersonEntry, SuggestionRow } from './cards';
import { mergeUsage } from './cards';
import {
  USAGE_WINDOW_DAYS,
  hobbyKey,
  isJoinable,
  isProfileComplete,
  relationsFor,
  summarizeUsage,
  toCandidate,
  toGroup,
  toUserProfile,
  topImpressionTags,
  verifiedPartners,
  type BlockRow,
  type FriendRequestRow,
  type GroupRow,
  type ImpressionRow,
  type ProfileRow,
  type ScreenTimeRow,
} from './map';
import { addDays, feedDay } from './time';

const PAGE = 1000;

const PROFILE_COLUMNS =
  'id, display_name, birth_date, gender, city, lat, lng, social_style, same_gender_only, age_range_years, share_habits, face_verified_at, trust_score, baseline_daily_minutes, suspended';

export const SUGGESTION_COLUMNS =
  'user_id, day, rank, kind, target_user_id, target_group_id, score, proposed_template_key';

interface QueryResult<T> {
  data: T[] | null;
  error: unknown;
}

/** PostgREST caps responses (1000 rows by default), so page through with range(). */
async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<QueryResult<T>>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) return out;
  }
}

async function one<T>(q: PromiseLike<{ data: T | null; error: unknown }>): Promise<T | null> {
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

async function verifiedPartnersOf(db: SupabaseClient, userId: string): Promise<Set<string>> {
  const mine = (await one(db.from('activity_participants').select('activity_id').eq('user_id', userId))) as
    | { activity_id: string }[]
    | null;
  const ids = (mine ?? []).map((r) => r.activity_id);
  if (!ids.length) return new Set();
  const verified = (await one(db.from('activities').select('id').in('id', ids).eq('status', 'verified'))) as
    | { id: string }[]
    | null;
  const verifiedIds = (verified ?? []).map((r) => r.id);
  if (!verifiedIds.length) return new Set();
  const rows = (await one(
    db.from('activity_participants').select('activity_id, user_id').in('activity_id', verifiedIds),
  )) as { activity_id: string; user_id: string }[] | null;
  return verifiedPartners(userId, rows ?? []);
}

export type LoadResult = FeedContext | 'incomplete' | 'suspended';

export async function loadFeedContext(db: SupabaseClient, userId: string, now: Date): Promise<LoadResult> {
  const day = feedDay(now);
  const from = addDays(day, -(USAGE_WINDOW_DAYS - 1));

  const [viewerRow, hobbies, userHobbies, profiles, groups, members, screenTime, requests, blocks, impressions, metWith] =
    await Promise.all([
      one(db.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle()) as Promise<ProfileRow | null>,
      one(db.from('hobbies').select('id, slug, name_ro')) as Promise<{ id: string; slug: string; name_ro: string }[] | null>,
      fetchAll<{ user_id: string; hobby_id: string }>((a, b) =>
        db.from('user_hobbies').select('user_id, hobby_id').order('user_id').order('hobby_id').range(a, b),
      ),
      fetchAll<ProfileRow>((a, b) =>
        db.from('profiles').select(PROFILE_COLUMNS).eq('suspended', false).order('id').range(a, b),
      ),
      fetchAll<Omit<GroupRow, 'hobby_slug' | 'member_ids'> & { hobby_id: string | null }>((a, b) =>
        db
          .from('groups')
          .select('id, name, description, hobby_id, max_size, women_only, quiet, city, lat, lng')
          .order('id')
          .range(a, b),
      ),
      fetchAll<{ group_id: string; user_id: string }>((a, b) =>
        db.from('group_members').select('group_id, user_id').order('group_id').order('user_id').range(a, b),
      ),
      fetchAll<ScreenTimeRow>((a, b) =>
        db
          .from('screen_time_hourly')
          .select('user_id, app_package, day, hour, minutes')
          .gte('day', from)
          .lte('day', day)
          .order('id')
          .range(a, b),
      ),
      one(
        db
          .from('friend_requests')
          .select('from_user, to_user, status, created_at, responded_at')
          .or(`from_user.eq.${userId},to_user.eq.${userId}`),
      ) as Promise<FriendRequestRow[] | null>,
      one(db.from('blocks').select('blocker, blocked').or(`blocker.eq.${userId},blocked.eq.${userId}`)) as Promise<
        BlockRow[] | null
      >,
      fetchAll<ImpressionRow>((a, b) => db.from('impressions').select('to_user, tags').order('id').range(a, b)),
      verifiedPartnersOf(db, userId),
    ]);

  const slugById = new Map((hobbies ?? []).map((h) => [h.id, h.slug]));
  const hobbyNames = new Map((hobbies ?? []).map((h) => [hobbyKey(h.slug), h.name_ro]));
  const hobbiesOf = new Map<string, string[]>();
  for (const uh of userHobbies) {
    const slug = slugById.get(uh.hobby_id);
    if (!slug) continue;
    hobbiesOf.set(uh.user_id, [...(hobbiesOf.get(uh.user_id) ?? []), slug]);
  }

  if (viewerRow?.suspended) return 'suspended';
  if (!isProfileComplete(viewerRow, hobbiesOf.get(userId) ?? [])) return 'incomplete';

  const usage = summarizeUsage(screenTime, day);
  const viewer = toUserProfile(viewerRow, hobbiesOf.get(userId) ?? [], usage.get(userId), day);
  const relations = relationsFor(userId, requests ?? [], blocks ?? [], now);

  const profilesById = new Map<string, UserProfile>();
  const people = new Map<string, PersonEntry>();
  for (const row of profiles) {
    if (row.id === userId || !row.birth_date) continue;
    const profile = toUserProfile(row, hobbiesOf.get(row.id) ?? [], usage.get(row.id), day);
    profilesById.set(row.id, profile);
    if (profile.faceVerified) {
      people.set(row.id, { row, candidate: toCandidate(profile, row, viewerRow, relations.get(row.id)) });
    }
  }

  const membersOf = new Map<string, string[]>();
  for (const m of members) membersOf.set(m.group_id, [...(membersOf.get(m.group_id) ?? []), m.user_id]);
  const groupEntries = new Map<string, GroupEntry>();
  for (const g of groups) {
    const row: GroupRow = {
      ...g,
      hobby_slug: g.hobby_id ? (slugById.get(g.hobby_id) ?? null) : null,
      member_ids: membersOf.get(g.id) ?? [],
    };
    if (!isJoinable(row, userId)) continue;
    const group = toGroup(row, profilesById, viewerRow);
    groupEntries.set(row.id, {
      row,
      group,
      usage: mergeUsage(row.member_ids.map((id) => profilesById.get(id)?.usage ?? null)),
    });
  }

  return {
    now,
    day,
    viewerRow,
    viewer,
    people,
    groups: groupEntries,
    hobbyNames,
    impressions: topImpressionTags(impressions),
    metWith,
  };
}

export async function loadSuggestionRows(db: SupabaseClient, userId: string, day: string): Promise<SuggestionRow[]> {
  const rows = (await one(
    db.from('daily_suggestions').select(SUGGESTION_COLUMNS).eq('user_id', userId).eq('day', day).order('rank'),
  )) as SuggestionRow[] | null;
  return rows ?? [];
}
