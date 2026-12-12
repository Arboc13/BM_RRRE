/**
 * Trust score as shown on your own profile, without face verification (v2 has none).
 * Same points table as lib/trust (activities, impressions, account age, no-shows), minus the
 * +30 for the face check, plus late withdrawals (-5, docs/algoritm.md). Without the face check
 * the maximum is 30 + 20 + 10 = 60.
 */
import { TRUST_LEVEL_MIN_SCORE, TRUST_LEVELS, TRUST_POINTS, trustLevel, trustScoreBreakdown, type TrustLevel } from "@/lib/trust";

export const LATE_WITHDRAWAL_POINTS = -5;
export const MAX_SCORE_WITHOUT_FACE =
  TRUST_POINTS.verifiedActivitiesMax + TRUST_POINTS.positiveImpressionsMax + TRUST_POINTS.accountAge;

export interface OwnTrustInput {
  verifiedActivitiesCount?: number;
  positiveImpressionsCount?: number;
  accountAgeDays?: number;
  noShowCount?: number;
  /** Withdrawals less than 3 h before the start (activity_withdrawals.late). */
  lateWithdrawalsCount?: number;
}

export interface OwnTrustItem {
  key: string;
  label: string;
  points: number;
}

export interface OwnTrust {
  score: number;
  level: TrustLevel;
  items: OwnTrustItem[];
  nextLevel: TrustLevel | null;
  pointsToNext: number;
}

function count(n: number | undefined): number {
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function trustWithoutFace(input: OwnTrustInput): OwnTrust {
  const base = trustScoreBreakdown({
    faceVerified: false,
    verifiedActivitiesCount: input.verifiedActivitiesCount,
    positiveImpressionsCount: input.positiveImpressionsCount,
    accountAgeDays: input.accountAgeDays,
    noShowCount: input.noShowCount,
  });
  const items: OwnTrustItem[] = base.items.map(({ key, label, points }) => ({ key, label, points }));
  const late = count(input.lateWithdrawalsCount);
  if (late > 0) {
    items.push({ key: "lateWithdrawals", label: `Retrageri târzii (${late})`, points: late * LATE_WITHDRAWAL_POINTS });
  }
  const raw = items.reduce((sum, i) => sum + i.points, 0);
  const score = Math.min(TRUST_POINTS.max, Math.max(TRUST_POINTS.min, raw));
  const level = trustLevel(score);
  const nextLevel = TRUST_LEVELS[TRUST_LEVELS.indexOf(level) + 1] ?? null;
  return {
    score,
    level,
    items,
    nextLevel,
    pointsToNext: nextLevel ? TRUST_LEVEL_MIN_SCORE[nextLevel] - score : 0,
  };
}
