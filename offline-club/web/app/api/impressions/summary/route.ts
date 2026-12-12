/**
 * GET /api/impressions/summary?userId=<uuid>
 * Public profile stats: impression tag counts and the number of verified activities.
 * Counts only; never the trust score, screen time or activity details.
 * Runs with the caller's session only (no service role): counts come from
 * public.impression_tag_counts() (migration 0018) and public.verified_activity_count() (0011).
 */
import { badRequest, notFound, withUser } from "@/lib/api/http";
import { isUuid } from "../uuid";
import { isImpressionTagKey, type ImpressionTagKey } from "@/lib/trust";
import type { ImpressionSummary } from "../types";

interface ImpressionCountsRpc {
  impressions_count?: unknown;
  tag_counts?: Record<string, unknown> | null;
}

export const GET = withUser(async (req, { client }) => {
  const userId = new URL(req.url).searchParams.get("userId");
  if (!isUuid(userId)) return badRequest("Lipsește utilizatorul.");

  // public_profiles hides suspended users and anyone blocked in either direction.
  const profile = await client.from("public_profiles").select("id").eq("id", userId).maybeSingle();
  if (profile.error) throw profile.error;
  if (!profile.data) return notFound("Profilul nu este disponibil.");

  const [counts, verified] = await Promise.all([
    client.rpc("impression_tag_counts", { p_user: userId }),
    client.rpc("verified_activity_count", { p_user: userId }),
  ]);
  if (verified.error) throw verified.error;

  let impressionsCount = 0;
  const tagCounts: Partial<Record<ImpressionTagKey, number>> = {};

  if (!counts.error && counts.data && typeof counts.data === "object") {
    const row = counts.data as ImpressionCountsRpc;
    if (typeof row.impressions_count === "number") impressionsCount = row.impressions_count;
    if (row.tag_counts && typeof row.tag_counts === "object") {
      for (const [key, val] of Object.entries(row.tag_counts)) {
        if (isImpressionTagKey(key) && typeof val === "number" && val > 0) tagCounts[key] = val;
      }
    }
  } else if (counts.error && (counts.error.code === "PGRST202" || counts.error.code === "42883")) {
    // Migration 0018 not applied yet: fall back to the legacy direct select until it runs.
    const impressions = await client.from("impressions").select("tags").eq("to_user", userId);
    if (impressions.error) throw impressions.error;
    impressionsCount = impressions.data?.length ?? 0;
    for (const row of impressions.data ?? []) {
      for (const tag of (row.tags as string[] | null) ?? []) {
        if (isImpressionTagKey(tag)) tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;
      }
    }
  } else if (counts.error) {
    throw counts.error;
  }

  const verifiedActivitiesCount = typeof verified.data === "number" ? verified.data : Number(verified.data ?? 0);

  return Response.json({
    userId,
    verifiedActivitiesCount,
    impressionsCount,
    tagCounts,
  } satisfies ImpressionSummary);
});
