/**
 * Server-only: recomputes a user's trust score with the service role (profiles.trust_score is
 * protected from user writes). Never import from a client component.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { computeTrustScore, type TrustResult } from "@/lib/trust";
import { toTrustInput } from "./trustInput";

function check<T extends { error: unknown }>(res: T, what: string): T {
  if (res.error) throw new Error(`${what}: ${JSON.stringify(res.error)}`);
  return res;
}

/** Counts how many verified activities a user took part in (no confirm_code is read). */
export async function countVerifiedActivities(service: SupabaseClient, userId: string): Promise<number> {
  const res = check(
    await service
      .from("activity_participants")
      .select("activity_id, activities!inner(status)", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("activities.status", "verified"),
    "verified activities",
  );
  return res.count ?? 0;
}

export async function recomputeTrust(service: SupabaseClient, userId: string): Promise<TrustResult | null> {
  const profile = check(
    await service.from("profiles").select("id, face_verified_at, created_at").eq("id", userId).maybeSingle(),
    "profile",
  );
  if (!profile.data) return null;

  const [verifiedActivities, impressions, noShows, reports] = await Promise.all([
    countVerifiedActivities(service, userId),
    service.from("impressions").select("id", { count: "exact", head: true }).eq("to_user", userId),
    service
      .from("activity_participants")
      .select("activity_id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("no_show", true),
    service
      .from("reports")
      .select("id", { count: "exact", head: true })
      .eq("reported", userId)
      .eq("status", "confirmed"),
  ]);
  check(impressions, "impressions");
  check(noShows, "no-shows");
  check(reports, "reports");

  const result = computeTrustScore(
    toTrustInput({
      faceVerifiedAt: profile.data.face_verified_at,
      createdAt: profile.data.created_at,
      verifiedActivities,
      positiveImpressions: impressions.count,
      noShows: noShows.count,
      confirmedReports: reports.count,
    }),
  );

  // Only ever set suspended to true here; lifting a suspension is a moderation decision.
  const update: { trust_score: number; suspended?: boolean } = { trust_score: result.score };
  if (result.suspended) update.suspended = true;
  check(await service.from("profiles").update(update).eq("id", userId), "update profile");

  return result;
}
