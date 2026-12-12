# Offline Club – Supabase

Postgres schema, RLS and RPCs for the Offline Club demo. Seed/demo data lives in `seed.sql` (task OC13).

## Migrations

Apply in filename order:

| File | Contents |
|------|----------|
| `migrations/20261212000001_core_tables.sql` | `private` schema, profiles, hobbies, user_hobbies, groups, group_members, screen_time_hourly, pairing_codes |
| `migrations/20261212000002_social_tables.sql` | friend_requests, blocks, activities, activity_participants, impressions, reports, daily_suggestions |
| `migrations/20261212000003_rls.sql` | RLS on every table, helper functions, `public_profiles` view |
| `migrations/20261212000004_rpc.sql` | `create_pairing_code`, `submit_screen_time`, `mark_face_verified`, `my_confirm_code`, `confirm_activity_code` |
| `migrations/20261212000005_table_grants.sql` | Explicit table privileges for `authenticated` and `service_role` (new Supabase projects don't grant them by default); RLS still decides row access |
| `migrations/20261212000006_device_tokens.sql` | Phone pairing with device tokens: `pair_device`, `ingest_usage`, `unpair_device`, `device_tokens`; codes valid 10 minutes, max 5 wrong codes per IP per 15 minutes; drops `submit_screen_time` |
| `migrations/20261212000007_other_apps_by_category.sql` | `ingest_usage` keeps the top-10 apps by name and sums the rest per category as `_other.<category>`; every uploaded hour is replaced as a whole |
| `migrations/20261212000008_activities_v2.sql` | v2 (OC22): `places`, generated activities (category, 1 la 1 / group, min/max, place, women only, `open` → `confirmed` → `verified` / `cancelled`), `join_activity`, `leave_activity`, `cancel_unfilled_activities`, `activity_cards` view, `activity_suggestions` (5 a day), `onboarding_answers`, `profiles.max_activity_hour`, gender `X`; friend requests only after a verified activity together |

Schema changes after merge = **new** migration files only. Never edit a migration that has already been applied.

### Option A: Supabase SQL editor

Dashboard → SQL Editor → paste each file in order → Run.

### Option B: Supabase CLI

```bash
cd offline-club
supabase init          # only if supabase/config.toml doesn't exist yet
supabase link --project-ref <project-ref>
supabase db push
```

## Notes for the app code

- **Other users' profiles:** read `public_profiles` (age, gender, city, social style, `face_verified`, `trust_level`). The `profiles` table only returns your own row. Exact location, birth date, trust score and screen-time data are never exposed to other users.
- **Screen time** is readable only by its owner. Scoring and the feed (`daily_suggestions` writes) run server-side with the service role key. Never ship that key to the browser or the APK.
- **Android:** the user calls `create_pairing_code()` on the web (valid 10 minutes, single use) and types the code into the app. The app calls `pair_device(p_code, p_device_name)` with the anon key and keeps the returned device token; only its sha256 is stored. Hourly uploads go through `ingest_usage(p_token, p_rows)`; `unpair_device(p_token, p_delete_data)` disconnects. The top 10 apps per upload keep their name; the rest are summed per category as `_other.<category>`, so daily totals stay complete. The site lists phones from `device_tokens` and disconnects one with a plain `delete`.
- **Face check:** after face-api.js succeeds in the browser call `mark_face_verified()`. No selfie, photo or face descriptor is ever stored.
- **Activity codes:** `activity_participants.confirm_code` is hidden by column privileges, so select explicit columns from that table (`select=*` fails). Use `my_confirm_code(activity_id)` to show your code and `confirm_activity_code(activity_id, code)` to enter someone else's. The activity becomes `verified` once two participants have confirmed.
- **Protected columns:** users can't set their own `trust_score`, `face_verified_at`, `suspended` or `baseline_daily_minutes`; a trigger resets them. `trust_score` (and `suspended` at two confirmed reports) is maintained by the database itself (`private.refresh_trust` and triggers, migrations 0012/0020, plus a daily pg_cron refresh); don't write it from the app. The others are written with the service role.
- **Impression tags** are slugs (`punctual`, `easy_to_talk`, `good_at_chess`, `good_energy`, `organized`, `friendly`, `good_listener`, `funny`, `respectful`, `helpful`, `team_player`, `open_minded`). They must match `IMPRESSION_TAGS` in `web/lib/trust/impressions.ts` (OC6), which has the Romanian labels.
