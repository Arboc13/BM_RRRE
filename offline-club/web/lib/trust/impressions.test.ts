import { describe, it, expect } from 'vitest';
import {
  IMPRESSION_TAGS,
  IMPRESSION_TAG_KEYS,
  MAX_TAGS_PER_IMPRESSION,
  impressionTagLabel,
  validateImpressionTags,
} from './impressions';

describe('IMPRESSION_TAGS', () => {
  it('has unique stable keys and Romanian labels', () => {
    const keys = IMPRESSION_TAGS.map((t) => t.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(IMPRESSION_TAG_KEYS).toEqual(keys);
    expect(keys).toEqual(expect.arrayContaining(['punctual', 'easy_to_talk', 'good_at_chess', 'good_energy', 'organized', 'friendly']));
    expect(impressionTagLabel('easy_to_talk')).toBe('ușor de vorbit cu el/ea');
    expect(impressionTagLabel('good_at_chess')).toBe('bun la șah');
  });

  it('allows at most 3 tags per impression', () => {
    expect(MAX_TAGS_PER_IMPRESSION).toBe(3);
  });
});

describe('validateImpressionTags', () => {
  it('accepts 1 to 3 known, distinct tags', () => {
    expect(validateImpressionTags(['punctual'])).toEqual({ ok: true, tags: ['punctual'] });
    expect(validateImpressionTags(['punctual', 'friendly', 'organized'])).toEqual({
      ok: true,
      tags: ['punctual', 'friendly', 'organized'],
    });
  });

  it('rejects an empty list', () => {
    expect(validateImpressionTags([])).toMatchObject({ ok: false, error: 'too_few' });
  });

  it('rejects more than 3 tags', () => {
    expect(validateImpressionTags(['punctual', 'friendly', 'organized', 'good_energy'])).toMatchObject({
      ok: false,
      error: 'too_many',
    });
  });

  it('rejects unknown tags', () => {
    expect(validateImpressionTags(['punctual', 'rude'])).toMatchObject({ ok: false, error: 'unknown_tag' });
    expect(validateImpressionTags(['Punctual'])).toMatchObject({ ok: false, error: 'unknown_tag' });
  });

  it('rejects duplicates', () => {
    expect(validateImpressionTags(['punctual', 'punctual'])).toMatchObject({ ok: false, error: 'duplicate_tag' });
  });

  it('rejects non-array or non-string input', () => {
    expect(validateImpressionTags('punctual')).toMatchObject({ ok: false, error: 'invalid_input' });
    expect(validateImpressionTags(null)).toMatchObject({ ok: false, error: 'invalid_input' });
    expect(validateImpressionTags([1])).toMatchObject({ ok: false, error: 'unknown_tag' });
  });

  it('gives a Romanian message on failure', () => {
    const r = validateImpressionTags([]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toMatch(/etichet/);
  });
});
