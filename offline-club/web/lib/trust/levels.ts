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

/** Minimum score (inclusive) for each level. */
export const TRUST_LEVEL_MIN_SCORE: Record<TrustLevel, number> = {
  new: 0,
  verified: 30,
  trusted: 60,
  core: 85,
};

/** Maps a 0–100 score to a level key: Nou 0–29, Verificat 30–59, De încredere 60–84, Membru de bază 85–100. */
export function trustLevel(score: number): TrustLevel {
  if (score >= TRUST_LEVEL_MIN_SCORE.core) return 'core';
  if (score >= TRUST_LEVEL_MIN_SCORE.trusted) return 'trusted';
  if (score >= TRUST_LEVEL_MIN_SCORE.verified) return 'verified';
  return 'new';
}
