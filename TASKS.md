# TASKS.md

Claim rules are in `AGENTS.md` section 2. Commit claims straight to `main` and push right away.

Status: `open` | `claimed` | `in-review` | `done` | `blocked: <reason>`

| ID | Task | Owner | Status | Branch | Files | Notes |
|----|------|-------|--------|--------|-------|-------|
| T1 | _example: set up project skeleton_ | | open | | | |

## Offline Club demo (`OC*`)

Spec: `Offline Club - ideea de hackathon.md` (Darius). All code lives under `offline-club/` so other demos don't collide.
Stack approved: Next.js + Tailwind (PWA, Vercel), Supabase (`@supabase/supabase-js`), face-api.js, Vitest, Kotlin for Android. Add each dependency in its own small commit.
Critical path: OC1/OC2 → OC4 → OC9 → OC11 → demo. Android track OC3 → OC7 is time-sensitive (pilot needs the APK by hour ~12).
Bonus tasks (OC16–OC19): don't claim before OC9–OC12 are `done`.

| ID | Task | Owner | Status | Branch | Files | Notes |
|----|------|-------|--------|--------|-------|-------|
| OC1 | Web skeleton: Next.js + Tailwind + PWA manifest, Vercel deploy, Vitest set up | Vasile | claimed | vasile/OC1-web-skeleton | `offline-club/web/` (scaffold, configs), `offline-club/.env.example` | Blocks everything web. Env var names only, no values. |
| OC2 | Supabase schema + RLS: profiles, hobbies, user_hobbies, groups, group_members, screen_time_hourly, pairing_codes, friend_requests, activities, activity_participants, impressions, reports, daily_suggestions | Vasile | claimed | vasile/OC2-supabase-schema | `offline-club/supabase/migrations/` | Schema changes later = new migration files only. |
| OC3 | Android: get existing screen-time Kotlin code running on a phone, POST to Supabase | | open | | `offline-club/android/` | Whoever has the existing code pushes it here. Never ship the service-role key. |
| OC4 | Auth (email/Google) + onboarding: hobbies, city, gender, social style, same-gender filter, consent screen | Vasile | claimed | vasile/OC4-auth-onboarding | `offline-club/web/app/(auth)/`, `offline-club/web/app/onboarding/` | Needs OC1, OC2. |
| OC5 | Scoring module: filters, H (plain Jaccard), T (app×hour, ±1h smoothing, cosine), P (<2h→1, new→0.5, ≥0), I, D; 7/3, 5/5, 3/7 split; 80/20 exploration | Vasile | claimed | vasile/OC5-scoring | `offline-club/web/lib/scoring/**` + tests | Pure TS, TDD. Test oracle: Ana example → Bogdan 0.73, Diana 0.49, Cristi 0.43. Can start right after OC1. |
| OC6 | Trust score + levels (Nou / Verificat / De încredere / Membru de bază), capped 0–100 | Vasile | claimed | vasile/OC6-trust-score | `offline-club/web/lib/trust/**` + tests | Points table from the spec. |
| OC7 | Android: top-10 app×hour profile (7-day avg), pairing code flow, signed APK | | open | | `offline-club/android/` | Needs OC3 + pairing RPC from OC2. APK ready by hour ~12 for the pilot. |
| OC8 | Face check: selfie vs profile photo with face-api.js, store only `verified_at` | | open | | `offline-club/web/app/verify/`, `offline-club/web/public/models/` | Add a demo override button. Never store the selfie. |
| OC9 | Feed API + UI: 10/day persisted in daily_suggestions, cards (shared hobbies, distance, level, impressions, opt-in shared habit), "Atât pentru azi" screen | Vasile | claimed | vasile/OC9-feed | `offline-club/web/app/feed/`, `offline-club/web/app/api/feed/` | Uses OC5, OC6. |
| OC10 | Activity templates: app category → activity map, quieter variants for introverts, time = shared temptation window | Vasile | claimed | vasile/OC10-activity-templates | `offline-club/web/lib/templates/**` + tests | First meeting with someone new: public places only; after 22:00 group/online only. |
| OC11 | Friend request / activity proposal / join group + 4-digit code confirmation | Vasile | claimed | vasile/OC11-activities | `offline-club/web/app/activity/`, `offline-club/web/app/api/activity/` | Activity becomes verified when codes are exchanged. |
| OC12 | Impressions (1–3 positive tags, public) + private report/block + badges on profile | Vasile | claimed | vasile/OC12-impressions-profile | `offline-club/web/app/impressions/`, `offline-club/web/app/profile/` | Profile never shows screen-time numbers. |
| OC13 | Demo data: 5–6 groups (incl. women-only), fake users incl. Ana, Bogdan, Diana, Cristi | Vasile | claimed | vasile/OC13-seed-data | `offline-club/supabase/seed.sql` | Start after OC2 is merged. |
| OC14 | Pilot stats page (aggregated, anonymized) for the pitch | | open | | `offline-club/web/app/admin/stats/` | E.g. "X people on TikTok after midnight", matches, verified activities. |
| OC15 | Mobile polish + backup demo video | | open | | `offline-club/web/app/globals.css`, `offline-club/web/components/ui/` | Late phase (hours 22–26). |
| OC16 | Bonus: activity chat, closes 24h after the activity | | open | | `offline-club/web/app/chat/` | Bonus. |
| OC17 | Bonus: temptation-window notification (button in the demo) | | open | | `offline-club/web/app/api/nudge/` | Bonus. Only for users with more than 4h/day. |
| OC18 | Bonus: liveness check (blink / head turn) on selfie | | open | | `offline-club/web/app/verify/liveness/` | Bonus. Coordinate with OC8 owner. |
| OC19 | Bonus: iPhone screenshot import (Tesseract.js OCR or manual entry) | | open | | `offline-club/web/app/import/` | Bonus. Tesseract.js needs dependency approval. |
| OC20 | Demo page `/demo`: Ana's 10 daily suggestions from fake data, with scores (H/T/P/I/D), trust levels and proposed activities, no Supabase needed | Vasile | claimed | vasile/OC20-demo-page | `offline-club/web/app/demo/**`, `offline-club/web/lib/demo/**` | Stacked on OC1, OC5, OC6, OC10 until they merge. For the mentors' review. |
| OC21 | Shared base for wave 2: server Supabase helpers (service client, user from Bearer token), client `authFetch` + `useSession`, JSON error helpers; branch combines OC1, OC2, OC5, OC6, OC10 | Vasile | claimed | vasile/OC21-wave2-base | `offline-club/web/lib/supabase/server.ts`, `offline-club/web/lib/auth/**`, `offline-club/web/lib/api/**` | Wave-2 branches (OC4, OC9, OC11, OC12, OC13) stack on this. No new dependencies: auth is client-side supabase-js, API routes read `Authorization: Bearer`. |
