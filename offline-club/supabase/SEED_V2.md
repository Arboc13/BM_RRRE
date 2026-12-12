# Offline Club – seed v2 (`seed_v2.sql`)

Places in Cluj-Napoca, generated activities for the next 7 days, and the 5 daily suggestions for every account. This is what the v2 feed (`activity_suggestions` + `activity_cards`) reads.

It works with or without the old demo personas from `seed.sql`. If they exist, some of them are added as participants, so seats look real and some activities are already confirmed.

## How to run

Needs every migration first, including `20261212000008_activities_v2.sql`.

1. Supabase Dashboard → **SQL Editor** → New query.
2. Paste the whole of `seed_v2.sql` → **Run**.

It runs as `postgres`, so RLS doesn't apply. The file is one transaction: if anything fails, nothing is written. It does not work through the API with the anon or service key.

## Re-running (do it every morning of the demo)

Safe to run as often as you like. Each run:

- **Places:** upserted by fixed id (`0c270000-0000-4000-8000-0000000000NN`, NN = 01–17).
- **Activities:** adds the slots for today (only those more than 3 h away) and the next 6 days. Ids are `md5('oc27:<local date>:<slot key>')::uuid`, so a slot already created is never duplicated. Only its title, template, category, place and duration are refreshed. Past activities stay as history.
- **Persona participants:** added only to seeded activities that start in more than 3 h and have nobody yet. An activity that someone already joined is left alone.
- **Suggestions:** for **every profile**, the rows for today + the next 6 days are deleted and rebuilt. Accounts created after the run have no suggestions until you run it again.

All dates are Europe/Bucharest. The feed asks for the browser's local date.

## What it creates

### 17 places

Real places. Coordinates are approximate (about 100 m). When the street number was uncertain, only the neighborhood is given (`address` is null).

| # | Place | Kind | Used for |
|---|-------|------|----------|
| 01 | Joben Bistro (partner) | cafe | board games, cards and chess 1 la 1, coffee |
| 02 | Insomnia Café (partner) | cafe | chess 1 la 1, language exchange, board games (women only) |
| 03 | Casa de Cultură a Studenților | culture | board games in four |
| 04 | Flying Circus Pub (partner) | music | karaoke, late karaoke |
| 05 | Form Space | music | local concert |
| 06 | Cinema Victoria | culture | film + discussion |
| 07 | Cinema Arta | culture | art-house film + discussion |
| 08 | Casa Tranzit | culture | series talk, jam session |
| 09 | Fabrica de Pensule | culture | (no activities yet) |
| 10 | Parcul Central Simion Bărnuțiu | park | (no activities yet) |
| 11 | Iulius Parc | park | (no activities yet) |
| 12 | Parcul Sportiv Iuliu Hațieganu | sport | ping-pong, basketball 3x3 |
| 13 | Biblioteca Județeană Octavian Goga | library | language exchange 1 la 1 |
| 14 | Grădina Botanică „Alexandru Borza” | park | photo walk (women only, Sunday 14:00) |
| 15 | Dealul Cetățuia | park | photo walk at sunset |
| 16 | Piața Unirii | other | night photo walk, coffee and a walk |
| 17 | Teatrul Reactor | culture | improv workshop |

`is_partner` is **demo data**: there is no agreement with these venues. `opening_hours` uses `{"mon": [["10:00", "22:00"]], ...}`. A missing day means closed, and `"24:00"` means midnight.

### Activities (about 9 a day)

24 weekly slots from the habit → activity table in `docs/algoritm.md`. `is_generated = true`, `created_by = null`, `status = 'open'`.

| Habit | Activities | Format, seats |
|-------|------------|---------------|
| games | board games, board games in four, ping-pong tournament | group 3–6 / 3–4 / 3–8 |
| games (introverts) | chess 1 la 1 (every day), cards 1 la 1 | one_on_one, 2 |
| short-video | night photo walk, sunset photo walk, improv, basketball 3x3 | group 3–8 / 3–6 / 3–8 / 4–6 |
| social | coffee and conversation, language exchange 1 la 1, coffee and a walk | one_on_one, 2 |
| social | language exchange in a small group | group 2–4 |
| streaming | film + discussion, art-house film, series talk in four | group 4–10 / 4–8 / 3–4 |
| music | karaoke, late karaoke (22:00, group only), jam session, local concert | group 3–8 / 4–8 / 3–6 / 3–8 |
| women only | board games (Wed), photo walk (Sun), coffee 1 la 1 (Tue, Fri) | |

- Times are 17:00–22:00. Exceptions: two weekend photo walks start earlier (14:00, 16:00), and the late karaoke starts at 22:00 (group, ends at midnight). Everything else ends by 22:00.
- Every weekday has at least 3 open 1 la 1 activities and 4 group activities, so each social style gets its mix.
- New `template_key`s that aren't in `web/lib/templates/catalog.ts`: `ping-pong`, `card-game`, `improv`, `basketball`, `coffee-chat`, `jam-session`. Code must not call `getTemplate()` on these without a fallback, because it throws on unknown keys.

### Persona participants (only if `seed.sql` was run)

Personas 02–13, 16 and 17 (not Ana, the main login; not George, who isn't verified; not Alex, who is in Turda). Women-only activities get women only.

- 1 la 1: about a third get 1 person, so one seat is left.
- Group: 0–3 people, always with at least one free seat.
- An activity that reaches its minimum becomes `confirmed`.

### Suggestions: 5 a day for 7 days, for every profile

Same formula as `docs/algoritm.md`: `0.40·O + 0.20·H + 0.15·D + 0.15·S + 0.10·M`.

- **O (habit):** from the profile's `screen_time_hourly` (last 14 days, best 2-hour window per category, at least 30 min/day). Without phone data, from `onboarding_answers`. Without either, 0.5 for everything.
- **H (hobby):** `user_hobbies` against the activity type.
- **D (distance):** to the place, from the profile's location. Without a location, from the city center.
- **S (social style)** and **M (one person missing)**, as in the doc.

Format mix: introvert 3 one_on_one + 2 group, middle 2 + 3, extrovert 1 + 4. A user only gets activities they can see and join: women only for `gender = 'F'`, a free seat, more than 3 h away (or already confirmed), and ending by `profiles.max_activity_hour`. When a day runs short (today, late in the evening), the next day's activities fill the gap.

`reason` looks like `{"habit":"games","habit_minutes":75,"from_hour":18,"to_hour":20,"km":0.8,"note":"…"}`:

- `habit` is the category the activity replaces.
- `habit_minutes`, `from_hour` and `to_hour` appear only when the user really has that habit. Minutes come only from phone data.
- `note` is Romanian text, ready to show.

An account with no phone data and no questionnaire still gets 5 suggestions a day, with the note „Ales după program și distanță, până avem date de pe telefon.”

## Good to know

- `cancel_unfilled_activities()` (the feed calls it) cancels open activities that are still under their minimum 3 h before the start. Today's evening activities with nobody in them disappear from the feed during the afternoon. Run the seed in the morning, or join them.
- Suggestions point to activities, so they show in the feed only while the activity is visible (`activity_cards`: open/confirmed and in the future, or you joined it).

## Removing the v2 demo data

```sql
delete from public.activities
 where is_generated and created_by is null
   and place_id::text like '0c270000-0000-4000-8000-%';   -- cascades to participants and suggestions
delete from public.places where id::text like '0c270000-0000-4000-8000-%';
```
