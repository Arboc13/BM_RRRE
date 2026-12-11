import { trustLevel, type TrustLevel } from './levels';

/** Plain inputs for the trust score; callers map DB rows to this shape. */
export interface TrustInput {
  faceVerified: boolean;
  verifiedActivitiesCount?: number;
  positiveImpressionsCount?: number;
  accountAgeDays?: number;
  /** Future: ID verification through a specialised provider. */
  idVerified?: boolean;
  /** Unannounced absences from accepted activities. */
  noShowCount?: number;
  /** Reports confirmed by moderation (unconfirmed reports never count). */
  confirmedReportsCount?: number;
}

export interface TrustResult {
  score: number;
  level: TrustLevel;
  suspended: boolean;
}

/** Points table from the product spec. */
export const TRUST_POINTS = {
  faceVerified: 30,
  perVerifiedActivity: 5,
  verifiedActivitiesMax: 30,
  perPositiveImpression: 3,
  positiveImpressionsMax: 20,
  accountAge: 10,
  accountAgeMinDays: 30,
  idVerified: 10,
  perNoShow: -15,
  perConfirmedReport: -25,
  suspendAtConfirmedReports: 2,
  min: 0,
  max: 100,
} as const;

export type TrustContributionKey =
  | 'faceVerified'
  | 'verifiedActivities'
  | 'positiveImpressions'
  | 'accountAge'
  | 'idVerified'
  | 'noShows'
  | 'confirmedReports';

export interface TrustContribution {
  key: TrustContributionKey;
  /** Romanian label, for debugging screens and the pitch. */
  label: string;
  points: number;
}

export interface TrustBreakdown {
  items: TrustContribution[];
  /** Sum before clamping to 0–100. */
  rawTotal: number;
  score: number;
}

/** Non-negative integer count; bad input counts as 0. */
function count(n: number | undefined): number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function clamp(n: number): number {
  return Math.min(TRUST_POINTS.max, Math.max(TRUST_POINTS.min, n));
}

/** Lists every non-zero contribution to the score, in points-table order. */
export function trustScoreBreakdown(input: TrustInput): TrustBreakdown {
  const P = TRUST_POINTS;
  const activities = count(input.verifiedActivitiesCount);
  const impressions = count(input.positiveImpressionsCount);
  const noShows = count(input.noShowCount);
  const reports = count(input.confirmedReportsCount);

  const all: TrustContribution[] = [
    { key: 'faceVerified', label: 'Verificare facială', points: input.faceVerified ? P.faceVerified : 0 },
    {
      key: 'verifiedActivities',
      label: `Activități verificate (${activities})`,
      points: Math.min(activities * P.perVerifiedActivity, P.verifiedActivitiesMax),
    },
    {
      key: 'positiveImpressions',
      label: `Impresii pozitive (${impressions})`,
      points: Math.min(impressions * P.perPositiveImpression, P.positiveImpressionsMax),
    },
    {
      key: 'accountAge',
      label: `Cont mai vechi de ${P.accountAgeMinDays} de zile`,
      points: (input.accountAgeDays ?? 0) > P.accountAgeMinDays ? P.accountAge : 0,
    },
    { key: 'idVerified', label: 'Verificare cu buletinul', points: input.idVerified ? P.idVerified : 0 },
    { key: 'noShows', label: `Absențe neanunțate (${noShows})`, points: noShows * P.perNoShow },
    {
      key: 'confirmedReports',
      label: `Rapoarte confirmate de moderare (${reports})`,
      points: reports * P.perConfirmedReport,
    },
  ];

  const items = all.filter((i) => i.points !== 0);
  const rawTotal = items.reduce((sum, i) => sum + i.points, 0);
  return { items, rawTotal, score: clamp(rawTotal) };
}

/** Computes the 0–100 trust score, its level and whether the account is suspended. */
export function computeTrustScore(input: TrustInput): TrustResult {
  const { score } = trustScoreBreakdown(input);
  return {
    score,
    level: trustLevel(score),
    suspended: count(input.confirmedReportsCount) >= TRUST_POINTS.suspendAtConfirmedReports,
  };
}
