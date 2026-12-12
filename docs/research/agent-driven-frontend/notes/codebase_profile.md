# Offline Club / OutThere: codebase and frontend profile

All sources are files in the local repo at `C:/Users/kissd/Documents/Darius/Personal/BM_RRRE`. Paths below are relative to that root, with `file:line` where useful. Snapshot: `main` @ 4a91a33 (13 Dec 2026). Code was read, not run: no build, no browser, no screenshots. The pitch PDF could not be rendered because poppler is not installed.

## 1. Product, target user, core flows and screens (built vs planned)

### Takeaway
OutThere (internal and repo name "Offline Club") is a Romanian-language web app (Next.js PWA) for 18–25 year-olds in Cluj. A small Android collector app uploads hourly app-category usage. The site detects "habits" (category + 2 h window), then shows **5 activities a day** (1-on-1 or group, at real Cluj places), each scheduled inside your scroll window. Users join; the activity confirms at a minimum headcount. They meet and verify with a 4-digit code, then leave impressions, add friends and see "time won". Most MVP flows exist as real pages. Chat, push notifications and the iPhone import are not built.

### Cited Findings
- Tagline "Nu-ți luăm ce-ți place, îl mutăm în lumea reală." The audience is students and young people aged 18–25 in Cluj. The Android app learns which apps you use and when. The site auto-creates 1-on-1 or group activities for people with the same habit in the same window. — [offline-club/README.md:3-9](offline-club/README.md)
- 7-step flow: (1) account: hobbies, city, gender, social style, max hour, habit questionnaire; (2) connect the phone with a code and grant Usage Access; (3) habits detected, e.g. "Jocuri, luni–joi, 18:00–20:00"; (4) 5 activities a day; (5) join, confirmed at the minimum, otherwise cancelled 3 h before; (6) meet and confirm with a 4-digit code; (7) impressions, friends, time won on the profile. — [offline-club/README.md:13-21](offline-club/README.md)
- In-app spec: a short time-won count-up animation on every open; the feed shows **one activity per screen with navigation**; join / invite friends / withdraw; when the minimum is reached the group chat opens; after the meeting come the code, impressions and "adaugă ca prieten". — [offline-club/docs/flux.md](offline-club/docs/flux.md) (§3)
- "No-phone challenge": offered when you use the phone after your max hour, or when no activity fits. If you succeed you get 7 activities tomorrow instead of 5. The demo simulates it with a button. — [offline-club/docs/flux.md](offline-club/docs/flux.md) (§4)
- MVP list: account and profile, Android collector, habit profile ("statistică frumoasă, nu monotonă", max 5 habits), generator, 15–20 predefined places, feed of 5, join/withdraw, invite friends, 4-digit code, trust score + badges + time won, time-won animation, impressions + add friend, "same gender only" filter plus women-only activities, no-phone challenge. Bonus: activity group chat (opens at confirmation, closes 24 h after), phone notifications. Pitch only: "Ora Offline", venue partnerships, ID verification, iPhone. — [offline-club/docs/functionalitati.md](offline-club/docs/functionalitati.md)
- Key product decisions: the site **is** the product ("layout lat, merge și pe telefon"); Android only collects data. No face verification, no Google login, no pilot. Social style is set only in profile settings and is **not shown on the activities page**. The feed shows one activity at a time. — [offline-club/docs/decizii.md](offline-club/docs/decizii.md) (12 Dec entries)
- The hamster mascot was first excluded ("fără hamster"), then reinstated by team decision for points and a shop. — [TASKS.md:44](TASKS.md) vs [TASKS.md:75](TASKS.md) (OC49 note: "acum vrem mascota")
- Positioning: between screen-time apps (BePresent, Opal, Scrollscore) and offline-social apps (Timeleft, Meetup, Bumble BFF). "Replace the habit, don't ban it." — [offline-club/docs/idee.md](offline-club/docs/idee.md)
- Real routes that exist in `web/app` (signed-in pages are wrapped by `PageShell` → `RequireAuth`):
  - `/` landing ([app/page.tsx](offline-club/web/app/page.tsx))
  - `/login`, `/signup` ([app/(auth)/](offline-club/web/app/(auth)/AuthForm.tsx))
  - `/onboarding`: multi-step profile form plus habit questionnaire steps Phone/When/Less/Hour ([app/onboarding/OnboardingForm.tsx:12,55,272-296](offline-club/web/app/onboarding/OnboardingForm.tsx))
  - `/conectare`: phone pairing code + device status ([app/conectare/PairingPanel.tsx](offline-club/web/app/conectare/PairingPanel.tsx))
  - `/panou`: usage dashboard with "Obiceiuri găsite", per-hour chart, "Ultimele 7 zile", "Pe categorii", "Aplicațiile tale de top", and an empty state "Niciun telefon conectat" ([app/panou/Dashboard.tsx:125-272](offline-club/web/app/panou/Dashboard.tsx))
  - `/feed` ("Azi"): TimeWonIntro overlay, then the one-at-a-time card carousel with a "Ziua ta" sidebar and a ChallengeBanner ([app/feed/page.tsx](offline-club/web/app/feed/page.tsx), [FeedView.tsx](offline-club/web/app/feed/FeedView.tsx))
  - `/activity` ("Activitățile mele"): upcoming/past lists, invites, friend requests ([MyActivities.tsx:54,76](offline-club/web/app/activity/MyActivities.tsx), [SocialCards.tsx:112,185](offline-club/web/app/activity/SocialCards.tsx))
  - `/activity/[id]`: detail, 4-digit CodeExchange, InviteFriends, SafetyBox ("Siguranță", share-location text) ([ActivityView.tsx](offline-club/web/app/activity/[id]/ActivityView.tsx))
  - `/impressions/[activityId]`: "Cum a fost?" tag form + private report panel ([ImpressionsClient.tsx:169](offline-club/web/app/impressions/[activityId]/ImpressionsClient.tsx))
  - `/profile`: upcoming, impressions, hobbies, badges, friends, trust level, points card, hamster, settings ([OwnProfile.tsx:286-585](offline-club/web/app/profile/OwnProfile.tsx))
  - `/profile/[id]`: "Ce spun alții", common hobbies, badges ([OtherProfile.tsx:125-133](offline-club/web/app/profile/[id]/OtherProfile.tsx))
  - `/provocare`: no-phone challenge ([ChallengeView.tsx](offline-club/web/app/provocare/ChallengeView.tsx))
  - `/magazin`: hamster shop, "Îmbracă-ți hamsterul" ([ShopView.tsx:135](offline-club/web/app/magazin/ShopView.tsx))
  - `/tema`: theme showcase with sample data, no login ([app/tema/page.tsx](offline-club/web/app/tema/page.tsx))
  - `/demo`, `/demo2`, `/demo3`: fake-data prototypes with no Supabase. `/demo3` was the "approved visual model" with tabs Azi/Profil/Locuri/Cum funcționează ([demo3/DemoV3.tsx:16-21](offline-club/web/app/demo3/DemoV3.tsx)).
