/** GET /api/activity/{id} -> ActivityDetailResponse */
import { badRequest, notFound, withUser } from "@/lib/api/http";
import { getTemplate } from "@/lib/templates";
import { acceptTransition, canConfirm, isPastActivity, isUuid, myStatus } from "../_lib/activity";
import { UNKNOWN_NAME, loadActivityForViewer, loadPublicProfiles } from "../_lib/db";
import type { ActivityDetailResponse } from "../_lib/types";

type Ctx = { params: Promise<{ id: string }> };

function templateDescription(key: string | null): string | null {
  if (!key) return null;
  try {
    return getTemplate(key).description_ro;
  } catch {
    return null;
  }
}

export const GET = withUser<Ctx>(async (_req, { user, client }, ctx) => {
  const { id } = await ctx.params;
  if (!isUuid(id)) return badRequest("Activitatea nu este validă.");

  const loaded = await loadActivityForViewer(client, user.id, id);
  if (!loaded) return notFound("Activitatea nu există sau nu ai acces la ea.");
  const { activity, participants, viewer } = loaded;

  const profiles = await loadPublicProfiles(
    client,
    participants.map((p) => p.user_id),
  );

  let groupName: string | null = null;
  if (activity.group_id) {
    const group = await client.from("groups").select("name").eq("id", activity.group_id).maybeSingle<{ name: string }>();
    if (group.error) throw group.error;
    groupName = group.data?.name ?? null;
  }

  let myCode: string | null = null;
  if (viewer.isParticipant) {
    const { data, error } = await client.rpc("my_confirm_code", { p_activity: id });
    if (error) throw error;
    myCode = typeof data === "string" ? data : null;
  }

  const accept = acceptTransition(viewer);
  const body: ActivityDetailResponse = {
    activity: {
      id: activity.id,
      title: activity.title,
      description: templateDescription(activity.template_key),
      templateKey: activity.template_key,
      kind: viewer.kind,
      startsAt: activity.starts_at,
      placeName: activity.place_name,
      isPublicPlace: activity.is_public_place,
      groupId: activity.group_id,
      groupName,
      createdBy: activity.created_by,
      status: activity.status,
      chatClosesAt: activity.chat_closes_at,
    },
    participants: participants.map((p) => {
      const profile = profiles.get(p.user_id);
      return {
        userId: p.user_id,
        displayName: p.user_id === user.id ? "Tu" : (profile?.display_name ?? UNKNOWN_NAME),
        trustLevel: profile?.trust_level ?? null,
        isMe: p.user_id === user.id,
        isCreator: p.user_id === activity.created_by,
        confirmed: Boolean(p.confirmed_at),
      };
    }),
    me: {
      userId: user.id,
      status: myStatus(viewer),
      isCreator: viewer.isCreator,
      isParticipant: viewer.isParticipant,
      confirmed: viewer.confirmed,
      // Accept while still proposed; for group activities, members can also join later.
      canAccept: accept.ok && (activity.status === "proposed" || accept.value.joins),
      canConfirm: !viewer.confirmed && canConfirm(viewer).ok,
    },
    myCode,
    confirmedUserIds: participants.filter((p) => p.confirmed_at).map((p) => p.user_id),
    isPast: isPastActivity(new Date(activity.starts_at), new Date()),
  };
  return Response.json(body);
});
