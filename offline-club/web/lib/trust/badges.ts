import { IMPRESSION_TAGS, impressionTagLabel, isImpressionTagKey, type ImpressionTagKey } from './impressions';

/** Inputs for profile badges. Screen time is deliberately not an input. */
export interface BadgeInput {
  faceVerified: boolean;
  verifiedActivitiesCount: number;
  /** How many times each impression tag was received. */
  impressionTagCounts?: Partial<Record<ImpressionTagKey, number>>;
}

export interface Badge {
  key: string;
  /** Romanian, user-facing. */
  label: string;
}

/** Activity milestones, highest first; only the highest reached is shown. */
const ACTIVITY_MILESTONES = [
  { min: 10, key: 'activities_10', label: '10 activități verificate' },
  { min: 5, key: 'activities_5', label: '5 activități verificate' },
  { min: 1, key: 'first_activity', label: 'Prima activitate' },
] as const;

export const MAX_TAG_BADGES = 3;

const TAG_ORDER = new Map<string, number>(IMPRESSION_TAGS.map((t, i) => [t.key, i]));

/** Derives positive profile badges. Never anything about screen time. */
export function deriveBadges(input: BadgeInput): Badge[] {
  const badges: Badge[] = [];

  if (input.faceVerified) badges.push({ key: 'face_verified', label: 'Verificat facial' });

  const milestone = ACTIVITY_MILESTONES.find((m) => input.verifiedActivitiesCount >= m.min);
  if (milestone) badges.push({ key: milestone.key, label: milestone.label });

  const topTags = Object.entries(input.impressionTagCounts ?? {})
    .filter((e): e is [ImpressionTagKey, number] => isImpressionTagKey(e[0]) && typeof e[1] === 'number' && e[1] > 0)
    .sort(([a, ca], [b, cb]) => cb - ca || (TAG_ORDER.get(a) ?? 0) - (TAG_ORDER.get(b) ?? 0))
    .slice(0, MAX_TAG_BADGES);

  for (const [key] of topTags) badges.push({ key: `tag:${key}`, label: impressionTagLabel(key) });

  return badges;
}
