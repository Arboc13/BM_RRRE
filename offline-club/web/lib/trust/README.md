# lib/trust

Pure TypeScript trust score, levels, badges and impression tags. No DB imports: callers map their rows to plain inputs.

## Points

| Rule | Points | Database (V2) |
| --- | --- | --- |
| Face verification (`faceVerified`) | +30 | not counted (no face check in v2) |
| Each verified activity you confirmed with a code and were not a no-show at (`verifiedActivitiesCount`) | +5, max +30 | yes |
| Each positive impression (`positiveImpressionsCount`) | +3, max +20 | yes |
| Account older than 30 days (`accountAgeDays > 30`) | +10 | yes |
| ID verification (`idVerified`, future) | +10 | not yet (no column) |
| Each no-show at an accepted activity (`noShowCount`) | −15 | yes |
| Each late withdrawal, < 3 h before the start (`lateWithdrawalsCount`) | −5 | yes |
| Each report confirmed by moderation (`confirmedReportsCount`) | −25 | yes |

The total is clamped to 0–100. Two or more confirmed reports set `suspended: true`. Only the level is shown to users, never the number.

`profiles.trust_score` is maintained by the database itself: `private.compute_trust` /
`private.refresh_trust` and triggers in `supabase/migrations/20261212000012_trust_rules.sql`
(fixed in `20261212000020_trust_rules_fixes.sql`) recompute it on every impression, report,
code confirmation, no-show, participant row, withdrawal and verified activity, and a daily
pg_cron job refreshes everyone for the account-age bonus. `computeTrustScoreV2` /
`trustScoreBreakdownV2` are the TypeScript copy of those rules (no face or ID bonus) and
`trustWithoutFace` (lib/profile) uses them; `computeTrustScore` / `trustScoreBreakdown` keep the
original table for existing callers. Without the face check the maximum is 30 + 20 + 10 = 60.

## Levels

| Key | Label | Score |
| --- | --- | --- |
| `new` | Nou | 0–14 |
| `verified` | Verificat | 15–34 |
| `trusted` | De încredere | 35–49 |
| `core` | Membru de bază | 50–100 |

Scaled for the 60-point maximum without a face check. The database maps the score to the same
levels in `public_profiles` and `activity_cards` (migration 0020).

## API

```ts
import { computeTrustScore, computeTrustScoreV2, trustScoreBreakdown, trustScoreBreakdownV2, trustLevel, TRUST_LEVEL_LABELS,
  deriveBadges, IMPRESSION_TAGS, validateImpressionTags } from '@/lib/trust';

computeTrustScore({ faceVerified: true, verifiedActivitiesCount: 2 });
// { score: 40, level: 'trusted', suspended: false }
computeTrustScoreV2({ verifiedActivitiesCount: 2, lateWithdrawalsCount: 1 });
// { score: 5, level: 'new', suspended: false } (database rules)
trustScoreBreakdown(input);         // { items: [{ key, label, points }], rawTotal, score }
TRUST_LEVEL_LABELS[trustLevel(40)]; // 'De încredere'
deriveBadges({ faceVerified: true, verifiedActivitiesCount: 5, impressionTagCounts: { punctual: 3 } });
// Verificat facial, 5 activități verificate, punctual
validateImpressionTags(['punctual', 'friendly']); // { ok: true, tags: [...] }
```

Impressions are positive tags only (1–3 per impression, from `IMPRESSION_TAGS`). Problems go to private reports. Badges never use screen time.

Tests: `npx vitest run lib/trust` from `offline-club/web`.
