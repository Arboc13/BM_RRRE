/**
 * GET /api/impressions/summary?userId=<uuid>
 * Public profile stats: impression tag counts and the number of verified activities.
 * Counts only; never the trust score, screen time or activity details.
 * Runs with the caller's session only (no service role): the verified-activity count comes from
 * public.verified_activity_count() (migration 0011).
 */
import { badRequest, notFound, withUser } from "@/lib/api/http";
import { isUuid } from "../uuid";
import { isImpressionTagKey, type ImpressionTagKey } from "@/lib/trust";
import type { ImpressionSummary } from "../types";

export const GET = withUser(async (req, { client }) => {
  const userId = new URL(req.url).searchParams.get("userId");
  if (!isUuid(userId)) return badRequest("Lipsește utilizatorul.");

  // public_profiles hides suspended users and anyone blocked in either direction.
  const profile = await client.from("public_profiles").select("id").eq("id", userId).maybeSingle();
  if (profile.error) throw profile.error;
  if (!profile.data) return notFound("Profilul nu este disponibil.");

  const [impressions, verified] = await Promise.all([
    client.from("impressions").select("tags").eq("to_user", userId),
    client.rpc("verified_activity_count", { p_user: userId }),
  ]);
  if (impressions.error) throw impressions.error;

  const tagCounts: Partial<Record<ImpressionTagKey, number>> = {};
  for (const row of impressions.data ?? []) {
    for (const tag of (row.tags as string[] | null) ?? []) {
      if (isImpressionTagKey(tag)) tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;
    }
  }

  // Until migration 0011 is applied the function is missing: show 0 rather than failing the profile.
  if (verified.error) console.error("[api] verified_activity_count:", verified.error.message);
  const verifiedActivitiesCount = typeof verified.data === "number" ? verified.data : 0;

  return Response.json({
    userId,
    verifiedActivitiesCount,
    impressionsCount: impressions.data?.length ?? 0,
    tagCounts,
  } satisfies ImpressionSummary);
});
