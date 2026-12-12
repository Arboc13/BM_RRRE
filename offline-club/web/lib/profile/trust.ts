/**
 * Trust score as shown on your own profile: the database rules (computeTrustScoreV2, the same as
 * private.compute_trust), with the breakdown and the points to the next level. No face check in v2,
 * so the maximum is 30 + 20 + 10 = 60.
 */
import { TRUST_LEVEL_MIN_SCORE, TRUST_LEVELS, TRUST_POINTS, trustLevel, trustScoreBreakdownV2, type TrustLevel } from "@/lib/trust";

export const LATE_WITHDRAWAL_POINTS = TRUST_POINTS.perLateWithdrawal;
export const MAX_SCORE_WITHOUT_FACE =
  TRUST_POINTS.verifiedActivitiesMax + TRUST_POINTS.positiveImpressionsMax + TRUST_POINTS.accountAge;

export interface OwnTrustInput {
  /** Verified activities where you confirmed with a code and are not a no-show. */
  verifiedActivitiesCount?: number;
  positiveImpressionsCount?: number;
  accountAgeDays?: number;
  noShowCount?: number;
  /** Withdrawals less than 3 h before the start (activity_withdrawals.late). */
  lateWithdrawalsCount?: number;
  /** Reports confirmed by moderation. */
  confirmedReportsCount?: number;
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

export function trustWithoutFace(input: OwnTrustInput): OwnTrust {
  const { items, score } = trustScoreBreakdownV2(input);
  const level = trustLevel(score);
  const nextLevel = TRUST_LEVELS[TRUST_LEVELS.indexOf(level) + 1] ?? null;
  return {
    score,
    level,
    items: items.map(({ key, label, points }) => ({ key, label, points })),
    nextLevel,
    pointsToNext: nextLevel ? TRUST_LEVEL_MIN_SCORE[nextLevel] - score : 0,
  };
}
