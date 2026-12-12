# lib/templates

Pure TypeScript (no I/O, no real clock) that picks the activity shown on a feed card. Spec: "Pasul 4: activitatea propusă" and "Siguranță și etică".

> **Legacy for the feed.** This picked the activity on a card of the old person feed (`web/app/api/feed`,
> OC9). The v2 feed (`/feed`) doesn't use it: activities and their `template_key` come from the database
> (`supabase/seed_v2.sql`). Still used by `/demo`, `/demo2` and the OC11 activity API (`web/app/api/activity`).

**Two category vocabularies.** `AppCategory` here (`games`, `language`, `fitness`, `music`, `creative`,
`video`, `photo`, `short-video`) is not the habit category list in `lib/habits/categories.ts` (`games`,
`social`, `short-video`, `streaming`, `music`), which `/panou`, the habits and the v2 activities use.
The same app can land in different categories:

| App | here | `lib/habits` |
| --- | --- | --- |
| YouTube | `short-video` | `streaming` |
| Instagram, Facebook | `photo` | `social` |
| Snapchat | `short-video` | `social` |

## Files

- `categories.ts`: `AppCategory`, `categoryForPackage(pkg)` (Android package name to category, `null` if unknown), `sharedCategories(a, b)`.
- `catalog.ts`: `TEMPLATES` (Romanian title/description, `quiet`, `groupFriendly`, `oneOnOneFriendly`, `isPublicPlace` default `true`, `onlineFriendly`), `CATEGORY_TEMPLATES`, `HOBBY_TEMPLATES`, `normalizeHobby`.
- `format.ts`: `nextOccurrenceOfHour(hour, now)`, `formatSlotRo(date)` gives `"joi 19:00"`.
- `propose.ts`: `proposeActivity(input)`.

## Usage

```ts
import { proposeActivity } from '@/lib/templates';

const p = proposeActivity({
  sharedHobbies: ['șah'],
  sharedAppCategories: ['games'],
  socialStyle: 'introvert',
  kind: 'person',
  isFirstMeetingWithThisPerson: true,
  sharedTemptationStartHour: 20, // or null, which means 19:00
  now: new Date(),
});
// p.template.key === 'chess-cafe'
// p.pitchRo === 'Vă place amândurora șahul? Șah la o cafenea, joi 20:00'
```

## Rules

1. A shared hobby comes first, then shared app categories (in input order), then a generic fallback.
2. Introverts get the quiet variant (e.g. `chess-cafe` instead of `chess-tournament`), and groups of at most 4 (`maxGroupSize`). Extroverts get the livelier one.
3. `startsAt` is the next time the shared temptation window starts, or 19:00 if there is no shared window.
4. First meeting with someone new: only `isPublicPlace` templates (`publicPlaceOnly: true`).
5. A start at/after 22:00 (or before 05:00) with someone new switches to a group variant (`suggestedKind: 'group'`) or, if there isn't one, to an online one (`format: 'online'`), and sets `lateNightRestricted: true`. With nothing in common it always goes online.

Hours are inputs. This module does not import `lib/scoring`.

## Tests

`npx vitest run lib/templates` (from `offline-club/web`).
