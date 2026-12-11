# The "Jarvis" idea: a personal AI that tracks your goals and app use
*Generated 2026-12-11 by 2 research agents. A mentor suggested it: an AI agent that knows your goals, tracks which apps you use and your habits, and reminds you of your goals, what you've done, and where you wasted time. **[U]** = single or vendor-only source, so it isn't verified. This builds on [digital-wellbeing.md](digital-wellbeing.md).*

## TL;DR
- **Most of the pieces already exist, separately.**
  - Usage tracking (Rize, RescueTime, Timing, ActivityWatch).
  - AI summaries of your day (Timing, Dayflow, Rize).
  - Proactive morning briefs based on goals and calendar (ChatGPT Pulse, Gemini Daily Brief).
  - Goal-tied nudges on the phone (Jettie, Zensi) **[U]**.
- **What nobody seems to do:** join your *stated goals* to your *measured app usage* and act on it, both **in the moment** ("you said the OS lab matters, and this is your 4th YouTube visit") and **in review** ("today vs your goals"). Trackers don't know your goals; goal apps and assistants don't see your usage. This is inferred from not finding any product that does it, so it isn't proven.
- **The evidence backs a narrow Jarvis, not an all-seeing butler.**
  - What works: friction at the moment of use, tied to a goal the user set themselves, plus a short reflection.
  - What doesn't: watching everything and lecturing. Dashboards alone don't work, intrusive reminders cause pushback, and screenshot "memory" causes privacy backlash.
  - No large trial shows an LLM coach reducing screen time.
- **It's feasible in 36h** with almost no tracking code. ActivityWatch provides the usage data, a Chrome extension adds the friction, and an LLM writes the digest.

## 1. What already exists

