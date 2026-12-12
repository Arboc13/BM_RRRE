/**
 * Browser-side reads and writes for friends and activity invites, all with the user's own session
 * (RLS on friend_requests; activity_invites through the 0011 RPCs). No service role anywhere.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActivityCard } from "@/lib/activities";
import { friendIds, type Friend, type FriendRequestRow, type InviteRow } from "./social";

/** Error with a Romanian message that can be shown as is. */
export class SocialError extends Error {}

function rpcError(error: { code?: string; message?: string }, fallback: string): SocialError {
  // P0001 = raise exception in our functions, already in Romanian.
  return new SocialError(error.code === "P0001" && error.message ? error.message : fallback);
}

/** Every friend request I sent or received. */
export async function loadFriendRequests(supabase: SupabaseClient): Promise<FriendRequestRow[]> {
  const { data, error } = await supabase
    .from("friend_requests")
    .select("id, from_user, to_user, status, created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as FriendRequestRow[];
}

/** Names (and gender, for women-only activities) from public_profiles; blocked users are hidden there. */
export async function loadPeople(supabase: SupabaseClient, ids: string[]): Promise<Map<string, Friend>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();
  const { data, error } = await supabase.from("public_profiles").select("id, display_name, gender").in("id", unique);
  if (error) throw error;
  return new Map(((data ?? []) as Friend[]).map((p) => [p.id, p]));
}

/** My accepted friends, with names. */
export async function loadFriends(supabase: SupabaseClient, me: string): Promise<Friend[]> {
  const ids = [...friendIds(await loadFriendRequests(supabase), me)];
  return [...(await loadPeople(supabase, ids)).values()];
}

/** Sends a friend request (allowed only after a verified activity together, see RLS). */
export async function sendFriendRequest(supabase: SupabaseClient, to: string) {
  return supabase.from("friend_requests").insert({ to_user: to });
}

/** Accepts or declines a request sent to me. */
export async function answerFriendRequest(supabase: SupabaseClient, id: string, accept: boolean): Promise<void> {
  const { data, error } = await supabase
    .from("friend_requests")
    .update({ status: accept ? "accepted" : "declined" })
    .eq("id", id)
    .select("id");
  if (error) throw new SocialError("Nu am putut răspunde la cerere. Încearcă din nou.");
  if (!data || data.length === 0) throw new SocialError("Cererea nu mai există.");
}

/** Invites I sent for one activity. */
export async function loadSentInvites(supabase: SupabaseClient, activityId: string, me: string): Promise<InviteRow[]> {
  const { data, error } = await supabase
    .from("activity_invites")
    .select("id, activity_id, from_user, to_user, status, created_at")
    .eq("activity_id", activityId)
    .eq("from_user", me);
  if (error) throw error;
  return (data ?? []) as InviteRow[];
}

/** Pending invites sent to me, with the activity cards I can see. */
export async function loadMyInvites(
  supabase: SupabaseClient,
  me: string,
): Promise<{ invites: InviteRow[]; cards: Map<string, ActivityCard> }> {
  const { data, error } = await supabase
    .from("activity_invites")
    .select("id, activity_id, from_user, to_user, status, created_at")
    .eq("to_user", me)
    .eq("status", "pending");
  if (error) throw error;
  const invites = (data ?? []) as InviteRow[];
  const ids = [...new Set(invites.map((i) => i.activity_id))];
  if (ids.length === 0) return { invites, cards: new Map() };
  const cards = await supabase.from("activity_cards").select("*").in("id", ids);
  if (cards.error) throw cards.error;
  return { invites, cards: new Map(((cards.data ?? []) as ActivityCard[]).map((c) => [c.id, c])) };
}

export async function inviteFriend(supabase: SupabaseClient, activityId: string, friendId: string): Promise<void> {
  const { error } = await supabase.rpc("invite_to_activity", { p_activity: activityId, p_friend: friendId });
  if (error) throw rpcError(error, "Nu am putut trimite invitația. Încearcă din nou.");
}

/** Accept joins the activity (same rules as join_activity) and returns its status; decline returns "declined". */
export async function respondInvite(supabase: SupabaseClient, inviteId: string, accept: boolean): Promise<string> {
  const { data, error } = await supabase.rpc("respond_invite", { p_invite: inviteId, p_accept: accept });
  if (error) throw rpcError(error, "Nu am putut răspunde la invitație. Încearcă din nou.");
  return String(data);
}
