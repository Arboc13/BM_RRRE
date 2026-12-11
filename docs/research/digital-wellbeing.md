# Digital wellbeing: landscape, evidence, and ideas
*Generated 2026-12-11 by 3 parallel research agents (~75 searches) for the Hermes Hackathon, Cluj-Napoca. Confidence: medium. Most product facts come from store listings and review sites, while the evidence section rests on peer-reviewed studies. **[U]** = single or self-interested source, so it isn't verified.*

## Executive summary
- **The market is crowded at the obvious end.** Whole-app blockers (Opal, Freedom, AppBlock, Cold Turkey), gamified focus apps (Forest), and since 2025 a wave of **"argue with an AI before it unlocks"** apps (Intentional, Zensi, Argue, Zario, Held, MindfulAccess…) **[U]**. Timers, virtual pets, streaks, leaderboards and AI-coach dashboards are what hackathons already produce over and over.
- **The evidence is clear and fairly narrow.** What works is a **brief pause at the moment of opening, with an easy "back out" button**, gentle friction (rather than hard lockouts, which get bypassed ~64% of the time), and **changing the environment**: removing feeds and autoplay, and batching notifications 3×/day. A usage dashboard on its own does about nothing.
- **The unsolved problems:**
  - **Durability:** friction stops working once people get used to it, and effects fade after weeks.
  - **Displacement:** block one app and the time moves to another.
  - **Bluntness:** tools block the whole app instead of just Reels and Shorts.
- **Fastest credible demo: a Chrome MV3 extension.** No approval, runs on the judges' laptops, can hide feeds, add friction, track time, and call an LLM. Second choice is a sideloaded Android APK. iOS is impractical, because the Screen Time API needs a paid developer account and weeks of Apple approval.

## 1. What already exists

