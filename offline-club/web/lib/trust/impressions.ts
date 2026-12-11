/**
 * Positive impression tags. Impressions are public and positive-only;
 * problems are reported privately to moderation, never as tags.
 * Keys are stable (stored in the DB); labels are user-facing Romanian.
 */
export const IMPRESSION_TAGS = [
  { key: 'punctual', label: 'punctual' },
  { key: 'easy_to_talk', label: 'ușor de vorbit cu el/ea' },
  { key: 'good_at_chess', label: 'bun la șah' },
  { key: 'good_energy', label: 'energie bună' },
  { key: 'organized', label: 'organizat' },
  { key: 'friendly', label: 'prietenos' },
  { key: 'good_listener', label: 'ascultă cu atenție' },
  { key: 'funny', label: 'cu umor' },
  { key: 'respectful', label: 'respectuos' },
  { key: 'helpful', label: 'săritor' },
  { key: 'team_player', label: 'bun coechipier' },
  { key: 'open_minded', label: 'deschis la idei noi' },
] as const;

export type ImpressionTagKey = (typeof IMPRESSION_TAGS)[number]['key'];

export const IMPRESSION_TAG_KEYS: readonly ImpressionTagKey[] = IMPRESSION_TAGS.map((t) => t.key);

export const MIN_TAGS_PER_IMPRESSION = 1;
export const MAX_TAGS_PER_IMPRESSION = 3;

const LABELS = new Map<string, string>(IMPRESSION_TAGS.map((t) => [t.key, t.label]));

export function isImpressionTagKey(value: unknown): value is ImpressionTagKey {
  return typeof value === 'string' && LABELS.has(value);
}

export function impressionTagLabel(key: ImpressionTagKey): string {
  return LABELS.get(key) ?? key;
}

export type ImpressionTagsError = 'invalid_input' | 'too_few' | 'too_many' | 'unknown_tag' | 'duplicate_tag';

export type ImpressionTagsValidation =
  | { ok: true; tags: ImpressionTagKey[] }
  | { ok: false; error: ImpressionTagsError; message: string };

const MESSAGES: Record<ImpressionTagsError, string> = {
  invalid_input: 'Etichetele trebuie trimise ca listă.',
  too_few: 'Alege cel puțin o etichetă.',
  too_many: `Poți alege cel mult ${MAX_TAGS_PER_IMPRESSION} etichete.`,
  unknown_tag: 'Una dintre etichete nu există.',
  duplicate_tag: 'Fiecare etichetă poate fi aleasă o singură dată.',
};

const fail = (error: ImpressionTagsError): ImpressionTagsValidation => ({ ok: false, error, message: MESSAGES[error] });

/** Validates the tags of one impression: 1–3 tags, all from the list, no duplicates. */
export function validateImpressionTags(tags: unknown): ImpressionTagsValidation {
  if (!Array.isArray(tags)) return fail('invalid_input');
  if (tags.length < MIN_TAGS_PER_IMPRESSION) return fail('too_few');
  if (tags.length > MAX_TAGS_PER_IMPRESSION) return fail('too_many');
  if (!tags.every(isImpressionTagKey)) return fail('unknown_tag');
  if (new Set(tags).size !== tags.length) return fail('duplicate_tag');
  return { ok: true, tags: [...tags] };
}
