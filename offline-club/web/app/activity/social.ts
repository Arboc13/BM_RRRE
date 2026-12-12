/**
 * Pure helpers for friends and activity invites (migration 0011): friendship state between two
 * people, incoming requests, who can be invited and which invites still matter. No React, no Supabase.
 */
import { seatsLeft, type ActivityCard } from "@/lib/activities";

export type RequestStatus = "pending" | "accepted" | "declined";

/** A row of public.friend_requests (visible to sender and recipient). */
export interface FriendRequestRow {
  id: string;
  from_user: string;
  to_user: string;
  status: RequestStatus;
  created_at: string;
}

/** A row of public.activity_invites (visible to inviter and invitee). */
export interface InviteRow {
  id: string;
  activity_id: string;
  from_user: string;
  to_user: string;
  status: RequestStatus;
  created_at: string;
}

/** A friend as shown in lists (from public_profiles). */
export interface Friend {
  id: string;
  display_name: string;
  gender: string | null;
}

export type Friendship =
  | { state: "none" }
  | { state: "friends" }
  /** My request is waiting (or was declined: the decline is never revealed to the sender). */
  | { state: "outgoing" }
  | { state: "incoming"; requestId: string };

/** Friendship between me and `other`, from the friend_requests rows I can see. */
export function friendshipWith(rows: FriendRequestRow[], me: string, other: string): Friendship {
  const between = rows.filter(
    (r) => (r.from_user === me && r.to_user === other) || (r.from_user === other && r.to_user === me),
  );
  if (between.some((r) => r.status === "accepted")) return { state: "friends" };
  const incoming = between.find((r) => r.from_user === other && r.status === "pending");
  if (incoming) return { state: "incoming", requestId: incoming.id };
  if (between.some((r) => r.from_user === me && r.status !== "accepted")) return { state: "outgoing" };
  return { state: "none" };
}

/** Ids of my accepted friends. */
export function friendIds(rows: FriendRequestRow[], me: string): Set<string> {
  const ids = new Set<string>();
  for (const r of rows) {
    if (r.status !== "accepted") continue;
    if (r.from_user === me) ids.add(r.to_user);
    else if (r.to_user === me) ids.add(r.from_user);
  }
  return ids;
}

/** Pending requests sent to me, newest first, without people who are already my friends. */
export function incomingRequests(rows: FriendRequestRow[], me: string): FriendRequestRow[] {
  const friends = friendIds(rows, me);
  return rows
    .filter((r) => r.to_user === me && r.status === "pending" && !friends.has(r.from_user))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** Whether I can invite friends to this activity now: joined, upcoming, open/confirmed, seats left. */
export function canInviteTo(
  card: Pick<ActivityCard, "i_joined" | "status" | "starts_at" | "max_participants" | "joined_count">,
  now: Date,
): boolean {
  return (
    card.i_joined &&
    (card.status === "open" || card.status === "confirmed") &&
    new Date(card.starts_at).getTime() > now.getTime() &&
    seatsLeft(card) > 0
  );
}

/**
 * invitable   can be invited now
 * sent        I invited them (pending or declined: a decline is not revealed)
 * joined      already takes part
 * not_allowed the activity is women-only and the friend is not a woman
 */
export type InviteState = "invitable" | "sent" | "joined" | "not_allowed";

export interface InviteListRow {
  friend: Friend;
  state: InviteState;
}

/** My friends with their invite state for this activity, sorted by name. */
export function inviteRows(
  friends: Friend[],
  card: Pick<ActivityCard, "women_only" | "participants">,
  sent: InviteRow[],
  me: string,
): InviteListRow[] {
  const joined = new Set(card.participants.map((p) => p.id));
  const invited = new Set(sent.filter((i) => i.from_user === me).map((i) => i.to_user));
  return friends
    .map((friend): InviteListRow => {
      if (joined.has(friend.id)) return { friend, state: "joined" };
      if (invited.has(friend.id)) return { friend, state: "sent" };
      if (card.women_only && friend.gender !== "F") return { friend, state: "not_allowed" };
      return { friend, state: "invitable" };
    })
    .sort((a, b) => a.friend.display_name.localeCompare(b.friend.display_name, "ro"));
}

export interface PendingInvite {
  /** Newest pending invite for the activity (any of them joins the same activity). */
  inviteId: string;
  card: ActivityCard;
  /** Who invited me, newest first. */
  fromUserIds: string[];
}

/**
 * Pending invites to me for activities I can still join (not joined yet, upcoming, seats left),
 * grouped by activity, soonest activity first. Invites for activities I can no longer see are dropped.
 */
export function pendingInvitesForMe(
  rows: InviteRow[],
  cards: Map<string, ActivityCard>,
  me: string,
  now: Date,
): PendingInvite[] {
  const byActivity = new Map<string, InviteRow[]>();
  for (const r of rows) {
    if (r.to_user !== me || r.status !== "pending") continue;
    const card = cards.get(r.activity_id);
    if (!card || card.i_joined || !canInviteTo({ ...card, i_joined: true }, now)) continue;
    byActivity.set(r.activity_id, [...(byActivity.get(r.activity_id) ?? []), r]);
  }
  return [...byActivity.entries()]
    .map(([activityId, invites]) => {
      const sorted = [...invites].sort((a, b) => b.created_at.localeCompare(a.created_at));
      return {
        inviteId: sorted[0].id,
        card: cards.get(activityId) as ActivityCard,
        fromUserIds: [...new Set(sorted.map((i) => i.from_user))],
      };
    })
    .sort((a, b) => new Date(a.card.starts_at).getTime() - new Date(b.card.starts_at).getTime());
}