| Product | Tracks | What the AI does | Proactive? | Notes |
|---|---|---|---|---|
| [Rize](https://rize.io/for-ai) | Active app and site (optional window "Vision") | Time entries, reports, an "agent", an MCP server | Break and focus pop-ups (timer-based, not goal-based) | $12.99–39.99/mo. Fast Company called the coach ["mostly annoying"](https://www.fastcompany.com/91035753/ai-productivity-coach-annoying). Desktop only |
| [RescueTime](https://help.rescuetime.com/article/374-about-focus-sessions) | App and site | Focus Sessions block sites; AI only splits timesheets **[U]** | Partly | ~$6.50/mo **[U]** |
| [Timing](https://timingapp.com/help/ai-summaries) | Apps, documents, sites (macOS) | AI summaries of the day | No | Sends data to OpenAI **[U]** |
| [Dayflow](https://github.com/JerryZLiu/Dayflow) | Screen recording at 1 fps | AI timeline of your day | No | Free, open source, local LLM option, macOS |
| [ActivityWatch](https://activitywatch.net/) + [gptme-activity-summary](https://gptme.github.io/gptme-contrib/packages/gptme-activity-summary/) | Apps, windows, idle time, web | LLM writes daily/weekly reports | No | Free, local, **works on Windows** |
| [Screenpipe](https://screenpi.pe/about) | Screen and audio 24/7 | Local memory plus plugins | Depends on plugins | Free CLI, paid app |
| Microsoft Recall | Screenshots | Search | No | [Blocked by Signal, Brave, AdGuard](https://www.techspot.com/news/108817-privacy-apps-signal-brave-adguard-push-back-against.html) |
| Rewind / Limitless | Everything | Recall | — | [Bought by Meta, capture switched off Dec 2025](https://techcrunch.com/2025/12/05/meta-acquires-ai-device-startup-limitless/) |
| [OpenAI Codex Chronicle](https://developers.openai.com/codex/memories/chronicle) | Screenshots and OCR | Saves "memories" | Background | Cloud frames, [unencrypted memory files](https://thenextweb.com/news/openai-codex-chronicle-screen-context-mac) |
| [ChatGPT Pulse](https://openai.com/index/introducing-chatgpt-pulse/) | Chats, memory, Gmail, Calendar | 5–10 morning cards | Yes, daily | **No app-usage data** |
| [Gemini Daily Brief](https://gemini.google/overview/daily-brief) | Gmail, Calendar | Morning brief ranked against your goals | Yes | **No app-usage data** |
| [Saner.ai](https://www.indiehackers.com/product/saner-ai) **[U]** | Notes, tasks, calendar | Morning plan, check-ins | Yes | Vendor claims only |
| Tiimo, Rocky.ai | Tasks or reflections you enter yourself | Co-planning, coaching chat | Reminders | No usage data |
| Motion / Reclaim / Sunsama | Calendar, tasks | Auto-scheduling | Scheduling | No usage data |
| [Jettie](https://apps.apple.com/app/id6777110300) **[U]** | A goal you set plus time windows | Goal-tied "roasts" (Kind / Real / Relentless tone) | Yes, in the moment | iOS, says it's "not a tracker", 5 ratings |
| Zensi, Focus Mama, FocusGuard, Nudge AI **[U]** | Screen Time API, goals | Negotiate extra time, tips | Yes | iOS, vendor listings only |
| [Android Weekly Insights](https://androidauthority.com/google-digital-wellbeing-weekly-insights-apk-teardown-3732858) | Phone usage | Gemini Nano writes a weekly recap | Weekly | Only found in a beta teardown, not released |

**Common complaints:**
- **Creepiness and privacy:** Recall, Chronicle, Rewind.
- **Annoying, rigid nudges:** Rize.
- **Irrelevant proactive cards:** Pulse.
- **Price:** Rize up to $40/mo.
- **Products dying:** Rewind.

## 2. What the evidence says

| Finding | Source |
|---|---|
| Monitoring progress *towards a goal* works: d=0.40 across 138 RCTs, stronger when recorded or shared | [Harkin 2016](https://eprints.whiterose.ac.uk/87431) |
| Tracking screen time *without* a goal or friction didn't reduce it | [Zimmermann & Sobolev 2023](https://pubmed.ncbi.nlm.nih.gov/36577008/) |
| If-then plans: d≈0.65 in older work, closer to 0.1–0.3 after correcting for publication bias. A student smartphone RCT found no effect **[U]** | [Gollwitzer](https://www.socmot.uni-konstanz.de/sites/default/files/Gollwitzer_Oettingen_11_Planning_Goal_Striving.pdf), [2026 meta](https://link.springer.com/article/10.1186/s12966-026-01915-y), [FU Berlin](https://refubium.fu-berlin.de/handle/fub188/47855) |
| A quit-or-continue screen after a limit the user set: −29 min/day on their worst app, but no change in problematic use (RCT, N=70) | [Wellspent, JMIR 2026](https://mhealth.jmir.org/2026/1/e56824) |
| Nudges timed by machine learning plus explanations: about 8–11% better receptivity and 7–9% fewer app visits **[U]** | [Time2Stop](https://arxiv.org/abs/2403.05584) |
| Fatigue: response to daily prompts fell from 93% to 47% by week 8 **[U]** | [arXiv 2502.09776](https://arxiv.org/pdf/2502.09776) |
| LLM-tailored persuasion: 7–14% less usage (N=25) **[U]** | [MindShift CHI '24](https://arxiv.org/html/2309.16639v2) |
| A chatbot with reflection prompts helped sustain reductions (tiny groups) **[U]** | [StayFocused](https://ellenli2000.github.io/paper/StayFocused.pdf) |
| An LLM coach didn't beat the same app without the LLM (RCT, N=54, exercise) | [Bloom, Stanford](https://news.stanford.edu/stories/2026/04/ai-health-coach-mindset) |
| Reminders that feel intrusive cause pushback ("you're limiting my freedom") and lower compliance **[U]** | [Douyin study](https://www.degruyterbrill.com/document/doi/10.1515/omgc-2024-0063/pdf) |

**What this means:**
- The *goal link* is what makes tracking useful.
- The *moment of use* is where change happens.
- The AI's job is framing and reflection, not willpower.

**Claim fewer mindless visits, not better mental health.**

## 3. A version of Jarvis that fits the evidence and 36h
*Recommendation. These are inferences, not findings.*

**Pitch:** "Jarvis knows what *you* said matters. When you drift, it reminds you, briefly, kindly, and you decide. Every evening it tells you in 3 lines where your time went compared with your goals."

**Design rules:**
- **The user writes the goals** and an if-then plan ("If I open YouTube during study hours, I pause and decide"). Self-set rules reduce pushback.
- **Friction plus a choice, never a hard block.** Short pause, then the goal on screen, then *continue* or *close* (the one sec / Wellspent pattern).
- **Few proactive messages.** Nudge only when the user opens a site they flagged, plus one evening digest. No random pings.
- **Kind, neutral tone.** No shame or leaderboards. Maybe a tone setting, as Jettie does.
- **Privacy as a feature.** Data stays local, and the LLM only gets per-category totals (`{"social": 95, "study": 140, "goal": "finish OS lab"}`), never raw URLs or window titles. Offer a local-model option (Ollama). No screenshots: remember Recall.
- **Block short videos as content, not as a tab.** Hide Shorts and Reels *inside feeds* too, which ScreenZen misses (see the main report).

**Architecture:**
```
ActivityWatch (window + web watchers) --REST localhost:5600--> backend (Python, SQLite/JSON for goals)
  -> per-category totals (hand-written domain->category map)
  -> LLM (cloud small model, or Ollama locally) -> evening digest -> Telegram bot + small web page
Chrome extension (MV3): flagged site opened -> overlay: pause + your goal + continue/close
                        -> logs the choice to the backend; hides Shorts/Reels in feeds
```
- [ActivityWatch REST API](https://docs.activitywatch.net/en/latest/api/rest.html): no auth by default; `GET /api/0/buckets/` and `/buckets/<id>/events`.
- MV3 service workers stop after ~30 s idle: keep state in `chrome.storage` and use `chrome.alarms` ([docs](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle)).
- Telegram delivery is a single POST to `sendMessage` ([Bot API](https://core.telegram.org/bots/api)).
- Skip Chrome's built-in Gemini Nano: it needs 16 GB RAM or a GPU plus 22 GB of disk and a model download, which is risky on student laptops and venue Wi-Fi.

**Splitting the work for 36h (4–5 people), as tasks for TASKS.md:**
- **Hours 0–2 (everyone):** install ActivityWatch on every laptop, confirm events come through the API, agree on JSON shapes. There's an old Windows watcher bug **[U]**, so test it early.
- **A:** backend: aggregation, domain→category map, goals storage.
- **B:** Chrome extension: friction overlay plus Shorts/Reels hiding. **This is the core of the demo.**
- **C:** LLM prompts (evening digest, "why are you here?" text) plus the Telegram bot.
- **D:** onboarding (write goals and an if-then plan) plus a "today: goal vs actual" page.
- **E:** pitch, demo script, an evidence slide (one sec, Wellspent, Harkin), honest limitations.

**Cut:** Android, calendar integration, machine-learned nudge timing (mention Time2Stop as future work), screenshots/OCR, accounts, multi-device sync.

**Demo tip:** run it on one teammate's laptop from hour 1, so the evening digest at the demo shows real data.

## 4. Open questions
- Is the competition from Jettie/Zensi real? They're iOS-only, have a handful of ratings, and the claims are the vendors' own.
- Phone data is the obvious gap in a desktop-only demo. Saying "Android companion app (UsageStats) as next step" is honest, but judges may ask about it.
- **Cost check before demo:** confirm current pricing for whichever cloud LLM we pick. A daily digest is ~2k tokens, so it should cost fractions of a cent.
