# Using Claude Code and AI coding agents for high-quality, non-generic frontends (as of Dec 2026)

Research date: 2026-12-13. About 17 tool calls. Primary sources are Anthropic (claude.com blog, anthropic.com/news, code.claude.com docs, the anthropics/skills GitHub repo), Figma docs, and an arXiv paper. Practitioner and comparison sources are flagged where used.

## 1. Official Anthropic guidance on frontend and design quality

### Takeaway
Anthropic's official position: LLM UIs look generic because of "distributional convergence", where the model falls back on the safest defaults (Inter, purple gradients on white, little motion). The fix is to name defaults to avoid, give concrete alternatives at the "right altitude", and package that guidance as a skill (the `frontend-design` skill/plugin). Since April 2026 Anthropic also ships Claude Design, a prototyping product that hands off to Claude Code, and the Claude Code docs say to verify UI against a mockup with browser screenshots.

### Cited Findings
**The frontend-design article (Anthropic Applied AI, Nov 12, 2025)**
- Without guidance, generated landing pages converge on "Inter fonts, purple gradients on white, and minimal animation". The article calls the cause "distributional convergence": safe design choices dominate the training data. — [Improving frontend design through Skills](https://www.claude.com/blog/improving-frontend-design-through-skills)
- Prompt guidance should sit at the "right altitude": no hardcoded hex values, but no vague direction either. Map aesthetics to things Claude can code: typography, color/theme, motion, backgrounds. — [same](https://www.claude.com/blog/improving-frontend-design-through-skills)
- Typography advice: avoid Inter, Roboto, Open Sans, Lato and system fonts. Suggested alternatives by mood: JetBrains Mono, Fira Code or Space Grotesk for code aesthetics; Playfair Display or Crimson Pro for editorial; IBM Plex or Source Sans 3 for technical; Bricolage Grotesque or Newsreader for distinctive looks. Pair high-contrast faces (display + mono, serif + geometric sans). Use weight extremes (100/200 vs 800/900) and size jumps of 3x or more. Load fonts from Google Fonts. — [same](https://www.claude.com/blog/improving-frontend-design-through-skills)
- Color advice: commit to one cohesive aesthetic and hold it in CSS variables. A dominant color with sharp accents beats an evenly spread palette. Borrow from IDE themes and cultural aesthetics. — [same](https://www.claude.com/blog/improving-frontend-design-through-skills)
- Motion advice: CSS-only for HTML, the Motion library for React. One well-orchestrated page load with staggered `animation-delay` reveals delights more than scattered micro-interactions. — [same](https://www.claude.com/blog/improving-frontend-design-through-skills)
- Background advice: build atmosphere with layered gradients, geometric patterns or contextual effects rather than flat solid colors. — [same](https://www.claude.com/blog/improving-frontend-design-through-skills)
- Even with explicit bans, Claude drifts to the next default (for example Space Grotesk). The roughly 400-token prompt therefore ends with a reminder to vary choices creatively. — [same](https://www.claude.com/blog/improving-frontend-design-through-skills)
- Named themes work well; the article's example is an RPG aesthetic with parchment textures and medieval serifs. The article also reports that the typography instruction alone seemed to lift other aspects of the design. — [same](https://www.claude.com/blog/improving-frontend-design-through-skills)
- The evidence is illustrative before/after screenshots (SaaS landing page, blog, admin dashboard). There are no quantitative metrics. — [same](https://www.claude.com/blog/improving-frontend-design-through-skills)
- Companion skill `web-artifacts-builder`: multi-file React + Tailwind + shadcn/ui projects, bundled into one file with Parcel. — [same](https://www.claude.com/blog/improving-frontend-design-through-skills)
- Install command: `npx skills add https://github.com/anthropics/skills --skill frontend-design`. It is also shipped as a Claude Code plugin. — [search summary listing anthropics/skills and the claude-plugins-official mirrors](https://skills.sh/anthropics/claude-plugins-official/frontend-design) (third-party directory; the install command was not verified against Anthropic's own README)

**Current frontend-design SKILL.md (anthropics/skills, main branch, fetched 2026-12-13)**
- The current text has moved beyond the Nov 2025 article. It frames Claude as a design lead whose clients each get an identity that "cannot be mistaken for anyone else's". — [SKILL.md](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md)
- Process it prescribes:
  1. Ground the design in the subject's industry, materials and vernacular. If no subject is given, propose one, with an audience and a primary job.
  2. Plan 4–6 named hex colors, the typefaces and their roles, and a layout concept with ASCII wireframes.
  3. Review the plan against the brief and revise anything that reads as a generic default.
  4. Build, watching for CSS specificity conflicts around section spacing.

  — [SKILL.md](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md)
- It bans a newer generation of AI defaults:
  - warm cream backgrounds with terracotta accents
  - near-black with acid-green or vermilion accents
  - broadsheet layouts with hairline rules
  - identical rounded SaaS cards with gradient washes
  - tracked-out eyebrow labels, middle-dot meta strings, "WORD — fragment" labels, monospace data labels, trailing arrows on links
  - an accent on a single headline word, and all-caps labels
  - the "big number + small label + gradient accent" hero

  — [SKILL.md](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md)
- Quality floor it sets: responsive layout, visible keyboard focus, `prefers-reduced-motion` support, accessible contrast, lines under about 80 characters. It also says to critique your own work and remove at least one element before finishing (Chanel's "take off one accessory"). — [SKILL.md](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md)
- Copy rules: user-perspective, active language; consistent labels; specific, actionable errors; empty states written as invitations to act. — [SKILL.md](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md)
- Note: fetching the older path `anthropics/claude-code/.../plugins/frontend-design/skills/frontend-design/SKILL.md` returned 404 on 2026-12-13, so the plugin has probably moved, likely to the `claude-plugins-official` marketplace. — [404 observed](https://github.com/anthropics/claude-code/blob/main/plugins/frontend-design/skills/frontend-design/SKILL.md)

**Claude Code best-practices docs (code.claude.com, current)**
- "If you already have the thing Claude needs, hand it over": paste the design screenshot into the prompt. — [Best practices](https://code.claude.com/docs/en/best-practices)
- Give Claude something it can run that returns pass or fail. The listed checks include "A browser screenshot next to the mockup". Ask for evidence (the screenshot or command output), not "all tests pass". — [Best practices](https://code.claude.com/docs/en/best-practices)
- `/verify` makes Claude build and run the app and look at the result, which "catches the kind of problem that tests and typechecks miss". `/goal` and Stop hooks can enforce a completion condition. — [Best practices](https://code.claude.com/docs/en/best-practices)
- Claude reads requests conservatively, so "be ambitious" is a phrase that still helps. "Think step by step" is ordinary text; effort level is the real control. — [Best practices](https://code.claude.com/docs/en/best-practices)

**Claude Design (Anthropic Labs, launched Apr 17, 2026)**
- Research preview at claude.ai/design for Pro/Max/Team/Enterprise (off by default for Enterprise). It runs on Claude Opus 4.7. — [Anthropic announcement](https://www.anthropic.com/news/claude-design-anthropic-labs)
- Inputs: text, images, DOCX/PPTX/XLSX, a codebase, and a web-capture tool that grabs elements from a live site. During onboarding it builds a team design system from the codebase and design files. You refine with inline comments, direct edits, and spacing/color/layout sliders. — [Anthropic announcement](https://www.anthropic.com/news/claude-design-anthropic-labs)
- Exports: org URL, folder, Canva, PDF, PPTX, standalone HTML. A "handoff bundle" goes to Claude Code with a single instruction. — [Anthropic announcement](https://www.anthropic.com/news/claude-design-anthropic-labs)
- Customer claim from a Brilliant designer: "most complex pages, which took 20+ prompts to recreate in other tools, only required 2 prompts in Claude Design". This is a vendor-published testimonial. — [Anthropic announcement](https://www.anthropic.com/news/claude-design-anthropic-labs)

### Inferences
- For a hackathon, the cheapest high-leverage step is to install the official `frontend-design` skill in every teammate's Claude Code. Better still, fork it into a project skill (`.claude/skills/`) that pins the team's chosen direction (palette, fonts, motion rule) so all agents converge on the same design instead of each "being creative" separately.
- The banned-defaults list keeps growing (cream/terracotta and acid-green are the post-2025 "AI look"). A project skill should therefore name the specific defaults the team has seen its own agents produce.
- Claude Design is a good fit for the "mockup first" step if the team has a Pro or higher plan. Its handoff bundle cuts out the Figma step.

### Gaps
- No quantitative evaluation (user ratings, A/B) of the frontend-design skill was found. The evidence is qualitative.
- No independent measurement of Claude Design handoff fidelity was found.

## 2. Visual feedback loops (Claude in Chrome, Playwright MCP, Chrome DevTools MCP)

### Takeaway
There are three practical options. **Claude in Chrome** is official, uses your real browser, and works via `claude --chrome`; Anthropic explicitly lists design verification against a Figma mock as a use case. **Playwright MCP / Playwright CLI** drives headless, multi-browser, multi-viewport runs. **Chrome DevTools MCP** is for debugging: Lighthouse, performance, console, network. The practitioner consensus is "Playwright drives, DevTools debugs". Keep these servers off until needed because their tool schemas cost context. No rigorous benchmark of screenshot-loop quality gains was found.

### Cited Findings
- Claude in Chrome setup: requires the extension (v1.0.36+) and a direct Anthropic plan with `/login`; API-key auth disables it. Start with `claude --chrome` and manage with `/chrome`. It works with Chrome, Edge and other Chromium browsers but not WSL. — [Use Claude Code with Chrome](https://code.claude.com/docs/en/chrome)
- Capabilities include "Design verification: build a UI from a Figma mock, then open it in the browser to verify it matches", console reading, visual regression checks, GIF recording, and saving screenshots to disk. — [Use Claude Code with Chrome](https://code.claude.com/docs/en/chrome)
- Turning Chrome on by default increases context usage, so connect only when needed. On Windows, named-pipe conflicts (EADDRINUSE) happen when several Claude Code sessions use Chrome; close the others. A project's settings cannot turn Chrome on. — [Use Claude Code with Chrome](https://code.claude.com/docs/en/chrome)
- Playwright MCP (Microsoft) supports Chromium, Firefox, WebKit and Edge. It uses the accessibility tree by default for deterministic element refs; pixel tools need `--caps=vision`. `@playwright/cli` is the token-efficient choice for shell-driven agent loops. — [Steve Kinney, Apr 6 2026](https://stevekinney.com/writing/driving-vs-debugging-the-browser)
- Chrome DevTools MCP (Google) is Chrome-only and has about 29 tools (`--slim` reduces that to 3). It offers performance traces with Core Web Vitals, Lighthouse audits (accessibility, SEO, best practices), heap snapshots, network/console inspection, `emulate`, and can attach to a running Chrome. Recommendation: install both and keep them disabled until needed. — [Steve Kinney, Apr 6 2026](https://stevekinney.com/writing/driving-vs-debugging-the-browser)
- Install: `claude mcp add chrome-devtools --scope user npx chrome-devtools-mcp@latest`, which needs Node 20.19+. Reported schema cost is about 13.7k tokens (6.8% of context). Sources disagree on the token figures. — [community comparison report](https://cdn.jsdelivr.net/npm/drupal-claude-collective@2.4.0/claude-code-best-practice/reports/claude-in-chrome-v-chrome-devtools-mcp.md) (unverified, community)
- The Anthropic docs say to treat a browser screenshot next to the mockup as a pass/fail check. — [Best practices](https://code.claude.com/docs/en/best-practices)

### Inferences
- Recommended loop for each teammate:
  1. Run the dev server.
  2. Use `claude --chrome`, or Playwright CLI for headless captures at 375/768/1440 px.
  3. Have Claude screenshot every changed page and compare it with the reference image or mockup.
  4. Have Claude list the differences and fix them, for 2–3 rounds.
  5. Run a Lighthouse or axe pass via DevTools MCP before opening the PR.
- Several teammates on one machine is not the setup here (each has a laptop), so the Windows pipe conflict mostly matters when one person runs several sessions.
- Ask for screenshots saved to disk and attached to the PR. That doubles as the PR's evidence of "how I tested".

### Gaps
- No controlled before/after study measuring how much screenshot iteration improves visual fidelity or aesthetic ratings was found.
- Token figures for the MCP servers conflict across sources.

## 3. Design-to-code (Figma MCP, tokens, reference screenshots, mockup first)

### Takeaway
The official Figma route in Claude Code is the Figma plugin from `claude-plugins-official`, which bundles the MCP server and agent skills. Alternatively, add the remote server at `https://mcp.figma.com/mcp`. Results are best when Code Connect maps Figma components to code components, which requires paid Figma plans. For a hackathon without a Figma designer, mockup-first via Claude Design or plain reference screenshots, plus a single tokens file, is the lighter path.

### Cited Findings
- Recommended setup: install the Figma plugin with `claude plugin install figma@claude-plugins-official`, which includes MCP settings and Agent Skills. — [Figma help center](https://help.figma.com/hc/en-us/articles/39888612464151); [Figma developer docs](https://developers.figma.com/docs/figma-mcp-server/remote-server-installation)
- Manual setup: `claude mcp add --transport http figma https://mcp.figma.com/mcp`, then run `/mcp` to authenticate. The desktop alternative runs at `http://127.0.0.1:3845/mcp` and needs Dev Mode's MCP toggle. Figma only allows catalog-listed clients, and Claude Code is one of them. — [Figma remote server docs](https://developers.figma.com/docs/figma-mcp-server/remote-server-installation); [mcp.so guide](https://mcp.so/blog/figma-mcp-claude-code-setup) (community)
- The MCP server works best with Code Connect, which tells agents which existing code components to use. Code Connect needs a Professional/Org/Enterprise plan, a Full or Dev seat, and connected components. — [Figma MCP guide](https://github.com/figma/mcp-server-guide); [Figma help](https://help.figma.com/hc/en-us/articles/35281350665623)
- Figma presents the server as delivering components, tokens (variables) and Code Connect mappings into Claude Code. — [Figma webinar page](https://www.figma.com/webinars/claude-code-cs/)
- Claude Design can build a design system from the codebase and hand a bundle (prototype, design decisions, codebase context) to Claude Code. — [Anthropic announcement](https://www.anthropic.com/news/claude-design-anthropic-labs)
- The frontend-design skill's own process is plan-first: named hex palette, type roles, ASCII wireframes, self-review against the brief, then build. — [SKILL.md](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md)
- The official docs say to paste a design screenshot instead of describing it. — [Best practices](https://code.claude.com/docs/en/best-practices)

### Inferences
- Hackathon recipe:
  1. In hour 0, one person (or Claude Design) produces 2–3 visual directions as images or standalone HTML.
  2. The team picks one.
  3. Commit `tokens.css` (CSS custom properties for color, type scale, spacing, radius, motion) plus a `DESIGN.md`/project skill describing the direction.
  4. Commit reference screenshots to the repo (e.g. `design/refs/`) so every teammate's agent sees the same target.
- Skip Figma MCP unless the team already has a Figma file and paid seats. Without Code Connect it adds setup cost for modest gain.

### Gaps
- No detailed official docs were found on how Figma variables map to CSS tokens through the MCP.
- No measured fidelity comparison between Figma MCP and screenshot input was found.

## 4. Multi-agent patterns, and avoiding conflicts between teammates' agents

### Takeaway
The useful patterns are:
- **Parallel divergent variants:** blind subagents each build one visual direction from the same locked content; a human picks.
- **Read-only critic or reviewer subagent:** fresh context, Read/Grep/Glob tools only, judging against the design-system file.
- **Worktrees:** one per parallel stream.

Official docs warn that subagents cost tokens and do not improve an answer just by delegating. A fresh reviewer helps because it has not seen the author's reasoning. Across teammates, the conflict-avoidance tools are file ownership plus a single shared tokens/design file owned by one person.

### Cited Findings
- "Handing the same task to a subagent doesn't make the answer any better. A fresh reviewer does help, because it hasn't seen your reasoning." Subagents pay off for parallel work, noisy output and independent review, and each costs extra tokens. — [Best practices](https://code.claude.com/docs/en/best-practices)
- A custom subagent in `.claude/agents/` with only `tools: Read, Grep, Glob` "is a reviewer that can't edit anything", enforced by Claude Code. Use `model: haiku` for simple subagent jobs. — [Best practices](https://code.claude.com/docs/en/best-practices)
- `/code-review` reviews the diff in a fresh subagent. You can also write a spec-review prompt, e.g. "use a subagent to review … against SPEC.md". — [Best practices](https://code.claude.com/docs/en/best-practices)
- Parallel streams: `claude -w <name>` starts a session in a new git worktree. `.worktreeinclude` copies gitignored files such as `.env` into it, and `worktree.symlinkDirectories` avoids copying `node_modules`. — [Best practices](https://code.claude.com/docs/en/best-practices)
- Community `parallel-design-variants` skill:
  - Generate N "genuinely different design directions", each subagent blind to the others.
  - "Lock the data and required sections; vary only the visual system."
  - Show them in a side-by-side gallery, pick or vote, then do a second round mixing the winners.
  - Use Sonnet for the build subagents.

  — [search summary of serejaris/personal-corp-skills](https://raw.githubusercontent.com/serejaris/personal-corp-skills/main/skills/parallel-design-variants/SKILL.md) (community; direct fetch returned 404, so this is unverified)
- Practitioner report: 10 parallel Claude agents and 139 tool calls for design brainstorming. — [portfolio blog, Apr 2026](https://portfolio-site-2ez.pages.dev/posts/2026-04-16-portfolio-site-en) (practitioner; not read in full)
- A "system critic" that judges output only against a design-system file is described in a community guide. A vercel-labs frontend-design skill variant reportedly runs parallel critiques that score variants side-by-side. — [search summary](https://skillselion.com/skills/vercel-labs/agent-eval/frontend-design) (community, unverified)

### Inferences
- Suggested team structure:
  1. **T-design (one owner):** owns `tokens.css`, the project design skill/`DESIGN.md`, and the base primitives (Button, Card, Input, layout shell). This lands first, and quickly.
  2. **Page owners:** each owns a route folder (e.g. `app/events/**`). They consume tokens and primitives and never edit them. If they need a new primitive, they add a task or ask the owner.
  3. **States pass:** loading, empty, error and success states for each page are done by the page owner, checked against the critic's checklist.
  4. **Critic:** each teammate runs a read-only `design-critic` subagent (checked into `.claude/agents/`; adding it is a shared-config change, so get team approval) before every PR. It compares screenshots against `design/refs/` and the skill's banned-defaults list.
- Run divergent variants only at the start (direction-finding). Running them mid-build multiplies merge conflicts and tokens.

### Gaps
- No rigorous evaluation of critic-agent loops improving aesthetic quality was found. The evidence is anecdotal and community-based.

## 5. Prompting techniques that improve aesthetic output

### Takeaway
What works, per Anthropic:
- Name what to avoid AND what to use: specific font families, a dominant color with sharp accents, extreme weight/size contrast.
- Name a concrete aesthetic or theme grounded in the subject's world.
- Ask for one orchestrated motion moment.
- Plan palette, type and layout before coding, then self-critique against the brief.
- End with a "vary, don't converge" reminder.
- Give real references (screenshots) and say "be ambitious".

### Cited Findings
- Steering works immediately: tell Claude what to avoid and what to prefer. Typography instruction alone improves overall design. — [Anthropic blog](https://www.claude.com/blog/improving-frontend-design-through-skills)
- Specific fonts, pairing rules, weight extremes, 3x size jumps; dominant color with accents; staggered load animation; layered backgrounds; named themes. — [Anthropic blog](https://www.claude.com/blog/improving-frontend-design-through-skills)
- Banning one default leads to the next default (Space Grotesk), so close with a creative-variation reminder. — [Anthropic blog](https://www.claude.com/blog/improving-frontend-design-through-skills)
- Ground choices in the subject's industry, materials and vernacular. Plan 4–6 named hex colors, then review the plan for generic defaults before building. Remove one element at the end. — [SKILL.md](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md)
- "be ambitious" counters Claude's tendency to build the smallest thing that satisfies the request. — [Best practices](https://code.claude.com/docs/en/best-practices)
- Paste screenshots rather than describing them. — [Best practices](https://code.claude.com/docs/en/best-practices)

### Inferences
- Example prompt skeleton for teammates: "Using the project design skill and `tokens.css`, build `<page>` for `<audience/job>`. Reference: `design/refs/x.png`. Use only token variables (no raw hex/px). Include loading/empty/error states. Be ambitious. When done, screenshot at 375 and 1440, compare to the reference, list differences, fix them, and attach the screenshots."
- For an "Offline Club"-type brand (analog, offline, community), grounding in the subject's materials suggests print, paper and analog-object vernacular. But the latest skill bans cream/terracotta and broadsheet hairline layouts as AI clichés, so the team should pick a less obvious analog reference.

### Gaps
- There are no controlled studies quantifying each technique's effect. Anthropic's evidence is qualitative screenshots.

## 6. Common failure modes of AI-generated UIs, and countermeasures

### Takeaway
The failure modes are:
- a generic look (convergent defaults)
- drift and inconsistency across agents
- missing states
- accessibility, especially color contrast, labels, semantics and keyboard

The best evidence (an arXiv study from Nov 2026): none of 90 agent-built sites was fully accessible. Accessibility skills helped significantly but did not eliminate violations, and they reduced functional correctness. axe-core is a necessary floor but misses semantic problems.

### Cited Findings
- arXiv 2611.29822 (Huq, Haider, Saifullah, Zimmermann, Malek; Nov 22, 2026): 3 coding agents, 4 LLMs, several effort levels, 90 websites. None was fully accessible; the average was 80.43 violating elements, across 13 WCAG success criteria. Color contrast was the top issue, then labeling, semantic structure, keyboard and visualization. Blind user testing confirmed the problems. — [arXiv](https://arxiv.org/abs/2611.29822)
- Same study: general and contrast-specific accessibility Skills "significantly improved" scores, but no configuration reached zero violations, and functional correctness decreased with Skills. Which agents were tested is not named on the abstract page. — [arXiv](https://arxiv.org/abs/2611.29822)
- axe-core's blind spots: it passed forms whose only "label" was placeholder text. It checks that an accessible name exists, not that it is useful. — [A11yFix dev.to post](https://dev.to/agentkit/we-asked-5-ai-code-generators-to-build-a-contact-form-axe-core-said-they-all-passed-5ggm) (vendor, small sample)
- UW PACE study (ASSETS '26): accessibility of LLM-generated form components varies with prompt construction and should not be treated as a stable capability. — [UW paper](https://faculty.washington.edu/wobbrock/pubs/assets-26.04.pdf) (from search snippet; not read in full)
- Microsoft's A11y LLM eval: low pass rates when the prompt has no accessibility instructions. — [Microsoft report](https://microsoft.github.io/a11y-llm-eval-report/index.html) (search snippet)
- AudioEye: all 15 AI-built "WCAG AA" sites failed. — [VentureBeat, sponsored](https://venturebeat.com/ai/we-asked-five-ai-tools-to-build-accessible-websites-all-15-sites-failed) (promotional vendor content)
- The frontend-design skill's quality floor: visible focus, reduced motion, contrast, responsive layout. Copy rules for errors and empty states. — [SKILL.md](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md)
- Lighthouse accessibility audits are available via Chrome DevTools MCP. — [Steve Kinney](https://stevekinney.com/writing/driving-vs-debugging-the-browser)
- Enforcement: a Stop hook (exit code 2) or `/goal` can block "done" until a check passes. — [Best practices](https://code.claude.com/docs/en/best-practices)

### Inferences
- Countermeasure stack, cheapest first:
  1. A tokens file plus a "no raw hex/px outside tokens.css" rule in the project skill (or a grep check in a Stop hook) for consistency.
  2. A per-page states checklist (loading/empty/error/success, long text, mobile).
  3. An axe or Lighthouse run via Playwright or DevTools MCP before each PR.
  4. A manual or LLM-critic check for semantic issues axe misses: placeholder-as-label, meaningless link text, focus order.
  5. Explicit contrast checks on the chosen palette at token-definition time. Contrast is the #1 failure, and fixing it once in tokens fixes it everywhere.
- Because skills reduced functional correctness in the arXiv study, keep a functional check (click-through via Playwright) alongside a11y checks.
- Adding eslint-plugin-jsx-a11y or @axe-core/playwright would be a new dependency, and AGENTS.md requires human approval for that. Running axe through an existing MCP avoids touching the manifests.

### Gaps
- No source quantified "inconsistent spacing" or "missing states" rates in AI UIs. Those are practitioner lore, not found as measured findings.
- The agents and models used in arXiv 2611.29822 were not visible on the abstract page.

## 7. Comparable tools (v0, Lovable, Bolt, Google Stitch) and combining them with Claude Code

### Takeaway
v0 and Stitch are frontend/design generators; Lovable and Bolt build full apps. All allow code export, at different depths. For a team already coordinating through git and Claude Code, they are most useful as a fast **direction or mockup generator** (Stitch, v0, or Anthropic's own Claude Design), with output used as reference screenshots or seed components, not as the main build environment. Comparison coverage is mostly SEO-style blog content, so treat it as low-confidence.

### Cited Findings
- v0 produces clean React/Next.js output that suits Vercel deployment, and has no backend/database generation. Its GitHub integration has been branch-per-session with PRs since Feb 2026. — [search summary of 2026 comparisons](https://dev.to/bean_bean/v0dev-vs-boltnew-vs-lovable-the-complete-generative-ui-comparison-2026-klg) (community)
- Lovable is the strongest full-stack option (auto-provisioned Supabase) with two-way GitHub sync. — [Lovable guide](https://lovable.dev/guides/lovable-vs-bolt-vs-v0) (vendor); [Better Stack comparison](https://betterstack.com/community/comparisons/bolt-vs-v0-vs-lovable/)
- Bolt's export depth is reported inconsistently (full export vs one-way/ZIP). bolt.diy is the open-source self-hosted version. — [UI Bakery](https://uibakery.io/blog/bolt-vs-lovable-vs-v0); [hostadvice](https://hostadvice.com/ai-app-builders/lovable-vs-bolt-vs-vervel-v0/) (sources conflict)
- Google Stitch is a design tool that exports to Figma or HTML/CSS. — [NxCode comparison](https://www.nxcode.io/resources/news/vibe-design-tools-compared-stitch-v0-lovable-2026) (single source)
- Pro tiers are about $20–25/month and change often. — [search summary](https://dev.to/rupa_tiwari_dd308948d710f/lovable-vs-bolt-vs-v0-which-ai-app-builder-should-you-use-in-2026-15mp) (verify on vendor sites)
- Claude Design is Anthropic's own competitor here, with direct Claude Code handoff. — [Anthropic announcement](https://www.anthropic.com/news/claude-design-anthropic-labs)

### Inferences
- In a git-coordinated hackathon, Lovable/Bolt two-way sync and branch-per-session flows would fight the AGENTS.md ownership model (an external tool writing to the repo). Keep them out of the repo, and import only screenshots or hand-picked component snippets through a normal owned-branch PR.
- If the team has Claude plans, Claude Design is probably the lowest-friction mockup tool because its handoff is native to Claude Code. Otherwise use v0 or Stitch for 15-minute direction exploration.

### Gaps
- No credible head-to-head on aesthetic quality (rather than features) across v0, Lovable, Bolt, Stitch and Claude Design was found.
- Stitch's 2026 feature set is thinly covered.
