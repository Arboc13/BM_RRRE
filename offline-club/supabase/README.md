# Offline Club – Supabase

Postgres schema, RLS and RPCs for the Offline Club demo (product name: OutThere). Demo data: `seed.sql` has the v1 personas (OC13, see `SEED.md`); `seed_v2.sql` has the places, the activities for the next 7 days and the daily suggestions that `/feed` reads (OC27, see `SEED_V2.md`). Run them in that order, after all migrations. Without `seed_v2.sql` the feed is empty.

## Migrations

Apply in filename order:

| File | Contents |
|------|----------|
| `migrations/20261212000001_core_tables.sql` | `private` schema, profiles, hobbies, user_hobbies, groups, group_members, screen_time_hourly, pairing_codes |
| `migrations/20261212000002_social_tables.sql` | friend_requests, blocks, activities, activity_participants, impressions, reports, daily_suggestions |
| `migrations/20261212000003_rls.sql` | RLS on every table, helper functions, `public_profiles` view |
| `migrations/20261212000004_rpc.sql` | `create_pairing_code`, `submit_screen_time` (dropped in 0006), `mark_face_verified` (unused, see below), `my_confirm_code`, `confirm_activity_code` |
| `migrations/20261212000005_table_grants.sql` | Explicit table privileges for `authenticated` and `service_role` (new Supabase projects don't grant them by default); RLS still decides row access |
| `migrations/20261212000006_device_tokens.sql` | Phone pairing with device tokens: `pair_device`, `ingest_usage`, `unpair_device`, `device_tokens`; codes valid 10 minutes, max 5 wrong codes per IP per 15 minutes; drops `submit_screen_time` |
| `migrations/20261212000007_other_apps_by_category.sql` | `ingest_usage` keeps the top-10 apps by name and sums the rest per category as `_other.<category>`; every uploaded hour is replaced as a whole |
| `migrations/20261212000008_activities_v2.sql` | v2 (OC22): `places`, generated activities (category, 1 la 1 / group, min/max, place, women only, `open` → `confirmed` → `verified` / `cancelled`), `join_activity`, `leave_activity`, `cancel_unfilled_activities`, `activity_cards` view, `activity_suggestions` (5 a day), `onboarding_answers`, `profiles.max_activity_hour`, gender `X`; friend requests only after a verified activity together |
| `migrations/20261212000009_mark_no_shows.sql` | `mark_no_shows()` (OC30): after the code window closes (`starts_at` + 24 h), participants of a `verified` activity who never confirmed get `no_show = true`; the activity pages call it before reading |
| `migrations/20261212000010_challenge.sql` | OC41: phone-free challenge (`challenges`, `offer_challenge`, `accept_challenge`, `finish_challenge`, bonus suggestions) |
| `migrations/20261212000011_impressions_invite.sql` | OC42: `verified_activity_count`, `activity_invites`, `invite_to_activity`, `dismiss_activity_invite`, impression/friend RPCs & RLS without service role |
| `migrations/20261212000012_trust_rules.sql` | OC43: database-maintained trust score (`private.compute_trust`, `private.refresh_trust`, triggers for verified activities, impressions, no-shows, late withdrawals, confirmed reports) and 4-digit code window in `confirm_activity_code` |
| `migrations/20261212000013_auto_suggestions.sql` | OC44: `ensure_my_suggestions()` builds daily `activity_suggestions` automatically for every account on feed load |
| `migrations/20261212000014_points.sql` | Points, "bănuți" (OC49): `point_events`, triggers that award points for verified activities, first meetings and impressions, `refresh_my_points()` for the weekly screen-time drop; values mirror `web/lib/points/rewards.ts` |
| `migrations/20261212000015_hamster_shop.sql` | Hamster shop (OC50): `hamster_items`, `hamster_outfits`, `hamster_shop` view, `buy_hamster_item()`, `set_hamster_item()`; item ids match `web/lib/shop/catalog.ts` |
| `migrations/20261212000016_security.sql` | OC52 (in review): `mark_face_verified` no longer callable by users; `confirm_activity_code` allows 5 wrong codes per 15 minutes, only from 30 minutes before the start to 24 h after, and rejects `proposed` activities; 4-digit codes from a cryptographic source; the per-IP limit in `pair_device` without a race |
| `migrations/20261212000017_privacy.sql` | OC53 (in review): `activity_cards` hides activities of blocked users and applies the same-gender filter both ways; a trigger on `activity_participants` refuses joins across a block or the same-gender filter; gender can't change once set; impressions readable only by the people involved; participants who didn't create an activity can only change its status |
| `migrations/20261212000018_impressions_privacy.sql` | OC59 (in review): `impression_tag_counts(p_user)` SECURITY DEFINER summary + `impressions_select_party` RLS so impression rows stay private to `from_user`/`to_user` |
| `migrations/20261212000020_trust_rules_fixes.sql` | OC43 review fixes: rescaled trust levels (`0/15/35/50` for the 60-point max without face check), daily `pg_cron` trust refresh, deterministic locking, updated `activity_cards` / `public_profiles` thresholds |
| `migrations/20261212000021_impressions_fixes.sql` | OC42 review fixes: attendance checks (`confirmed_at is not null and not no_show`) on impressions, friend requests, and `verified_activity_count`; hardened `invite_to_activity` (two-sided `same_gender_only` and participant blocks) |
| `migrations/20261212000022_challenge_fixes.sql` | OC41 review fixes: `private.app_settings` `demo_mode` gate (defaults to `false`), non-stuck offer loop, concurrency lock + `suspended` check, two-sided `same_gender_only` and introvert group cap on bonus suggestions |
| `migrations/20261212000023_suggestions_fixes.sql` | OC44 review fixes: up to 5 habits, two-sided `same_gender_only`, observed-span weekday averages, Haversine clamp, excludes already-joined activities |

0016–0018 live on in-review PRs (OC52, OC53, OC59) and are not in `main` until merged. Apply migrations in filename order: `0012` before `0016` (both define `confirm_activity_code`), and `0017` before `0020` (so `0020` rewrites `activity_cards` on top of `0017`'s privacy filters). For live demos that use the challenge simulation buttons, set `demo_mode = true` in `private.app_settings` after `0022`.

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
- **Screen time** is readable only by its owner. The v2 feed reads `activity_suggestions` (built by `seed_v2.sql` for now) through `activity_cards`. `daily_suggestions` is legacy (the OC9 person feed, `web/app/api/feed`), written server-side with the service role key. Never ship that key to the browser or the APK.
- **Android:** the user calls `create_pairing_code()` on the web (valid 10 minutes, single use) and types the code into the app. The app calls `pair_device(p_code, p_device_name)` with the anon key and keeps the returned device token; only its sha256 is stored. Hourly uploads go through `ingest_usage(p_token, p_rows)`; `unpair_device(p_token, p_delete_data)` disconnects. The top 10 apps per upload keep their name; the rest are summed per category as `_other.<category>`, so daily totals stay complete. The site lists phones from `device_tokens` and disconnects one with a plain `delete`.
- **Face check:** dropped from the product (see `docs/decizii.md`). `mark_face_verified()` and `face_verified_at` are leftovers; nothing in the site calls it, and OC52 (0016) revokes it from users.
- **Activity codes:** `activity_participants.confirm_code` is hidden by column privileges, so select explicit columns from that table (`select=*` fails). Use `my_confirm_code(activity_id)` to show your code and `confirm_activity_code(activity_id, code)` to enter someone else's. The activity becomes `verified` once two participants have confirmed. With OC43 (0012) and OC52 (0016), a code is accepted only from 30 minutes before the start to 24 h after, with at most 5 wrong codes per 15 minutes.
- **Protected columns:** users can't set their own `trust_score`, `face_verified_at`, `suspended` or `baseline_daily_minutes`; a trigger resets them. `trust_score` (and `suspended` at two confirmed reports) is maintained by the database itself (`private.refresh_trust` and triggers, migrations 0012/0020, plus a daily `pg_cron` refresh); don't write it from the app. The others are written with the service role.
- **Impression tags** are slugs (`punctual`, `easy_to_talk`, `good_at_chess`, `good_energy`, `organized`, `friendly`, `good_listener`, `funny`, `respectful`, `helpful`, `team_player`, `open_minded`). They must match `IMPRESSION_TAGS` in `web/lib/trust/impressions.ts` (OC6), which has the Romanian labels.