| Mechanic | Examples | Notes |
|---|---|---|
| Pause before the app opens | [one sec](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409), ScreenZen, Clearspace (pushups for minutes) | Best evidence. Users report it becomes "just another tap" over time ([WhistleOut](https://www.whistleout.com/CellPhones/Guides/one-sec-app-review)) |
| Hard block / schedules | [Opal](https://apps.apple.com/app/1497465230) ($99.99/yr **[U]**), [Freedom](https://apps.apple.com/us/app/app/id1269788228), [AppBlock](https://appblock.app/free-vs-premium-appblock-features-on-android), [Cold Turkey](https://getcoldturkey.com/pricing/), Jomo | Bypassed, uninstalled, subscription anger |
| Gamification | [Forest](https://forestapp.cc/), Opal Score | Widely copied |
| Physical device | [Brick](https://www.tomsguide.com/uk/phones/brick-review) ($59), Unpluq (needs a subscription too), Bloom; free open-source NFC apps (Foqos, TapBlok) **[U]** | Upfront cost |
| Feed removal | [Unhook](https://chrome.google.com/webstore/detail/unhook-remove-youtube-rec/khncfooichmfjbepaaaebmommgaepoid/) (~800k users), DF Tube, News Feed Eradicator; mobile Reels/Shorts-only blockers: [Scrolless](https://play.google.com/store/apps/details?id=com.scrolless.app), Decafly, Scrollout | Strong on desktop, scattered on mobile, iOS barely possible |
| Minimal launchers | [Olauncher](https://www.appbrain.com/app/app.olauncher) (1M+), Niagara | Android only |
| AI gatekeeper | [Intentional](https://apps.apple.com/app/id6756160389), Zensi, Argue, Zario, [Held](https://www.producthunt.com/posts/held-your-time-protected), [MindfulAccess](https://play.google.com/store/apps/details?id=com.mindfulaccess) **[U]** | Crowded, and no independent data on whether they work |
| AI reads the feed for you | [Noscroll](https://techcrunch.com/2026/04/23/meet-noscroll-an-ai-bot-that-does-your-doomscrolling-for-you/) ($9.99/mo, X + news digests), Twigest, XTrack | New (Apr 2026), little competition yet |
| Social accountability | Screen Time Buddy, Friend Controls (friends approve extra time), Limito (stakes) **[U]** | Small apps, no big player |
| Built into the phone | Apple Screen Time ("Ignore Limit"), Google Digital Wellbeing (grayscale bedtime) | Trivial to bypass |
| Dumbphones | [Light Phone III](https://9to5google.com/2025/03/27/minimalist-light-phone-3-launches-with-a-maximalist-799-price/) ($799) | Niche, growing **[U]** |

**Top complaints:**
1. Too easy to bypass ("Ignore Limit", force-stop, Safe Mode).
2. Temporary unlocks become the new habit.
3. The pause wears off.
4. Too rigid, so people uninstall.
5. Subscription fatigue.
6. Silently stops blocking after OS updates (Opal) **[U]**.
7. Blocks the whole app when people only want Reels/Shorts gone. The reverse also happens: **first-hand, from a teammate who uses ScreenZen daily**, blocking the Reels tab in Instagram/YouTube on the phone does *not* remove the Reels/Shorts that show up in the main feed. Blocking by *surface* (a tab) leaks; the short-video *content* needs to be blocked wherever it appears.
8. Time just moves to another app.

## 2. What the evidence says

| Intervention | Result | Source |
|---|---|---|
| Pause plus a "dismiss" button (one sec) | **−57% app opens** over 6 weeks. In a follow-up experiment the *dismiss button* drove the effect, and the reflective message did nothing. No control group, and the study was co-authored by one sec's creator | [PNAS 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409), [CHI 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf) |
| Touch friction vs timed lockout | Friction: opens down to 78% of baseline. Lockout: 95%, **bypassed ~64%** of the time. Total phone use unchanged, so the time moved elsewhere | [InteractOut, CHI 2024](https://arxiv.org/html/2401.16668v2) |
| Limits you set yourself | −22 min/day (−17%). About 31% of social media use comes from self-control problems | [Allcott et al., AER 2022](https://www.nber.org/papers/w28936) |
| Grayscale | Screen time fell right away, **but unlocks didn't**, and wellbeing didn't improve | [RCT 2023](https://repositorio.ie.edu/entities/publication/78b87732-5c0d-494a-9769-bdfd4a501297/full), [2024](https://dare.uva.nl/id/aabe2259-4c55-4b25-968f-43fbcdf1ed8e) |
| Notification batching | **3×/day** improved attention, mood and sense of control. Hourly did little, and *zero notifications raised anxiety and FOMO* | [Fitz et al. 2019](https://static1.squarespace.com/static/57a40c19414fb54f51f8095f/t/614a55faa7b89e25f4e48ad1/1632261627146/2019+Fitz+Batching.pdf) |
| Feed removal | Helped people stay on task, but raised fear of missing information | [Lyngs et al., CHI 2020](https://arxiv.org/abs/2001.04180) |
| Autoplay and recommendations | Reduce sense of control. Search and playlists support it | [Lukoff et al., CHI 2021](https://arxiv.org/pdf/2101.11778) |
| Facebook deactivation | +60 min/day freed, +0.09 SD wellbeing. Meta-analyses: small (d≈0.2) to none | [Allcott 2020](https://www.nber.org/papers/w25514.pdf), [Liu 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC11939267/) |
| Usage dashboard alone | No reduction | [same RCT](https://repositorio.ie.edu/entities/publication/78b87732-5c0d-494a-9769-bdfd4a501297/full) |
| Self-control tools in general | Work short term, **not shown to work long term** | [TOCHI 2023 review](https://elite.polito.it/news/2023/05/31/tochi-dscts) |

Habitual, mindless sessions are the ones people find least meaningful ([Lukoff 2018](https://faculty.washington.edu/alexisr/meaninglessPhoneUse.pdf)). So **measure mindless opens, not minutes.**

**Why this is timely:**
- **EU:** the EU's preliminary finding that TikTok's infinite scroll, autoplay and push notifications breach the Digital Services Act (Feb 2026) ([EC](https://digital-strategy.ec.europa.eu/en/news/commission-preliminarily-finds-tiktoks-addictive-design-breach-digital-services-act)). This matters for a Romanian jury, since Romania is in the EU. There's also the proposed EU Digital Fairness Act **[U on date]**.
- **New York:** the SAFE for Kids Act takes effect 25 Jan 2027 ([NY AG](https://ag.ny.gov/press-release/2026/attorney-general-james-and-governor-hochul-release-final-safe-kids-act-rules)).
- **Australia:** the under-16 ban ([eSafety](https://esafety.gov.au/newsroom/media-releases/platforms-restrict-access-to-47-million-under-16-accounts-across-australia)).
- **Schools:** phone bans in 37+ US states ([EdWeek](https://www.edweek.org/technology/do-student-cellphone-bans-improve-academic-achievement/2026/05)).

## 3. What we can build in a hackathon (36h)

| Platform | Can do | Blockers |
|---|---|---|
| **Chrome MV3 extension** | Block or redirect URLs, hide page elements, track time, on-device Gemini Nano ([Prompt API](https://developer.chrome.com/docs/extensions/ai/prompt-api)) or a cloud LLM | Desktop only. Gemini Nano needs a strong machine |
| **Android (sideloaded APK)** | UsageStats, overlays, AccessibilityService, notification listener | Play Store has strict Accessibility rules ([policy](https://support.google.com/googleplay/android-developer/answer/10964491)), which don't matter for a demo |
| **iOS** | Screen Time API; the [Shortcuts trick](https://tutorials.one-sec.app/en/articles/3262210) one sec uses | Paid dev account; distribution needs Apple approval taking weeks ([forum](https://developer.apple.com/forums/thread/806301)); usage data can't leave the sandbox |
| **Desktop tracking** | [ActivityWatch](https://activitywatch.net/) (open source, local REST API) | Tracking only, no blocking |

## 4. Ideas, ranked
*Inferences built on the findings above.*

1. **Friction that adapts so it doesn't wear off.** The pause changes with context: how many times you've opened the app today, time of day, recent slips. It escalates gently (pause → slower scrolling → stripped-down page) instead of locking you out, and the "back out" button is always the biggest thing on screen. It targets the #1 open problem (durability) using the #1 evidenced mechanic. *Build:* Chrome extension. *Risk:* looks like one sec unless the adaptation is visible in the demo.
2. **Keep the useful part, strip the hook.** Keep search, subscriptions and DMs; remove Shorts/Reels, autoplay and endless recommendations; and add **stopping points** to infinite scroll ("end of page 3, continue?"). This answers complaint #7, and it's the Lukoff finding put into practice. Unlike ScreenZen, it removes short videos *inside the main feed* too, not just the Reels tab. *Risk:* Unhook already covers YouTube on desktop, so differentiate with stopping points and multi-site coverage.
3. **A digest that replaces the feed.** An LLM reads the feeds and channels you actually care about and delivers a bounded digest 3×/day (the evidenced batching rhythm), while the live feed stays stripped. It fixes the fear of missing information that feed removal causes, and Noscroll proves demand at $9.99/mo. *Risk:* scraping logged-in feeds is fragile, so demo it on one source (e.g. YouTube subscriptions or RSS).
4. **Intent sessions that follow you across apps.** You state an intent when you start ("reply to Ana, 5 min"), and the tool tracks drift **across all sites/apps** and closes the session when you're done. This addresses displacement, which per-app tools ignore. Prior work: [arXiv 2510.14513](https://arxiv.org/abs/2510.14513) (22 users). *Risk:* close to the crowded AI-gatekeeper space, so the pitch has to be "a session, not a gate".
5. **Notification batching on Android.** A notification listener holds non-urgent alerts and delivers them 3×/day. Solid evidence and easy to demo, but less flashy.

**Avoid:** plain timers and blockers, virtual pets and streaks, leaderboards, a usage dashboard on its own, "AI asks why you're opening Instagram" without a twist, and mental-health claims. Claim "fewer mindless opens", which the evidence supports.

**Suggested combination for 36h:** a Chrome extension built from ideas 1 + 2, with an "intentional vs mindless opens" counter as the demo metric. Idea 3 is a stretch goal if there's time.

## 5. Leads to look into next
- **Get this year's rules from the organizers** ([Societatea Hermes](https://hackathon.societatea-hermes.ro/), [2023 edition at UBB](https://www.cs.ubbcluj.ro/hermes-hackathon-2/)): the exact duration, judging criteria, and whether a working demo or a pitch carries more weight. We found nothing for 2025/2026 online.
- **Ask 5 classmates** which *part* of which app hooks them, and when. This gives the pitch a real user insight.
- **Read in full:** InteractOut (friction design), arXiv 2510.14513 (intent plus LLM drift detection), and the Lukoff CHI 2021 paper (which YouTube features hurt sense of control).
- **Install and try** Unhook, ScreenZen and one sec for 10 minutes each, so we don't rebuild them.
- **Check whether recent Android or iOS releases** added native notification summaries or batching. If they did, idea 5 is weaker.

## Gaps
- No first-hand Reddit (r/nosurf) threads; the complaints come from articles that summarize Reddit.
- Prices vary by source.
- The AI-gatekeeper apps have no independent reviews.
- The full meta-analysis effect sizes weren't accessible.
