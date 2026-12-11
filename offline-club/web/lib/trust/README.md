# lib/trust

Pure TypeScript trust score, levels, badges and impression tags. No DB imports: callers map their rows to plain inputs.

## Points

| Rule | Points |
| --- | --- |
| Face verification (`faceVerified`) | +30 |
| Each verified activity (`verifiedActivitiesCount`) | +5, max +30 |
| Each positive impression (`positiveImpressionsCount`) | +3, max +20 |
| Account older than 30 days (`accountAgeDays > 30`) | +10 |
| ID verification (`idVerified`, future) | +10 |
| Each no-show at an accepted activity (`noShowCount`) | −15 |
| Each report confirmed by moderation (`confirmedReportsCount`) | −25 |

The total is clamped to 0–100. Two or more confirmed reports set `suspended: true`. Only the level is shown to users, never the number.

## Levels

| Key | Label | Score |
| --- | --- | --- |
| `new` | Nou | 0–29 |
| `verified` | Verificat | 30–59 |
| `trusted` | De încredere | 60–84 |
| `core` | Membru de bază | 85–100 |

Someone who is only face-verified starts at 30, so at Verificat.

## API

```ts
import { computeTrustScore, trustScoreBreakdown, trustLevel, TRUST_LEVEL_LABELS,
  deriveBadges, IMPRESSION_TAGS, validateImpressionTags } from '@/lib/trust';

computeTrustScore({ faceVerified: true, verifiedActivitiesCount: 2 });
// { score: 40, level: 'verified', suspended: false }
trustScoreBreakdown(input);         // { items: [{ key, label, points }], rawTotal, score }
TRUST_LEVEL_LABELS[trustLevel(72)]; // 'De încredere'
deriveBadges({ faceVerified: true, verifiedActivitiesCount: 5, impressionTagCounts: { punctual: 3 } });
// Verificat facial, 5 activități verificate, punctual
validateImpressionTags(['punctual', 'friendly']); // { ok: true, tags: [...] }
```

Impressions are positive tags only (1–3 per impression, from `IMPRESSION_TAGS`). Problems go to private reports. Badges never use screen time.

Tests: `npx vitest run lib/trust` from `offline-club/web`.