- Not built / open: activity chat OC16 (no `app/chat/`; chat appears only as sample copy in `/tema` [tema/page.tsx:117](offline-club/web/app/tema/page.tsx)), temptation-window notification OC17, iPhone screenshot import OC19, mobile polish + backup video OC15. The generator OC26 is still "claimed" by Mihael with no remote branch. — [TASKS.md:34-38,52](TASKS.md)
- Suggestions are created by a DB function when the feed opens (`ensure_my_suggestions`), not only by seeding. — [TASKS.md:70](TASKS.md) (OC44); function list in `offline-club/supabase/migrations/*`

### Inferences
- The product's emotional core is the habit → activity transformation ("în loc de 2 h de jocuri pe telefon") and the "time won" metric. The landing hero already dramatizes this ([app/page.tsx:430-489](offline-club/web/app/page.tsx)), and a redesign should keep it central.
- "Anti-feed" constraint: a finite 5-card day with "Atât pentru azi" closure. The UI must deliberately avoid infinite scroll and engagement bait.
- Because no generator is merged (OC26), the live feed depends on seeded or auto-built suggestions. Empty states matter a lot for real new users.

### Gaps
- No user research or personas beyond "boboci" (first-year students) in Cluj.
- Whether the "interval vs ora maximă" and "max habits 5 vs 1–3" questions are settled. `decizii.md` still lists them as open, though OC43 implemented max 5.

## 2. Web frontend stack

### Takeaway
Next.js 16.5.1 App Router, React 19.3.1, TypeScript, Tailwind CSS v4.3.3 (CSS-first `@theme`, via `@tailwindcss/turbopack`), Vitest 5. There is **no component library**, no state library, no animation library and no chart library. Charts are hand-rolled, motion is plain CSS, and state is local `useState`. Supabase is used client-side only via `@supabase/supabase-js` (singleton browser client). Most pages are client components that call Supabase/RPC directly. A few Next API routes exist.

