/**
 * Pure mapping from raw DB counts to the OC6 TrustInput. Kept free of Supabase so it can be
 * unit-tested; recompute.ts gathers the counts and writes the result.
 */
import type { TrustInput } from "@/lib/trust";

export interface TrustCounts {
  /** profiles.face_verified_at (ISO string) or null. */
  faceVerifiedAt: string | null;
  /** profiles.created_at (ISO string). */
  createdAt: string | null;
  verifiedActivities: number | null;
  /** Impression rows received; every impression is positive by design. */
  positiveImpressions: number | null;
  noShows: number | null;
  /** Reports with status 'confirmed' (open/dismissed reports never count). */
  confirmedReports: number | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function safeCount(n: number | null | undefined): number {
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** Whole days between createdAt and now; 0 for missing, invalid or future dates. */
export function accountAgeDays(createdAt: string | null, now: Date): number {
  if (!createdAt) return 0;
  const created = Date.parse(createdAt);
  if (Number.isNaN(created)) return 0;
  return Math.max(0, Math.floor((now.getTime() - created) / DAY_MS));
}

export function toTrustInput(counts: TrustCounts, now: Date = new Date()): TrustInput {
  return {
    faceVerified: Boolean(counts.faceVerifiedAt),
    verifiedActivitiesCount: safeCount(counts.verifiedActivities),
    positiveImpressionsCount: safeCount(counts.positiveImpressions),
    accountAgeDays: accountAgeDays(counts.createdAt, now),
    noShowCount: safeCount(counts.noShows),
    confirmedReportsCount: safeCount(counts.confirmedReports),
  };
}
