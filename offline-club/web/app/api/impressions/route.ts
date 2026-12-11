/**
 * POST /api/impressions  body { activityId, toUserId, tags }
 * Inserts a positive impression as the caller (RLS: both are participants of a verified
 * activity), then recomputes the recipient's trust score with the service role.
 */
import { badRequest, jsonError, notFound, readJson, withUser } from "@/lib/api/http";
import { isUuid } from "./uuid";
import { getServiceClient } from "@/lib/supabase/server";
import { validateImpressionTags } from "@/lib/trust";
import { recomputeTrust } from "./recompute";
import type { ImpressionCreated } from "./types";

interface Body {
  activityId?: unknown;
  toUserId?: unknown;
  tags?: unknown;
}

export const POST = withUser(async (req, { user, client }) => {
  const body = await readJson<Body>(req);
  if (!body || !isUuid(body.activityId) || !isUuid(body.toUserId)) {
    return badRequest("Lipsește activitatea sau persoana.");
  }
  if (body.toUserId === user.id) return badRequest("Nu îți poți lăsa o impresie ție.", "self_impression");

  const tags = validateImpressionTags(body.tags);
  if (!tags.ok) return badRequest(tags.message, tags.error);

  // RLS only returns activities the caller is involved in.
  const activity = await client.from("activities").select("id, status").eq("id", body.activityId).maybeSingle();
  if (activity.error) throw activity.error;
  if (!activity.data) return notFound("Activitatea nu există sau nu faci parte din ea.");
  if (activity.data.status !== "verified") {
    return jsonError(409, "not_verified", "Impresiile se pot lăsa doar după ce activitatea a fost verificată cu coduri.");
  }

  const insert = await client
    .from("impressions")
    .insert({ activity_id: body.activityId, to_user: body.toUserId, tags: tags.tags })
    .select("id")
    .single();
  if (insert.error) {
    if (insert.error.code === "23505") {
      return jsonError(409, "already_submitted", "Ai lăsat deja o impresie acestei persoane pentru activitatea asta.");
    }
    if (insert.error.code === "42501") {
      return jsonError(403, "not_participant", "Poți lăsa impresii doar participanților la aceeași activitate.");
    }
    throw insert.error;
  }

  // The impression is saved; a failed recompute must not turn it into an error for the user.
  let trustUpdated = true;
  try {
    await recomputeTrust(getServiceClient(), body.toUserId);
  } catch (err) {
    trustUpdated = false;
    console.error("[api] /api/impressions trust recompute:", err);
  }

  const created: ImpressionCreated = { id: insert.data.id, tags: tags.tags, trustUpdated };
  return Response.json(created, { status: 201 });
});
