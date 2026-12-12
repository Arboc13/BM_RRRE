# Offline Club – demo seed (`seed.sql`)

Fake users, groups and history for the demo. Built from the same personas as the static `/demo` page (`web/lib/demo/data.ts`), so the live feed tells the same story: Ana, Bogdan, Diana, Cristi and friends in Cluj-Napoca.

> **Demo only.** All demo accounts share one password. Don't run this on a project with real users.

## How to apply

The seed needs all migrations first (every file in `migrations/`, in filename order), and it must run as `postgres`. It does **not** work through the API with the anon or service key, because it writes `auth.users` directly.

**Hosted Supabase (SQL editor)**

1. Apply the migrations in order (see `README.md`).
2. Dashboard → SQL Editor → paste `seed.sql` → Run. The whole file is one transaction.
3. Then run `seed_v2.sql` (see `SEED_V2.md`). The v2 feed (`/feed`) reads only what that file creates.

**Local (Supabase CLI)**

`supabase db reset` applies the migrations and then `supabase/seed.sql` (the default `db.seed` path in `config.toml`).

**Re-running**

The file can be run as often as you like. It uses fixed UUIDs and `on conflict`. Each run:

- resets the personas' profile fields (trust score, verification, location, ...), hobbies and group memberships to the values in the file;
- deletes and regenerates the personas' screen time for the **7 days before `current_date`**. Run it again on demo day so the data is fresh;
- leaves existing auth users, activities, impressions, friend requests and blocks alone, and only adds missing ones.

## Demo logins

Password for every account: **`demo-parola-2026`** (demo value, not a secret).

Email = `<name>@demo.offlineclub.test`, lowercase, e.g. `ana@demo.offlineclub.test`.

> **Legacy v1.** The "What it shows" column and the filters in it (face verification, 20 km, shared hobby, the 0.73 / 0.49 / 0.43 scores) describe the old person feed (OC9, `/api/feed`, `/demo`). Face verification was dropped from the product. The v2 feed shows activities from `seed_v2.sql`; these personas only join some of them as participants.

| Login | Who | What it shows |
|-------|-----|---------------|
| `ana@` | F 20, middle, alergare/șah/fotografie, trust 45 (Verificat), TikTok 22–00 | **Main demo account.** Pending friend request from Ioana; has blocked Dan; in no group, so all 8 groups are feed candidates. |
| `bogdan@` | M 21, alergare/șah, trust 50, 3 km, TikTok 22–00, 6h → 4.5h/day | Ana's best match (spec: 0.73). 4 impressions (good at chess, punctual, ...). |
| `diana@` | F 22, introvert, fotografie, trust 100, 15 km, 1.5h/day | Spec example (0.49): high trust, far away, little screen time. Friends with Andreea. |
| `cristi@` | M 19, extrovert, 4 shared hobbies, trust 30, 2 km, YouTube mornings, 7h/day | Spec example (0.43): many shared hobbies, different habits. |
| `ioana@` | F 20, alergare/citit, trust 65 | Sent Ana the pending friend request. In "Fete care aleargă". |
| `mihai@` | M 23, șah/gaming, Roblox evenings | Chess partner of Bogdan (verified activity). |
| `andreea@` | F 19, introvert, fotografie/desen, trust 88 (Membru de bază) | Quiet photo group, Pinterest at night. |
| `radu@` | M 24, extrovert, alergare/drumeții, trust 72, Strava mornings | Low screen time, organised the 5K run. |
| `elena@` | F 21, introvert, șah/citit/film, Netflix + TikTok late | Quiet chess group. |
| `vlad@` | M 18 (youngest), fotografie/muzică, Spotify afternoons | Age filter edge. |
| `sara@` | F 22, extrovert, alergare/fotografie, 13 km | In both running groups. |
| `tudor@` | M 20, introvert, șah, 1 km, joined 2 days ago | **New user**: no screen time, baseline null (P = 0.5). |
| `maria@` | F 23, citit/alergare, 17 km | `share_habits = false`: the card must not show the shared habit. |
| `george@` | M 21, șah, 2 km, trust 0 | **Not face-verified**: filtered out of every feed. |
| `alex@` | M 22, alergare, Turda (~26 km) | **Too far** (> 20 km): filtered out. |
| `dan@` | M 20, fotografie, 3 km | **Blocked by Ana**: never in her feed and she is never in his. |
| `irina@` | F 21, gaming/film | **No shared hobby with Ana**: filtered out for her. |

Paul (29) from the static demo is left out: every seeded persona is 18–25.

## What's in the data

- **Hobbies:** all 17 keys of `HOBBIES` in `web/lib/templates/catalog.ts`. `name_ro` is the Romanian label. Two catalog keys contain a space, which the slug check (`^[a-z0-9_]+$`) forbids, so they are stored as `board_games` and `limbi_straine`. Map `_` ↔ space when looking them up in the templates module. No persona uses them.
- **Profiles:** 17 personas, all 18–25, M/F, all in Cluj-Napoca except Alex (Turda). Ana lives at `46.7700, 23.6000`. Everyone else sits at the same distance from Ana as on the `/demo` page. All are face-verified except George. `share_habits` is true for everyone except Maria.
- **Protected columns:** `trust_score`, `face_verified_at` and `baseline_daily_minutes` are reset by `private.profiles_guard_protected_columns()` **only** when `current_user` is `anon` or `authenticated`. The SQL editor and `supabase db reset` run as `postgres`, so the trigger doesn't fire and the seeded values are written. `trust_score` is then recomputed for every profile at the end of `seed.sql` (`private.refresh_trust`, migrations 0012/0020), so it matches the seeded history rather than the hand-set column.
- **Screen time:** `screen_time_hourly` rows for the 7 days before `current_date`, made with `generate_series`. The peak windows are copied from the `/demo` page (e.g. Ana's TikTok 22–00 at ~50 min/hour). The rest of each persona's daily total is spread over 10:00–19:59 on their main app, so the daily average matches the demo (Ana ≈ 270 min vs. baseline 300). There's ±15% deterministic jitter per day and at most 3 apps per persona. Real Android package names; `app_category` matches `web/lib/templates/categories.ts`. Tudor, George, Alex, Dan and Irina have no screen time.
- **Groups:** the 8 `/demo` groups. The quiet ones ("Șah în pauză", "Cafea și șah", "Plimbare foto prin centru") have `max_size` ≤ 4. "Fete care aleargă" is `women_only` and has only women. `created_by` is null (team-created). `hobby_id` is the group's main hobby.
- **History:** 4 verified activities (photo walk, chess café, 5K run, women's run). Ana isn't in any of them. They come with confirmed participants and 13 impressions using only the allowed tags.
- **Social:** Ioana → Ana friend request is pending. Andreea ↔ Diana are friends (accepted). Ana has blocked Dan.
- **No `daily_suggestions`:** the legacy v1 feed API (OC9, `/api/feed`) computes and stores them. The v2 feed uses `activity_suggestions`, built by `seed_v2.sql`.

## Fixed ids (for debugging)

- Personas: `de0c0000-0000-4000-8000-0000000000NN`. NN runs 01–17 in table order: 01 Ana, 02 Bogdan, 03 Diana, 04 Cristi, ..., 16 Dan, 17 Irina.
- Groups: `de0c0000-0000-4000-9000-00000000000N` (1–8).
- Activities: `de0c0000-0000-4000-a000-00000000000N` (1–4).

## Removing the demo data

```sql
delete from auth.users where email like '%@demo.offlineclub.test';  -- cascades to profiles and everything below
delete from public.groups where id::text like 'de0c0000-0000-4000-9000-%';
```
