# lib/scoring

> **Two parts.** Most of this README is the legacy person scoring (OC5). It is used now only by the
> `/demo` and `/demo2` pages and the legacy person feed (`web/app/api/feed`, OC9), which the v2 activity feed
> replaced. The activity scoring (OC25, `activity.ts`) is described at the end.

Pure TypeScript suggestion algorithm for Offline Club (no DB or Supabase imports). Callers map
rows to the types in `types.ts` and import everything from `@/lib/scoring` (`index.ts`).

## Inputs

- `UserProfile` / `Candidate`: age, gender, `location` or precomputed `distanceKm`, hobbies,
  `faceVerified`, `trustScore` (0-100), `usage` (app -> 24 hourly minute values, 7-day average),
  `dailyMinutesNow`, `baselineDailyMinutes` (first week, `null` for new users), `sameGenderOnly`,
  `ageRange` (default 5), `relation` to the viewer (`friend`, `blocked`, `declinedWithin30Days`).
- `Group`: hobbies, `maxSize`, `quiet`, `womenOnly`, location/distance and `members`
  (their usage, trust and screen-time data are averaged).

## Pipeline

1. **Filter** (`filterCandidates`, `filterGroups`): drop not face-verified (face verification was
   later dropped from the product; this filter is legacy), > 20 km (or unknown
   distance), under 18 or outside the age range, friends, blocked, declined in the last 30 days,
   no shared hobby. Same-gender filter is honoured on both sides; women-only groups are shown only
   to women; same-gender viewers only see groups whose members share their gender.
2. **Score** (`scoreCandidate`, `scoreGroup`, `rankCandidates`, `rankGroups`):

   `score = 0.30 H + 0.25 T + 0.15 P + 0.15 I + 0.15 D` (`WEIGHTS`)

   | | How (0..1) |
   | --- | --- |
   | H | Plain Jaccard of hobby sets |
   | T | Top 10 apps, each hour smoothed with its neighbours (0.25/0.5/0.25, circular), cosine similarity of the app x hour matrices |
   | P | Screen-time drop vs first week / 30%, clamped |
   | I | trustScore / 100 |
   | D | 1 - km / 20 |

   Groups: H from the group's hobbies, T/P/I averaged over members, D to the group location.
3. **Select** (`selectDailySuggestions`): introvert 7 people / 3 groups (only quiet groups of max 4),
   middle 5/5, extrovert 3/7. If one kind is short, the other backfills up to 10. Within each kind
   ~80% are the top scores and ~20% are random picks from the rest (`pickWithExploration`). Pass a
   seeded RNG (`mulberry32(seed)`) for reproducible results.
4. **Time** (`temptationWindow`, `sharedTemptationWindow`): start hour of the peak 2-hour usage
   window, alone or shared by two users. Used for notifications and the proposed activity time.

## Protections

- Nobody is penalized for high screen time: P never goes below 0, it is only a bonus.
- Under 2 h/day -> P = 1, so light users are not disadvantaged.
- New users without data get neutral values: P = 0.5, T = 0.5.
- The 20% exploration keeps lower-scored people visible.

## Tests

`npx vitest run lib/scoring` from `offline-club/web`. Includes the spec oracle
("Exemplu: ce vede Ana": Bogdan 0.73, Diana 0.49, Cristi 0.43).

## Activity scoring (OC25, `activity.ts`)

Scores generated activities for one viewer. Pure functions, exported from `index.ts`.

`score = 0.40 O + 0.20 H + 0.15 D + 0.15 S + 0.10 M` (`ACTIVITY_WEIGHTS`)

| | How (0..1) |
| --- | --- |
| O | Share of the activity's minutes inside a habit window of the same category, on that weekday |
| H | 1 if the activity's hobby is one of the viewer's, 0.5 for a related hobby (`DEFAULT_RELATED_HOBBIES`), else 0 |
| D | 1 - km / 5, never below 0 |
| S | 1 when the format suits the style (`middle` suits both), else 0.5 |
| M | 1 when exactly one person is missing, `joined / min` when more are missing, 0.5 once the minimum is reached |

- `scoreActivity(activity, viewer)` returns the components and the score.
- `activityHiddenReason` hides an activity that is women-only for a non-woman, full, over 5 km,
  already started, has someone of another gender for a same-gender viewer, or is a group over 4
  for an introvert.
- `buildDailyFeed(activities, viewer)` keeps 5: the best of each format in the style's split
  (`ACTIVITY_SPLIT`: introvert 3 one-on-one / 2 group, middle 2/3, extrovert 1/4), filled from the
  other format if one runs short, sorted by score. It also returns the hidden ones with the reason.

Used by `/demo2` and `/demo3`. The live suggestions are not computed here: `supabase/seed_v2.sql`
(section 6) computes them in SQL with the same weights and split (OC44 will do it per account),
but some rules differ:

- **O:** 0.5 if the viewer has no habits at all; 0 if no habit in that category; 0.75 for a habit
  with no time window (from the questionnaire); 1 if the start hour is between one hour before the
  window and its end; else 0.5.
- **H:** 0.5 if the viewer has no hobbies; 1 if the template is mapped to one of their hobbies;
  else 0. No related hobbies.
- **D:** 0.5 when the place is unknown.
- **S:** for an introvert, a group of at most 4 also counts as 1.
- **M:** 2 missing gives 0.5, 3 or more give 0.
- No 5 km cut and no same-gender filter (OC53 adds that to `activity_cards`); a small
  deterministic jitter breaks ties; activities on the suggestion's day rank before
  the next day's.
