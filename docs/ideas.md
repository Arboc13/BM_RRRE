# Ideas

All our current ideas in one place. Evidence and sources: [research/digital-wellbeing.md](research/digital-wellbeing.md) and [research/jarvis-agent.md](research/jarvis-agent.md). Add new ideas at the bottom, using the same shape.

| # | Idea | One line | From |
|---|---|---|---|
| 1 | [Quick game swap](#1-quick-game-swap) | A 30-second game replaces the scroll, then the app closes | team |
| 2 | [Jarvis goal coach](#2-jarvis-goal-coach) | Knows your goals, sees your usage, reminds you at the moment you drift, recaps in the evening | mentor |
| 3 | [Strip the hook](#3-strip-the-hook) | Keep the useful part of the app, remove Shorts/Reels *everywhere* | research |
| 4 | [Adaptive friction](#4-adaptive-friction) | A pause that changes with context so you don't get used to it | research |
| 5 | [Feed digest](#5-feed-digest) | An AI reads your feeds and sends a short digest 3×/day | research |
| 6 | [Intent sessions](#6-intent-sessions) | Say what you're here for, and it tracks drift across all apps | research |
| 7 | [Notification batching](#7-notification-batching) | Hold non-urgent notifications and deliver them 3×/day | research |

**These combine well:** Jarvis (2) is the brain. Strip the hook (3), adaptive friction (4) and the quick game (1) are what happens at the moment you open a site. All of it fits in one Chrome extension, plus a small backend.

---

## 1. Quick game swap
**Pitch:** You reach for Reels because you want a quick hit. Instead you get a 30-second game that gives you that quick reward, ends on its own, and closes the app for you.

**How it works:**
1. You open a flagged site (Instagram, YouTube Shorts, TikTok).
2. A one-round mini game (~20–30 s) appears instead.
3. It ends with a satisfying finish.
4. The **biggest button is "Done, close"**; a small "open anyway" link stays available.
5. Log whether you closed or continued.

**Exists already, as a toll to unlock:**
- [ThinkFirst](https://apps.apple.com/mx/app/thinkfirst-block-learn/id6755898960) (a better score buys more time)
- [Second Thought](https://apps.apple.com/app/id6749641307) (math, blackjack, Plinko)
- [Quizwall](https://apps.apple.com/us/app/-/id6757762700), [Hopopop](https://apps.apple.com/app/id6759603313) (quizzes)
- [Free Time](https://apps.apple.com/us/app/-/id6747683001)

All are vendor listings, with no independent evidence. **Our twist:** the game is where you end up, not a way through, so winning never unlocks anything.

**Why it might work:**
- In the one sec study, the "back out" option drove the −57% drop in opens ([PNAS 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)). Offering "close" when you feel *satisfied* may make it easier to take. That's our hypothesis.
- Almost nothing on the market redirects the urge rather than blocking it.
- "Replace the routine" habit advice is mostly popular psychology; we found no study testing it for phone checking.

**Risks:**
- **The game becomes the new habit:** one round only, no levels or streaks, no "play again", and a cap per hour.
- **Score feels like an unlock:** never tie it to access.
- **Annoying, so people uninstall:** keep "open anyway" available and let people choose the game.
- **"Dopamine hit" is pop-neuroscience:** pitch it as "a quick, satisfying reward".

**36h build:**
- Chrome extension overlay with 2–3 tiny HTML canvas games in plain JS.
- "Done" closes the tab (`chrome.tabs.remove`).
- Demo metric: **"closed after the game 7 of 9 times today"**.

## 2. Jarvis goal coach
**Pitch:** Jarvis knows what *you* said matters. When you drift, it reminds you, briefly and kindly, and you decide. Every evening it tells you in 3 lines where your time went compared with your goals.

**How it works:**
1. Write 1–3 goals plus an if-then plan ("If I open YouTube during study hours, I pause and decide").
2. ActivityWatch tracks apps and sites locally.
3. On a flagged site, an overlay shows your goal, today's time on that category, and close / continue.
4. An LLM writes an evening goal-vs-actual recap, sent by Telegram.

**What's new:**
- Trackers (Rize, RescueTime, Timing) don't know your goals.
- Assistants (ChatGPT Pulse, Gemini Daily Brief) don't see app usage.
- Goal apps (Jettie, Zensi) are tiny iOS apps with no usage data.

Joining stated goals with measured usage looks unclaimed.

**Evidence:**
- Monitoring progress towards a goal works (d=0.40, 138 RCTs).
- Tracking without a goal doesn't reduce screen time.
- Intrusive reminders cause pushback.
- No large trial shows an LLM coach working.

So the AI's job is framing and reflection, with rare nudges.

**Risks:**
- **Creepiness:** stay local and send the LLM per-category totals only. No screenshots.
- **Nudge fatigue:** nudge only on flagged sites, plus the evening digest.
- **Desktop-only demo:** mention an Android companion as next step.

**36h build:** architecture and A–E work split in [research/jarvis-agent.md §3](research/jarvis-agent.md).

## 3. Strip the hook
**Pitch:** Keep YouTube search, subscriptions and Instagram DMs. Lose Shorts, Reels, autoplay and endless recommendations, **wherever they show up**.

**How it works:**
- Hide short-video *content* in the feed, sidebar and search results, not just the Reels/Shorts tab.
- Turn off autoplay.
- Add stopping points to infinite scroll ("End of page 3. Continue?").

**Why:**
- **First-hand:** in ScreenZen, blocking the Reels tab still leaves Reels/Shorts in the main feed.
- Autoplay and recommendations reduce sense of control ([Lukoff CHI 2021](https://arxiv.org/pdf/2101.11778)).
- Removing feeds helped people stay on task ([Lyngs CHI 2020](https://arxiv.org/abs/2001.04180)).

**Exists already:** [Unhook](https://chrome.google.com/webstore/detail/unhook-remove-youtube-rec/khncfooichmfjbepaaaebmommgaepoid/) and DF Tube (YouTube, desktop). New: stopping points, several sites, and blocking content in the feed.

**Risks:**
- Site markup changes, so keep the selectors in one config file.
- Fear of missing out, so pair it with idea 5.

**36h build:** content scripts plus a `MutationObserver`.

## 4. Adaptive friction
**Pitch:** The pause before Instagram works, until you get used to it. Ours adapts so it stays noticeable.

**How it works:**
- A short pause with a big "back out" button.
- It adapts to how many times you've opened the site today, the time of day, and recent slips.
- It escalates gently (pause → slower scrolling → stripped-down page) instead of locking you out.

**Evidence:**
- A pause plus dismiss gave −57% opens ([PNAS 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)).
- Lockouts get bypassed ~64% of the time ([InteractOut](https://arxiv.org/html/2401.16668v2)).
- The one sec pause becomes "just another tap" over time ([WhistleOut](https://www.whistleout.com/CellPhones/Guides/one-sec-app-review)).

**Exists already:** fixed pauses (one sec, ScreenZen, Clearspace).

**Risks:** looks like a one sec clone unless the adaptation is visible in the demo.

**36h build:** an overlay plus an escalation level in `chrome.storage`.

## 5. Feed digest
**Pitch:** An AI reads the channels you care about and sends a short digest 3×/day, while the live feed stays stripped.

**Why:**
- 3×/day batching improved attention and mood; zero notifications raised anxiety ([Fitz 2019](https://static1.squarespace.com/static/57a40c19414fb54f51f8095f/t/614a55faa7b89e25f4e48ad1/1632261627146/2019+Fitz+Batching.pdf)).
- It fixes the fear of missing out that feed removal causes.

**Exists already:** [Noscroll](https://techcrunch.com/2026/04/23/meet-noscroll-an-ai-bot-that-does-your-doomscrolling-for-you/) ($9.99/mo), Twigest, XTrack.

**Risks:** scraping logged-in feeds is fragile, so demo it on one RSS source.

**36h build:** stretch goal on top of idea 3: RSS → LLM → Telegram.

## 6. Intent sessions
**Pitch:** Say what you're there to do ("reply to Ana, 5 min"). It notices drift across all sites and closes the session when you're done.

**Why:**
- Blocking one app moves the time to another ([InteractOut](https://arxiv.org/html/2401.16668v2)).
- Prior work: [arXiv 2510.14513](https://arxiv.org/abs/2510.14513).

**Risks:**
- Close to the crowded "argue with an AI to unlock" apps.
- Overlaps with idea 2, so it's probably a feature of Jarvis.

**36h build:** an intent prompt plus a session timer plus a domain→category drift check.

## 7. Notification batching
**Pitch:** Non-urgent notifications arrive together 3×/day. Calls and allow-listed people still come through.

**Why:** 3×/day batching helped, hourly didn't, and zero raised anxiety ([Fitz 2019](https://static1.squarespace.com/static/57a40c19414fb54f51f8095f/t/614a55faa7b89e25f4e48ad1/1632261627146/2019+Fitz+Batching.pdf)).

**Risks:**
- Phones may already summarise notifications natively, so check first.
- Less flashy.
- Needs Android, which doesn't fit a Chrome-first plan.

**36h build:** Android `NotificationListenerService`, sideloaded APK.
