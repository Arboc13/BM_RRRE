/**
 * POST /api/activity/{id}/accept -> { status: 'accepted' }
 * 1:1: the invited person accepts. Group: a group member accepts and joins as a participant.
 */
import { badRequest, jsonError, notFound, withUser } from "@/lib/api/http";
import { acceptTransition, classifyDbError, isUuid } from "../../_lib/activity";
import { loadActivityForViewer } from "../../_lib/db";
import type { AcceptResponse } from "../../_lib/types";

type Ctx = { params: Promise<{ id: string }> };

export const POST = withUser<Ctx>(async (_req, { user, client }, ctx) => {
  const { id } = await ctx.params;
  if (!isUuid(id)) return badRequest("Activitatea nu este validă.");

  const loaded = await loadActivityForViewer(client, user.id, id);
  if (!loaded) return notFound("Activitatea nu există sau nu ai acces la ea.");

  const transition = acceptTransition(loaded.viewer);
  if (!transition.ok) return badRequest(transition.message, "invalid_transition");

  if (transition.value.joins) {
    const { error } = await client.from("activity_participants").insert({ activity_id: id, user_id: user.id });
    if (error) {
      const kind = classifyDbError(error);
      if (kind === "forbidden") return jsonError(403, "forbidden", "Nu te poți alătura acestei activități.");
      if (kind !== "duplicate") throw error;
    }
  }

  if (loaded.activity.status === "proposed") {
    // Only proposed -> accepted; never overwrite a status that changed in the meantime.
    const { error } = await client
      .from("activities")
      .update({ status: transition.value.status })
      .eq("id", id)
      .eq("status", "proposed");
    if (error) throw error;
  }

  return Response.json({ status: "accepted" } satisfies AcceptResponse);
});