### Cited Findings
- `package.json` dependencies: `@supabase/supabase-js ^2.120.0`, `next 16.5.1`, `react 19.3.1`, `react-dom 19.3.1`. devDependencies: `@tailwindcss/turbopack 4.3.3`, `@types/node ^24.19.5`, `@types/react ^19`, `@types/react-dom ^19`, `eslint ^10`, `eslint-config-next 16.5.1`, `tailwindcss 4.3.3`, `typescript ^5`, `vitest ^5.1.2`. Scripts: dev/build/start/lint/test (`vitest run`). — [offline-club/web/package.json](offline-club/web/package.json)
- `web/AGENTS.md` warns: "This is NOT the Next.js you know… breaking changes… Read the relevant guide in `node_modules/next/dist/docs/`." — [offline-club/web/AGENTS.md](offline-club/web/AGENTS.md)
- Fonts are loaded via `next/font/google`: Inter (`--font-inter`, body and headings, matching the Android app) and Geist Mono. `<html lang="ro">`. Metadata title is "OutThere", description "Rețeaua socială care vrea să o închizi.", themeColor `#1e3d30`. — [offline-club/web/app/layout.tsx](offline-club/web/app/layout.tsx)
- Supabase browser client: a singleton `createClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY)`. — [offline-club/web/lib/supabase/client.ts](offline-club/web/lib/supabase/client.ts). Session comes from the `useSession()` hook (`getSession` + `onAuthStateChange`) — [lib/auth/useSession.ts](offline-club/web/lib/auth/useSession.ts). Auth guard is the client-side `RequireAuth`, which redirects to `/login?next=` — [lib/auth/RequireAuth.tsx](offline-club/web/lib/auth/RequireAuth.tsx). Decision: "Sesiunea pe site rămâne în browser (`supabase-js`); `@supabase/ssr` nu e necesar." — [docs/decizii.md](offline-club/docs/decizii.md)
- Server helpers (service client, user from Bearer token), `authFetch`, and JSON error helpers. The API routes read `Authorization: Bearer`. — [TASKS.md:40](TASKS.md) (OC21); routes `app/api/activity/*`, `app/api/feed/*`, `app/api/impressions/summary`.
- Env var names: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. — [offline-club/.env.example](offline-club/.env.example)
- File structure: `app/_ui/` holds the shared design layer (`ui.tsx`: Card, CardTitle, Logo, Backdrop(null), Confetti, PageTitle; `styles.ts`: inputClass, primaryButton, secondaryButton, alertError, alertInfo; `PageShell.tsx`, `SiteHeader.tsx`, `HomeActions.tsx`, `HamsterNote.tsx`, `EventPhoto.tsx` + `eventPhotos.ts`, `icons.tsx` (133 lines of inline SVG icons), `motion.css`, `useDialogFocus.ts`, `useReducedMotion.ts`). Each feature folder has `page.tsx` (server, metadata) + a big client view + `logic.ts`/`present.ts`/`data.ts` + tests. `lib/` holds pure TS domain modules: activities, challenge, habits, points, profile, scoring, shop, templates, trust, demo/demo2/demo3. — `git ls-files` of offline-club/web
- Feature code size: total UI ~8.5k lines in feature `.tsx`. Largest files: OnboardingForm 628, OwnProfile 619, ChallengeView 564, ActivityView 498, PairingPanel 390, FeedView 353. — `wc -l` over app/*
- Charts in `/panou` are custom (`app/panou/charts.tsx`, 235 lines), with no chart dependency. — [package.json](offline-club/web/package.json), [app/panou/charts.tsx](offline-club/web/app/panou/charts.tsx)
- Images: Unsplash event photos mapped by `template_key` (`public/photos/events/*.webp`, 19 photos: board, chess, coffee, karaoke, yoga…). Hamster layered skins are in `public/brand/hamster/*.webp` (fur, body, hat, eyes, neck, hand, back, feet, ears). — `git ls-files`; [TASKS.md:73](TASKS.md) (OC47)
- Rule: no new dependencies without team approval. — [AGENTS.md](AGENTS.md) §7
- Tests: 436 automated tests were cited in the pitch; Vitest counts of 391–482 appear across tasks. — [docs/pitch.md](offline-club/docs/pitch.md) slide 9; [TASKS.md:71,85](TASKS.md)
- Deployed demo URL: `outthere-three.vercel.app`. — [docs/pitch.md](offline-club/docs/pitch.md)

### Inferences
- A frontend redesign can stay within the existing stack (Tailwind v4 tokens + `_ui` primitives). Adding shadcn/Radix, framer-motion or a chart lib requires explicit team approval under AGENTS.md §7.
- Pure-TS `lib/` modules plus `present.ts` presenters are well separated from views, so restyling views carries low logic risk.
- The site is fully client-rendered behind auth (RequireAuth shows "Se încarcă…" first), so every signed-in page has a session flash.

### Gaps
- `next.config.ts`, `tsconfig.json` and `eslint.config.mjs` contents were not inspected.
- I did not confirm whether a service worker / offline PWA caching exists. Only `manifest.ts` was found.

## 3. Current UI look: pages, tokens, colors, fonts, branding, copy, orientation

### Takeaway
The visual system is mid-migration and inconsistent. Global tokens follow the OC39 "Joacă" theme for the OutThere brand: cream `#fcf6e6`, forest ink `#1e3d30`, hamster orange `#fda245`, mint/butter/blush accents, pill buttons and Inter. But pages still hardcode the older `/demo3` look (green→emerald→teal animated gradients, `stone-*` neutrals, amber/sky/rose/violet chips). The theme fakes consistency by **remapping Tailwind's green/emerald/teal/stone palettes** in `globals.css`. The full "Joacă" card style (mint cards with stacked butter/blush layers, orange sticker badge) appears only on `/tema`. All copy is Romanian. Layout is desktop-first ("layout lat") with responsive fallbacks.

### Cited Findings
- `globals.css` tokens: `--background #fcf6e6`, `--foreground #1e3d30`; `--color-ink #1e3d30`, `--color-cream #fcf6e6`, `--color-fur #fda245`, `--color-outline #7a3e12`, `--color-mint #bfe8d2`, `--color-butter #fde68a`, `--color-blush #ffb8a3`. Font tokens `--font-sans`/`--font-display` = Inter, `--font-mono` = Geist Mono. Headings use letter-spacing −0.02em. — [offline-club/web/app/globals.css](offline-club/web/app/globals.css)
- Explicit tech-debt comment: "pages hardcode green/emerald/teal/stone classes in ~300 places, so the theme remaps those palettes here instead of touching every page. Upgrade path: semantic tokens (bg-accent, text-muted) page by page." The green, emerald and teal scales all map to the same forest-green ramp (50 `#f0f6f1` … 800 `#1e3d30` … 950 `#0e1e17`), and stone maps to a warm cream ramp. — [globals.css](offline-club/web/app/globals.css) (comment block above the second `@theme`)
- The brand tokens (`ink/fur/mint/butter/blush/cream`) are used in very few real files: HamsterNote 2, HomeActions 3, FeedView 1, ProfileHamster 1, ShopView 7, PointsCard 4, compared with 14 in `/tema`. — grep over app/ (excluding demo*)
- Off-palette Tailwind colors (amber/sky/rose/violet/red/orange…) hardcoded per file: profile/parts.tsx 15, page.tsx 12, ActivityView 10, OwnProfile 8, ChallengeView 7, PairingPanel 7, SafetyPanel 5, and others. — grep. Examples: avatar colors `bg-amber-200 / bg-sky-200 / bg-rose-200 / bg-violet-200` and trust level chips `verified: bg-sky-50`, `core: bg-amber-50` ([profile/parts.tsx:13-16,36-38](offline-club/web/app/profile/parts.tsx)). Status badges are open = amber, confirmed = green, verified = sky, cancelled = stone ([feed/present.ts:92-97](offline-club/web/app/feed/present.ts)).
- Animated gradient (`oc-gradient bg-gradient-to-br from-green-600 via-emerald-600 to-teal-700`), the old demo3 look, is still on the landing hero card ([page.tsx:385,465](offline-club/web/app/page.tsx)), the auth side panel ([(auth)/layout.tsx:16](offline-club/web/app/(auth)/layout.tsx)) and the pairing code panel ([conectare/PairingPanel.tsx:162](offline-club/web/app/conectare/PairingPanel.tsx)). It also appears in the feed progress bar and dots ([FeedView.tsx:181,234](offline-club/web/app/feed/FeedView.tsx)). 21 `bg-gradient-to` uses across real pages.
- Theme intent (OC39): "stilul „Joacă”: fundal alb, carduri colorate rotunjite, Bricolage Grotesque, butoane-pastilă închise la culoare". The model is "varianta C din canvasul de design al lui Matei". — [TASKS.md:65](TASKS.md). Later OC51 replaced the fonts (Nunito + Fredoka → Inter) — [TASKS.md:77](TASKS.md). So the shipped font is Inter, not Bricolage.
- `/tema` showcase: the feed card is `rounded-[28px] bg-mint` with stacked `bg-butter` and `bg-blush` layers behind it, an orange `bg-fur` rotated circular sticker "−2 h de jocuri pe telefon", white pill chips (time, distance, seats, "+30 semințe"), avatar stack, "De ce tu:" line, and a round "Sari peste" X button + pill "Mă înscriu". The sidebar has cards "Timp câștigat 6 h 40 min", "Hamsterul tău 340 semințe" with a progress bar, and the app icon. It also shows a HamsterNote toast. — [app/tema/page.tsx:22-117](offline-club/web/app/tema/page.tsx)
- The real feed card ignores that style. It uses a photo header on `bg-green-950` with black/35 pills, then a white body with Facts (Când/Unde/Locuri + seat bar with a min marker), "Cine mai vine" as trust-level groups, a collapsible "De ce ți-o propunem", and a "Mă înscriu" CTA with confetti on confirmation. There is no skip button. — [feed/SuggestionCard.tsx:36-175](offline-club/web/app/feed/SuggestionCard.tsx)
- Shared primitives: `Card` = `rounded-3xl border border-stone-200 bg-white p-5` + scroll-reveal. `CardTitle` = small uppercase stone-500 label. `PageTitle` = emerald-700 eyebrow + `text-4xl sm:text-5xl` h1. `primaryButton` = full-width `rounded-full bg-ink` bold white. `secondaryButton` = `border-2 border-ink` white pill. `inputClass` = `rounded-2xl border-2` with a fur focus ring. — [_ui/ui.tsx](offline-club/web/app/_ui/ui.tsx), [_ui/styles.ts](offline-club/web/app/_ui/styles.ts)
- `PageShell`: `bg-stone-50`, sticky `SiteHeader`, `main` max-w-7xl (or 5xl), footer "Atât pentru azi. Ne vedem offline." — [_ui/PageShell.tsx](offline-club/web/app/_ui/PageShell.tsx)
- `SiteHeader`: Logo (links to `/panou`), pill nav with Azi `/feed`, Activitățile mele `/activity`, Panou `/panou`, Profil `/profile`, Telefon `/conectare` (active = `bg-stone-900 text-white`), an email avatar (md+ only) and an "Ieși" button. — [_ui/SiteHeader.tsx:10-16,32-70](offline-club/web/app/_ui/SiteHeader.tsx)
- Logo = the hamster-peek PNG over the live-text wordmark "OutThere". — [_ui/ui.tsx:45-54](offline-club/web/app/_ui/ui.tsx). Brand assets: `public/brand/{logo.png,icon.png,hamster-peek.png,hamster-wave.png}`.
- Motion is plain CSS in `motion.css`: fade-up, pop, slide-next/prev (carousel), grow-x/y (bars), confetti, bob, toast, pulse ring, lift-on-hover, photo wipe-in, scroll-timeline reveal. Everything is disabled under `prefers-reduced-motion`. Blobs and shine are explicitly hidden in OC39. — [_ui/motion.css](offline-club/web/app/_ui/motion.css)
- Icons: custom inline SVG set (Dice, Gamepad, People, Phone, Clock, Calendar, Pin, Sprout, Close, Chat, Tv, Headphones…). OC46 removed emoji from the wave-3 pages. — [_ui/icons.tsx](offline-club/web/app/_ui/icons.tsx); [TASKS.md:72](TASKS.md). Emoji remain in `/demo3` copy, e.g. "Salut! Abia aștept 🙂" ([demo3/DemoV3.tsx:23](offline-club/web/app/demo3/DemoV3.tsx)).
- Branding is split between OutThere and Offline Club. The root metadata and pitch say "OutThere" ([layout.tsx](offline-club/web/app/layout.tsx); [docs/pitch.md](offline-club/docs/pitch.md) "Pitch: OutThere (Offline Club)"), but "Offline Club" remains in:
  - the PWA manifest (`name/short_name: "Offline Club"`, `theme_color #15803d`, `background_color #ffffff`, placeholder `icon.svg`) ([app/manifest.ts](offline-club/web/app/manifest.ts))
  - the AuthForm copy "Bine ai revenit în Offline Club." ([(auth)/AuthForm.tsx:69](offline-club/web/app/(auth)/AuthForm.tsx))
  - page titles for login, signup, activity, activity/[id], conectare, impressions, magazin, onboarding, panou, profile, profile/[id]
  - PairingPanel install step ([conectare/PairingPanel.tsx:36](offline-club/web/app/conectare/PairingPanel.tsx))
  - the "partener Offline Club" reason line ([feed/present.ts:70](offline-club/web/app/feed/present.ts))
  - the 18+ validation message ([onboarding/validate.ts:102](offline-club/web/app/onboarding/validate.ts))
  - share text ([activity/logic.ts:175](offline-club/web/app/activity/logic.ts), [api/activity/_lib/activity.ts:274,281](offline-club/web/app/api/activity/_lib/activity.ts))

  OC54/OC59 (in review) fix part of this. — [TASKS.md:80,85](TASKS.md)
- Points currency naming is inconsistent: "semințe" (seeds) on `/tema` ([tema/page.tsx:41,97](offline-club/web/app/tema/page.tsx)) vs "bănuți" (coins) in the shop and profile ([magazin/ShopView.tsx:35,122](offline-club/web/app/magazin/ShopView.tsx), [profile/PointsCard.tsx:18](offline-club/web/app/profile/PointsCard.tsx)).
- Copy language: Romanian throughout, informal "tu", warm and short, e.g. "Ce faci azi în loc de telefon?", "Mă înscriu", "Te-am trecut pe listă. Îți spunem când se confirmă.", "Gata, e confirmată! Ne vedem acolo." — [FeedView.tsx:169](offline-club/web/app/feed/FeedView.tsx), [SuggestionCard.tsx:142,163](offline-club/web/app/feed/SuggestionCard.tsx)
- Orientation: "site-ul e produsul (layout lat, merge și pe telefon)" ([docs/decizii.md](offline-club/docs/decizii.md)). Layouts use `lg:grid-cols-[minmax(0,1fr)_340px]` main + sidebar ([FeedView.tsx:177](offline-club/web/app/feed/FeedView.tsx)). The auth page is a split screen with the story panel shown only at `lg` ([(auth)/layout.tsx:15-16](offline-club/web/app/(auth)/layout.tsx)). The feed supports swipe, arrow keys and dots ([FeedView.tsx:86-96,186-248](offline-club/web/app/feed/FeedView.tsx)). There is no dark mode: 0 `dark:` classes outside the demos.
- Android shares the brand: `brand_cream #FCF6E6`, `brand_ink #1E3D30`, Inter TTFs, hamster PNGs, mint/butter/peach cards and pill buttons. — [android/app/src/main/res/values/colors.xml](offline-club/android/app/src/main/res/values/colors.xml); [android/README.md](offline-club/android/README.md) "Aspect (OC48)"

### Inferences
- The fastest coherent redesign is to finish the OC39 migration: replace the remapped green/emerald/teal/stone classes with semantic tokens, and apply the `/tema` card language to the real `SuggestionCard`, landing, auth and pairing panel. The `globals.css` comment names exactly this upgrade path.
- The Android app is already closer to the brand than the website (mint/butter cards, hamster notes), so it can serve as a reference for the target look.

### Gaps
- Matei's design canvas ("varianta C") is not in the repo. Pitch slide visuals could not be rendered. No Figma links were found.
- There are no screenshots of the current site in the repo.

## 4. Android app role and data hand-off

### Takeaway
The Android app is a single-screen Kotlin collector with no feed. It pairs with the user's web account through a 6-character code shown on `/conectare`, exchanges it for a device token, and uploads hourly per-app minutes plus 7–10 days of history to Supabase via Postgres RPC. The web app then reads `screen_time_hourly` to compute habits and the dashboard.

### Cited Findings
- Pairing: the site calls `create_pairing_code()` (valid 10 min, single use). The phone calls `pair_device(p_code, p_device_name)` and receives a device token; the server stores only its sha256 in `device_tokens`. After 5 wrong codes per IP the IP is blocked for 15 min. Uploads go through `ingest_usage(p_token, p_rows)` with the anon key. Top 10 apps are stored by name and the rest aggregated as `_other.<categorie>`. An hour that is re-sent replaces the old one. Unpairing happens from the app via `unpair_device(p_token, p_delete_data)` or from the site (delete on `device_tokens`). — [offline-club/docs/arhitectura.md](offline-club/docs/arhitectura.md) "Aplicația Android colector"
- Data sent: app package, category (from `ApplicationInfo.category` plus a custom list, e.g. TikTok → short video), day, hour, minutes. No content. — [docs/arhitectura.md](offline-club/docs/arhitectura.md); [android/README.md](offline-club/android/README.md)
- Single screen, built in code without AppCompat. The user moves through:
  - step 1 "Acces la datele de utilizare" (opens settings)
  - step 2 "Introdu codul de pe site" plus a "Conectează" button
  - step 3 "Trimitere automată"
  - a connected state: hamster note "Ești conectat!", "Azi pe telefon" stats, device row, banners for battery optimization / access revoked
  - a disconnect dialog with optional data deletion

  — [android/.../MainActivity.kt:128-275,370-411](offline-club/android/app/src/main/java/ro/offlineclub/collector/MainActivity.kt)
- Hourly sync uses WorkManager. The demo was tested on a Samsung A56. `applicationId` is `ro.outthere.collector`. — [TASKS.md:74](TASKS.md) (OC48)
- The web `/conectare` page shows the code panel ("Pasul 3 din aplicație", "Codul tău de conectare"), "Telefonul tău" status, and "Ce pleacă de pe telefon". Device disconnect uses `window.confirm`. — [conectare/PairingPanel.tsx:162-172,245,278,378](offline-club/web/app/conectare/PairingPanel.tsx)
- `android/README.md` still names the old `submit_screen_time` RPC (stale; fix pending in OC60). — [android/README.md](offline-club/android/README.md); [TASKS.md:86](TASKS.md)
- Verified in a real-device test: the first pairing sent 324 rows, and phone and site totals matched to the minute. — [docs/pitch.md](offline-club/docs/pitch.md) slide 9

### Inferences
- The pairing → "first data arrived" moment is the key activation step. The web UI should make it feel live: there is already polling on `/conectare`, which OC55 fixes.

### Gaps
- Push notifications from the server to the phone are unbuilt (bonus, OC17).

## 5. Data model driving the UI

### Takeaway
Supabase Postgres with RLS, plus many RPCs. The UI reads mostly from views (`activity_cards`, `public_profiles`, `hamster_shop`) and per-user tables. It mutates through RPCs (join/leave/invite/confirm code/challenge/buy item) rather than direct writes.

### Cited Findings
- Tables:
  - core: `profiles`, `hobbies`, `user_hobbies`, `groups`, `group_members`, `screen_time_hourly`, `pairing_codes`, `device_tokens`, `private.pair_attempts`
  - social and activities: `places`, `activities`, `activity_participants`, `activity_withdrawals`, `activity_suggestions`, `daily_suggestions`, `activity_invites`, `friend_requests`, `blocks`, `impressions`, `reports`, `onboarding_answers`, `challenges`
  - gamification: `point_events`, `hamster_items`, `hamster_outfits`
  - settings: `private.app_settings`
  - views: `activity_cards`, `public_profiles`, `hamster_shop`

  — `create table` / `create view` statements in [offline-club/supabase/migrations/](offline-club/supabase/migrations/)
- Public RPCs used by the UI: `create_pairing_code`, `pair_device`, `ingest_usage`, `unpair_device`, `ensure_my_suggestions`, `join_activity`, `leave_activity`, `invite_to_activity`, `respond_invite`, `my_confirm_code`, `confirm_activity_code`, `offer_challenge`, `respond_challenge`, `finish_challenge`, `simulate_challenge_success`, `demo_mode`, `buy_hamster_item`, `set_hamster_item`, `refresh_my_points`, `verified_activity_count`, `cancel_unfilled_activities`, `mark_no_shows`. — migrations
- Activity status flow: `open` → `confirmed` (at the minimum) → `verified` (code exchanged), or `cancelled` 3 h before. Format: one-on-one or group, with min/max participants and women-only. — [docs/arhitectura.md](offline-club/docs/arhitectura.md) "Migrarea v2"; [TASKS.md:48](TASKS.md)
- Feed card fields consumed: `title`, `format`, `status`, `women_only`, `starts_at`, `duration_minutes`, `place_name`, `place_neighborhood`, `place_is_partner`, `joined_count`, `min_participants`, `max_participants`, `participants[]` (trust level only), `i_joined`, `template_key`/`category` (photo). The `reason` object includes habit info for "în loc de X". — [feed/SuggestionCard.tsx](offline-club/web/app/feed/SuggestionCard.tsx)
- Scoring: 0.40·O (habit-time overlap) + 0.20·H (hobby) + 0.15·D (distance ≤5 km) + 0.15·S (social style) + 0.10·M (closeness to min). 5 per day, with the 1-on-1/group split by social style. — [TASKS.md:51](TASKS.md) (OC25); [docs/pitch.md](offline-club/docs/pitch.md)
- Trust: levels with thresholds 0/15/35/50 (after fixes). No-show −15, late withdrawal −5. The profile never shows others' numbers, and cards show only trust levels ("Vezi doar nivelul de încredere al fiecăruia, nu scorul"). — [TASKS.md:69](TASKS.md); [SuggestionCard.tsx:111](offline-club/web/app/feed/SuggestionCard.tsx)
- Privacy rules affecting UI: screen-time data is visible only to its owner, and other users' profiles come from `public_profiles`. — [docs/arhitectura.md](offline-club/docs/arhitectura.md)

### Inferences
- The UI is RPC-centric, so a redesign can change presentation freely as long as it keeps the `lib/activities` / `lib/challenge` / `lib/points` query functions.

### Gaps
- I did not read the exact column lists of `activity_cards` or the `reason` JSON shape.

## 6. Weaknesses and gaps in the current frontend

### Takeaway
The main problems are visual inconsistency (three design generations coexisting: demo3 gradients, remapped palettes, and the OC39 "Joacă" theme only on `/tema`), the OutThere/Offline Club naming split, a nav that omits Shop and Challenge, desktop-first navigation without a real mobile pattern, uneven loading/error states, and missing features (chat). Accessibility basics are better than average: aria labels, reduced-motion handling, live regions and focus management exist.

### Cited Findings
- **Theme debt:** about 300 hardcoded green/emerald/teal/stone classes are remapped instead of using semantic tokens ([globals.css](offline-club/web/app/globals.css) comment). Off-palette amber/sky/rose/violet chips appear in many files (see §3). The real feed card does not use the `/tema` card style ([SuggestionCard.tsx:41](offline-club/web/app/feed/SuggestionCard.tsx) vs [tema/page.tsx:27](offline-club/web/app/tema/page.tsx)).
- **Dead or legacy primitives:** `Backdrop()` returns null but is still imported by the landing and auth pages ([_ui/ui.tsx:56-59](offline-club/web/app/_ui/ui.tsx); [page.tsx:371](offline-club/web/app/page.tsx); [(auth)/layout.tsx:46](offline-club/web/app/(auth)/layout.tsx)). Auth uses `bg-white/85 backdrop-blur` glass cards, left over from demo3 ([(auth)/layout.tsx:50](offline-club/web/app/(auth)/layout.tsx)). `HomeActions` duplicates the button classes instead of using `styles.ts` ([_ui/HomeActions.tsx:6-9](offline-club/web/app/_ui/HomeActions.tsx)).
- **Branding split:** "Offline Club" remains in the manifest, page titles and copy (§3). The manifest uses the old green `#15803d`, a white background and a placeholder `icon.svg` ([app/manifest.ts](offline-club/web/app/manifest.ts)). "semințe" vs "bănuți" (§3).
- **Navigation:** the header links are only Azi, Activitățile mele, Panou, Profil, Telefon ([SiteHeader.tsx:10-16](offline-club/web/app/_ui/SiteHeader.tsx)). `/magazin` is reachable only from the profile cards ([magazin/ProfileHamster.tsx:36](offline-club/web/app/magazin/ProfileHamster.tsx), [profile/PointsCard.tsx:126](offline-club/web/app/profile/PointsCard.tsx)), and `/provocare` only from the feed's ChallengeBanner ([feed/ChallengeBanner.tsx:93,127](offline-club/web/app/feed/ChallengeBanner.tsx)). The logo links to `/panou`, not `/feed`, even though the spec says the feed is the core ([SiteHeader.tsx:34](offline-club/web/app/_ui/SiteHeader.tsx)). On mobile the nav is a horizontally scrolling pill row (`overflow-x-auto`), with no bottom tab bar or menu, and the email avatar is hidden below md ([SiteHeader.tsx:35,49](offline-club/web/app/_ui/SiteHeader.tsx)).
- **Sign-out bug:** "Ieși" stays stuck if `signOut` errors, because there is no try/finally ([SiteHeader.tsx:25-29](offline-club/web/app/_ui/SiteHeader.tsx); listed in OC60, [TASKS.md:86](TASKS.md)).
- **Loading states are inconsistent:** the feed, activity, impressions and challenge pages have skeletons with `aria-busy` + `animate-pulse`, but `/panou` shows plain "Se încarcă…" text ([panou/Dashboard.tsx:120](offline-club/web/app/panou/Dashboard.tsx)), and so do onboarding ([OnboardingForm.tsx:161](offline-club/web/app/onboarding/OnboardingForm.tsx)), profile ([profile/parts.tsx:109](offline-club/web/app/profile/parts.tsx)), shop ([magazin/ShopView.tsx:53](offline-club/web/app/magazin/ShopView.tsx)) and pairing ([conectare/PairingPanel.tsx:172,250](offline-club/web/app/conectare/PairingPanel.tsx)). On top of that, `RequireAuth` shows a bare "Se încarcă…" before every signed-in page ([lib/auth/RequireAuth.tsx:19-21](offline-club/web/lib/auth/RequireAuth.tsx)).
- **Error handling gaps:**
  - `useSession` has no `.catch` (OC55 fix in review) ([lib/auth/useSession.ts:21-23](offline-club/web/lib/auth/useSession.ts); [TASKS.md:81](TASKS.md)).
  - A profile with no `profiles` row shows an error instead of redirecting to onboarding ([TASKS.md:86](TASKS.md), OC60).
  - `ActivityView` fails completely if `loadMyParticipations` errors, and does not refresh after the code exchange ([TASKS.md:86](TASKS.md)).
  - `/conectare` buttons can stay stuck on error, and polling continues after connection or while the tab is hidden ([TASKS.md:81](TASKS.md), OC55).
  - The device disconnect uses a native `window.confirm` ([conectare/PairingPanel.tsx:378](offline-club/web/app/conectare/PairingPanel.tsx)).
- **Empty states:** the feed has a good empty state (connect phone + complete profile CTAs) ([FeedView.tsx:310-353](offline-club/web/app/feed/FeedView.tsx)), and `/panou` has "Niciun telefon conectat" ([Dashboard.tsx:159](offline-club/web/app/panou/Dashboard.tsx)). There is no evidence of a guided first-run sequence (signup → onboarding → conectare → feed) beyond these CTAs.
- **Feed UX vs spec:** there is no skip/dismiss action on the real card. `/tema` shows one ("Sari peste", [tema/page.tsx:61-66](offline-club/web/app/tema/page.tsx)). The spec's withdraw button lives on the activity detail page, not on the card.
- **Accessibility:**
  - Positives: `aria-live` slide announcements, `aria-current` on dots and list, keyboard arrows, swipe that ignores buttons ([FeedView.tsx:86-96,173-175,186-237](offline-club/web/app/feed/FeedView.tsx)); `aria-expanded`/`aria-controls` on "De ce ți-o propunem" ([SuggestionCard.tsx:118-134](offline-club/web/app/feed/SuggestionCard.tsx)); focus moved to the heading on onboarding step change ([OnboardingForm.tsx:147-154](offline-club/web/app/onboarding/OnboardingForm.tsx)); a dialog focus hook ([_ui/useDialogFocus.ts](offline-club/web/app/_ui/useDialogFocus.ts)); reduced motion throughout ([_ui/motion.css](offline-club/web/app/_ui/motion.css)).
  - Concerns: 14 uses of `text-[10px]`/`text-[11px]` micro-text (grep); low-contrast `text-stone-400` helper copy (e.g. [FeedView.tsx:249](offline-club/web/app/feed/FeedView.tsx), [PageShell.tsx:15](offline-club/web/app/_ui/PageShell.tsx)); white text on photo backdrops relies on a `black/35` pill overlay ([SuggestionCard.tsx:45-57](offline-club/web/app/feed/SuggestionCard.tsx)); the "Mă înscriu" button falls back to secondary styling when you can't join, without explaining why on the button itself ([SuggestionCard.tsx:157-164](offline-club/web/app/feed/SuggestionCard.tsx)).
- **Missing features with UI impact:** group chat (OC16 open), notifications (OC17), iPhone import (OC19), "Ora Offline", and a places map ("Locuri" tab exists only in `/demo3`, [demo3/PlacesView.tsx](offline-club/web/app/demo3/PlacesView.tsx)).
- **Stale references:** OC15 lists `offline-club/web/components/ui/`, which does not exist (`ls components` fails). The real shared folder is `app/_ui/`. `web/README.md` is the default create-next-app README (fix pending in OC58). — [TASKS.md:34](TASKS.md); [offline-club/web/README.md](offline-club/web/README.md)
- **Large monolithic client components** (OnboardingForm 628, OwnProfile 619, ChallengeView 564 lines) make restyling harder. — `wc -l`

### Inferences
- Priorities for a "better frontend": (1) one semantic token system and one card language applied to every real page; (2) a mobile-first navigation (bottom tabs: Azi / Activități / Profil, plus a hamster/shop entry) while keeping a wide desktop layout; (3) unified skeleton/error/empty components in `_ui`; (4) finish the rename to OutThere; (5) a clear activation funnel (signup → onboarding → pair phone → first feed).

### Gaps
- No Lighthouse/axe audit was run and contrast ratios were not measured. The globals comment claims white text passes 4.5:1 from green-500 up.
- There was no visual check of how pages render at mobile widths.

## 7. Frontend-related TASKS.md items, owners, open work

### Takeaway
Most UI tasks are done by Vasile (built most pages) and Matei (OC39 theme, OC46 no-emoji, OC47 photos/motion). Darius has several in-review fix PRs (OC54, OC55, OC59, OC60) that touch UI files. Mihael owns the hamster/shop (OC61, OC63 claimed). Open frontend items with no owner: OC15 mobile polish + backup demo video, OC16 chat, OC17 notification, OC19 iPhone import.

### Cited Findings
- **Done:**
  - Vasile: OC4 auth/onboarding, OC9 feed v1 (replaced), OC11 activities + code, OC12 impressions/profile, OC20/29/31 demos, OC24 onboarding questionnaire, OC28 feed v2, OC32 profile v2, OC33 `/conectare`, OC35 site redesign to demo3 look, OC36 `/panou`, OC41 challenge + time-won animation, OC42 impressions + invites, OC51 Inter font.
  - Matei: OC39 UI rework "Joacă" + `/tema`, OC46 no-emoji, OC47 photos + motion.
  - Mihael: OC49 points, OC50 hamster shop.
  - Darius + Vasile: OC48 Android OutThere rebrand.

  — [TASKS.md:23-77](TASKS.md)
- **In review (Darius):**
  - OC54 favicon/manifest/"Offline Club" auth texts (PR #10)
  - OC55 `/conectare` + auth fixes (PR #11)
  - OC58 docs (PR #14)
  - OC59 fixes in habits/profile/impressions/feed present/activity logic
  - OC60 fixes in SiteHeader/OwnProfile/ActivityView + Android

  — [TASKS.md:80-86](TASKS.md)
- **Claimed:** OC26 generator (Mihael, the branch is missing on the remote; Darius asked about it), OC61 hamster fit and OC63 remove items (Mihael). — [TASKS.md:52,87,89](TASKS.md)
- **Open, unowned:** OC15 "Mobile polish + backup demo video", which targets `globals.css` and a nonexistent `components/ui/`; OC16 chat (`app/chat/`); OC17 nudge (`app/api/nudge/`); OC19 iPhone import (`app/import/`). — [TASKS.md:34-38](TASKS.md)
- File-ownership rule: `_ui/**` and `globals.css` were owned by OC35 (Vasile) and then OC39 (Matei) and OC51 (Vasile). Any redesign touching them needs a claim in TASKS.md and a heads-up. — [TASKS.md:61,65,77](TASKS.md); [AGENTS.md](AGENTS.md) §4

### Inferences
- A new frontend effort should be claimed as a new task (or OC15 expanded), split into PRs under 300 lines (AGENTS.md §5), and coordinated with Darius's in-review PRs that touch the same files (SiteHeader, OwnProfile, ActivityView, conectare, manifest).

### Gaps
- PR review status on GitHub was not checked (read-only, no `gh` calls).

## 8. Design docs, mockups, pitch and demo requirements

### Takeaway
There are no formal design docs or mockups in the repo beyond the in-code `/tema` page (OC39 theme showcase) and the `/demo3` prototype (the earlier approved model). Matei's external design canvas ("varianta C") is referenced but not present. The pitch defines a strict 2-minute, 3-screen live demo: phone app → habit profile → feed + join → time won.

### Cited Findings
- Pitch: 10 min + 5 min Q&A, presented by Matei, 14 slides in `docs/pitch/OutThere-pitch.pdf`. Slide 8 "Demo live", 2 min: a pre-logged-in account on `outthere-three.vercel.app` and a phone already paired. "Nu naviga prin 12 ecrane, doar 3 momente": (1) the phone app ("nu are nimic de arătat"), (2) the habit profile ("aici scrie că stau pe jocuri seara"), then the feed with the matching activity and "Înscrie-te", (3) time won. The no-phone challenge is shown optionally with the simulate button. The backup is screenshots on slide 8. — [offline-club/docs/pitch.md](offline-club/docs/pitch.md) (slide 8, "Pregătire cu 10 minute înainte")
- Key lines the UI could echo: "OutThere nu-ți ia ce-ți place. Îl mută în lumea reală."; "TikTok câștigă când stai pe telefon. Noi câștigăm când ieși din casă."; "Nu-ți luăm telefonul. Îți dăm un motiv să-l lași jos."; "Ne vedem offline." — [docs/pitch.md](offline-club/docs/pitch.md) slides 6, 11, 14
- "Nu e tot o aplicație pe care stai? — Nu. Ai 5 activități pe zi și nimic de derulat." — [docs/pitch.md](offline-club/docs/pitch.md) Q&A
- Safety features to surface in the UI: public or partner places only, the trust score, a "doar femei" filter, reporting, and "Trimite unui prieten unde sunt" (SafetyBox share). — [docs/pitch.md](offline-club/docs/pitch.md); [activity/[id]/SafetyBox.tsx](offline-club/web/app/activity/[id]/SafetyBox.tsx); [docs/siguranta.md](offline-club/docs/siguranta.md) (not read in detail)
- Visual model history: `/demo3` was declared "modelul vizual al listei aprobate" (README) → OC35 ported it to real pages → OC39 replaced it with the "Joacă" theme (variant C from Matei's design canvas) → OC51 switched fonts to Inter. — [offline-club/README.md:23](offline-club/README.md); [TASKS.md:61,65,77](TASKS.md)

### Inferences
- A frontend redesign should optimise the three demo moments first: the habit profile on `/panou` or the profile, the feed card + join with its confirmation celebration, and the time-won reveal. These must look strong on a projected laptop screen (wide layout), and ideally on a phone too.

### Gaps
- The contents of the pitch PDF (slide visuals, demo screenshots) could not be viewed: PDF rendering is unavailable (poppler missing).
- `docs/siguranta.md`, `docs/algoritm.md` and `docs/autentificare-offline-club.md` were only skimmed or not read; they are not essential to the frontend.
