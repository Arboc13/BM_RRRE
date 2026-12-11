/**
 * Server-side queries shared by the activity route handlers. Every query runs on the
 * caller's RLS-scoped client (no service role needed: the RLS policies already allow
 * exactly what the activity flow needs, see supabase/migrations/*_rls.sql).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActivityKind, ActivityStatus, ViewerContext } from "./activity";

export const ACTIVITY_COLUMNS =
  "id, title, template_key, starts_at, place_name, is_public_place, group_id, created_by, status, chat_closes_at";

/** Never select * here: confirm_code is hidden by column grants and would make the query fail. */
export const PARTICIPANT_COLUMNS = "activity_id, user_id, confirmed_at, no_show, joined_at";

export interface ActivityRow {
  id: string;
  title: string;
  template_key: string | null;
  starts_at: string;
  place_name: string | null;
  is_public_place: boolean;
  group_id: string | null;
  created_by: string;
  status: ActivityStatus;
  chat_closes_at: string | null;
}

export interface ParticipantRow {
  activity_id: string;
  user_id: string;
  confirmed_at: string | null;
  no_show: boolean;
  joined_at: string;
}

export const kindOf = (a: Pick<ActivityRow, "group_id">): ActivityKind => (a.group_id ? "group" : "person");

export interface PublicProfile {
  id: string;
  display_name: string;
  trust_level: string | null;
}

/** Public profiles by id. Suspended or blocked users are missing from the map (the view hides them). */
export async function loadPublicProfiles(client: SupabaseClient, ids: string[]): Promise<Map<string, PublicProfile>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();
  const { data, error } = await client.from("public_profiles").select("id, display_name, trust_level").in("id", unique);
  if (error) throw error;
  return new Map((data as PublicProfile[]).map((p) => [p.id, p]));
}

export const UNKNOWN_NAME = "Utilizator indisponibil";

/** True unless `me` and `other` already took part in a verified activity together. */
export async function isFirstMeeting(client: SupabaseClient, me: string, other: string): Promise<boolean> {
  const mine = await client.from("activity_participants").select("activity_id").eq("user_id", me);
  if (mine.error) throw mine.error;
  const ids = (mine.data as { activity_id: string }[]).map((r) => r.activity_id);
  if (ids.length === 0) return true;

  const verified = await client.from("activities").select("id").in("id", ids).eq("status", "verified");
  if (verified.error) throw verified.error;
  const verifiedIds = (verified.data as { id: string }[]).map((r) => r.id);
  if (verifiedIds.length === 0) return true;

  const together = await client
    .from("activity_participants")
    .select("activity_id")
    .in("activity_id", verifiedIds)
    .eq("user_id", other)
    .limit(1);
  if (together.error) throw together.error;
  return together.data.length === 0;
}

export interface LoadedActivity {
  activity: ActivityRow;
  participants: ParticipantRow[];
  viewer: ViewerContext & { confirmed: boolean };
}

/** Loads an activity as seen by `me`; null when it doesn't exist or RLS hides it. */
export async function loadActivityForViewer(
  client: SupabaseClient,
  me: string,
  activityId: string,
): Promise<LoadedActivity | null> {
  const { data: activity, error } = await client
    .from("activities")
    .select(ACTIVITY_COLUMNS)
    .eq("id", activityId)
    .maybeSingle<ActivityRow>();
  if (error) throw error;
  if (!activity) return null;

  const parts = await client
    .from("activity_participants")
    .select(PARTICIPANT_COLUMNS)
    .eq("activity_id", activityId)
    .order("joined_at");
  if (parts.error) throw parts.error;
  const participants = parts.data as ParticipantRow[];
  const mine = participants.find((p) => p.user_id === me);

  let isGroupMember = false;
  if (activity.group_id) {
    const member = await client
      .from("group_members")
      .select("user_id")
      .eq("group_id", activity.group_id)
      .eq("user_id", me)
      .maybeSingle();
    if (member.error) throw member.error;
    isGroupMember = member.data !== null;
  }

  return {
    activity,
    participants,
    viewer: {
      status: activity.status,
      kind: kindOf(activity),
      isCreator: activity.created_by === me,
      isParticipant: Boolean(mine),
      isGroupMember,
      confirmed: Boolean(mine?.confirmed_at),
    },
  };
}
