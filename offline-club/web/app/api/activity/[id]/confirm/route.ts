/**
 * POST /api/activity/{id}/confirm  body { code } -> { verified: boolean }
 * I enter the 4-digit code another participant shows me (public.confirm_activity_code).
 * The activity becomes 'verified' once two participants have confirmed.
 */
import { badRequest, notFound, readJson, withUser } from "@/lib/api/http";
import { canConfirm, isUuid, parseConfirmCode } from "../../_lib/activity";
import { loadActivityForViewer } from "../../_lib/db";
import type { ConfirmResponse } from "../../_lib/types";

type Ctx = { params: Promise<{ id: string }> };

export const POST = withUser<Ctx>(async (req, { user, client }, ctx) => {
  const { id } = await ctx.params;
  if (!isUuid(id)) return badRequest("Activitatea nu este validă.");

  const parsed = parseConfirmCode(await readJson(req));
  if (!parsed.ok) return badRequest(parsed.message, "invalid_code");

  const loaded = await loadActivityForViewer(client, user.id, id);
  if (!loaded) return notFound("Activitatea nu există sau nu ai acces la ea.");
  const allowed = canConfirm(loaded.viewer);
  if (!allowed.ok) return badRequest(allowed.message, "invalid_transition");

  const { data: matched, error } = await client.rpc("confirm_activity_code", {
    p_activity: id,
    p_code: parsed.value.code,
  });
  // Code window (0012) and rate limit (0016): the database message is Romanian and meant for the user.
  if (error?.code === "P0001" || error?.code === "P0429") return badRequest(error.message, "code_window");
  if (error) throw error;
  if (matched !== true) {
    return badRequest("Codul nu se potrivește. Verifică cifrele arătate de celălalt participant.", "wrong_code");
  }

  const { data: after, error: statusError } = await client
    .from("activities")
    .select("status")
    .eq("id", id)
    .single<{ status: string }>();
  if (statusError) throw statusError;
  return Response.json({ verified: after.status === "verified" } satisfies ConfirmResponse);
});
