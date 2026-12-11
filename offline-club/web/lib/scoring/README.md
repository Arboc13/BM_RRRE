# lib/scoring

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

1. **Filter** (`filterCandidates`, `filterGroups`): drop not face-verified, > 20 km (or unknown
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
