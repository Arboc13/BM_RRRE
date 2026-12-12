/** Friends, extra badges and display helpers for the profile pages. */
import { IMPRESSION_TAGS, impressionTagLabel, type Badge, type ImpressionTagKey } from "@/lib/trust";

export interface FriendRequestRow {
  from_user: string;
  to_user: string;
  status: string;
}

/** The other person of every accepted friend request, once, in first-seen order. */
export function friendIds(rows: readonly FriendRequestRow[], me: string): string[] {
  const ids = new Set<string>();
  for (const r of rows) {
    if (r.status !== "accepted") continue;
    if (r.from_user === me) ids.add(r.to_user);
    else if (r.to_user === me) ids.add(r.from_user);
  }
  return [...ids];
}

/** Badges only you see (they are about your own numbers). */
export function extraBadges({ friendsCount, minutesWon }: { friendsCount: number; minutesWon: number }): Badge[] {
  const badges: Badge[] = [];
  if (friendsCount >= 1) badges.push({ key: "first_friend", label: "Primul prieten" });
  if (minutesWon >= 300) badges.push({ key: "hours_5", label: "5 ore câștigate offline" });
  return badges;
}

export const SOCIAL_STYLE_LABELS: Record<string, string> = {
  introvert: "Introvertit(ă)",
  middle: "Undeva la mijloc",
  extrovert: "Extrovertit(ă)",
};

export interface TagCount {
  key: ImpressionTagKey;
  label: string;
  count: number;
}

const TAG_ORDER = new Map<string, number>(IMPRESSION_TAGS.map((t, i) => [t.key, i]));

/** Received tags with a positive count, most frequent first (ties in IMPRESSION_TAGS order). */
export function topImpressionTags(counts: Partial<Record<ImpressionTagKey, number>>, limit = 6): TagCount[] {
  return IMPRESSION_TAGS.map((t) => ({ key: t.key, label: impressionTagLabel(t.key), count: counts[t.key] ?? 0 }))
    .filter((t) => t.count > 0)
    .sort((a, b) => b.count - a.count || (TAG_ORDER.get(a.key) ?? 0) - (TAG_ORDER.get(b.key) ?? 0))
    .slice(0, limit);
}

export interface HobbyRow {
  user_id: string;
  hobby_id: string;
  name: string;
}

/** Hobby names of `targetId`; when the viewer is someone else, only the ones they share. */
export function profileHobbies(rows: readonly HobbyRow[], targetId: string, viewerId: string): string[] {
  const target = rows.filter((r) => r.user_id === targetId);
  if (targetId === viewerId) return target.map((r) => r.name).sort((a, b) => a.localeCompare(b, "ro"));
  const mine = new Set(rows.filter((r) => r.user_id === viewerId).map((r) => r.hobby_id));
  return target
    .filter((r) => mine.has(r.hobby_id))
    .map((r) => r.name)
    .sort((a, b) => a.localeCompare(b, "ro"));
}
