/** Trust levels shown on cards and profiles (the numeric score is never shown). */
export const TRUST_LEVELS = ['new', 'verified', 'trusted', 'core'] as const;

export type TrustLevel = (typeof TRUST_LEVELS)[number];

/** User-facing Romanian labels. */
export const TRUST_LEVEL_LABELS: Record<TrustLevel, string> = {
  new: 'Nou',
  verified: 'Verificat',
  trusted: 'De încredere',
  core: 'Membru de bază',
};

/**
 * Minimum score (inclusive) for each level, scaled for the 60-point maximum without a face check.
 * The database uses the same thresholds (public_profiles, activity_cards; migration 0020).
 */
export const TRUST_LEVEL_MIN_SCORE: Record<TrustLevel, number> = {
  new: 0,
  verified: 15,
  trusted: 35,
  core: 50,
};

/** Maps a 0–100 score to a level key: Nou 0–14, Verificat 15–34, De încredere 35–49, Membru de bază 50–100. */
export function trustLevel(score: number): TrustLevel {
  if (score >= TRUST_LEVEL_MIN_SCORE.core) return 'core';
  if (score >= TRUST_LEVEL_MIN_SCORE.trusted) return 'trusted';
  if (score >= TRUST_LEVEL_MIN_SCORE.verified) return 'verified';
  return 'new';
}
