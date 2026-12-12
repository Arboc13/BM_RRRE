# Component libraries, design systems and frontend tooling for agent-driven development (Offline Club web)

Context, from a read-only look at `offline-club/web` on 2026-12-13 (no source cited because it is the local repo):
- **Framework:** Next.js 16.5.1 (App Router, Turbopack, `cacheComponents`, `partialPrefetching`), React 19.3.1, TypeScript. Tests use Vitest. The local `AGENTS.md` warns agents that "This is NOT the Next.js you know" and tells them to read `node_modules/next/dist/docs/`.
- **Styling:** Tailwind CSS v4.3.3 through `@tailwindcss/turbopack`, configured CSS-first in `app/globals.css` (no `tailwind.config.js`). There is already a token layer: `:root` has `--background`/`--foreground`, `@theme inline` maps fonts, and `@theme` defines brand colours `ink`, `cream`, `fur`, `outline`, `mint`, `butter` and `blush` for the "OutThere" brand / "Joacă" theme. A comment explains that the `green-*`, `emerald-*` and `teal-*` palettes are **remapped** to the brand forest green because about 300 places hardcode them. The stated upgrade path is "semantic tokens (bg-accent, text-muted) page by page".
- **Components:** No component library. There is a home-grown `app/_ui/` (`ui.tsx`, `styles.ts`, `icons.tsx` with custom inline icons and 19 importers, `motion.css`, `useReducedMotion.ts`, `useDialogFocus.ts`, `PageShell`, `SiteHeader`). Runtime dependencies are only `next`, `react`, `react-dom` and `@supabase/supabase-js`.
- **Supabase:** `@supabase/supabase-js` through `lib/supabase/client` (24 importers), plus API routes under `app/api/*`.
- **Fonts:** `next/font/google` loads Inter with the `latin` and `latin-ext` subsets (matching the Android app) and Geist Mono. `<html lang="ro">`.
- **PWA:** `app/manifest.ts` exists, but it is **out of sync with the brand**. Its name is "Offline Club" while metadata says "OutThere". `theme_color` is `#15803d` while the viewport says `#1e3d30`, and `background_color` is `#ffffff` against a cream `#fcf6e6` background. The only icons are a placeholder SVG and `favicon.ico`, with no 192/512 PNG and no maskable icon. The viewport does not set `viewport-fit=cover`, and no `safe-area` / `env(safe-area-inset-*)` usage was found in `app/`.

## Q1: Which libraries and approaches work best for agent-driven development, and is there evidence that agents are more reliable with certain stacks?

### Takeaway
Agents are most reliable on the "default LLM stack" of React/Next + Tailwind + shadcn/ui. The evidence is real but mostly vendor statements and practitioner commentary, not controlled studies. Offline Club already has Next + Tailwind v4 + tokens, so it sits on the high-reliability path today. The marginal gain from shadcn is consistent, accessible primitives (dialogs, sheets, tabs, toasts), which costs several new dependencies. The zero-dependency route is to keep extending `app/_ui` with tokens and rules.

### Cited Findings
- Vercel says "v0 uses shadcn/ui by default" because it is "designed with the right primitives and patterns to help models generate real, brand-aligned interfaces". It calls shadcn/ui, built on Tailwind and Radix, "a starter kit for your own design system" (Aug 22 2025). — [Vercel blog: AI-powered prototyping with design systems](https://vercel.com/blog/ai-powered-prototyping-with-design-systems)
- The same post says that "well documented and structured design systems help AI to grasp the full picture". It also says teams can map existing tokens (colors, radius, spacing, fonts) into a shadcn theme in `globals.css` to give models a baseline. — [Vercel blog](https://vercel.com/blog/ai-powered-prototyping-with-design-systems)
- A 2026 practitioner article ("Five Models, One React Stack") says that with no preference given, LLMs default to Next.js/Vite + TypeScript + Tailwind + shadcn/ui + TanStack Query + Zustand. It attributes this to training-data dominance and a feedback loop. The article does not disclose its methodology or name the models. — [fooqux / saschb2b, May 2026](https://fooqux.com/article/5148)
- Lovable reportedly made shadcn the default design system for new projects, and Tony Dinh called shadcn the "default UI lib of LLMs". This comes from secondary commentary. — [shadcn.io: Why AI coding tools love shadcn](https://www.shadcn.io/ui/why-ai-loves-shadcn-ui); [RedMonk: shadcn/ui and the revenge of copypasta](https://redmonk.com/kholterhoff/2025/04/22/ui-component-libraries-shadcn-ui-and-the-revenge-of-copypasta/)
- The usual explanation for AI affinity is that shadcn copies component source into the repo, so the agent reads and edits plain local files built on Tailwind. This is a blog argument, not measured. — [shadcn.io](https://www.shadcn.io/ui/why-ai-loves-shadcn-ui)
- Anthropic's own web-artifacts-builder skill has Claude build React projects with Tailwind CSS and shadcn/ui. — [Claude blog: Improving frontend design through Skills](https://claude.com/blog/improving-frontend-design-through-skills)
- shadcn 2026 changes:
  - `shadcn create` (Dec 2025) lets you choose Radix or Base UI.
  - CLI v4 (Mar 2026) adds agent skills, presets, `--base`, `--dry-run`/`--diff`, and `info`/`docs` commands "useful context for agents".
  - `shadcn eject` (May 2026) inlines the shared stylesheet and removes the `shadcn` dependency.
  - **Base UI became the default for new projects in July 2026.** Radix is still fully supported via `shadcn init -b radix`, and React Aria became available as a base (`--base aria`).
  - — [shadcn changelog: CLI v4](https://ui.shadcn.com/docs/changelog/2026-03-cli-v4); [Base UI default](https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default); [changelog index](https://ui.shadcn.com/docs/changelog); [OpenReplay on the Radix→Base UI switch](https://blog.openreplay.com/shadcn-ui-radix-base-ui-switch/)
- CLI v4 claims its skills mean "agents make fewer mistakes and produce code that actually matches your design system". This is a vendor claim with no evidence offered. — [shadcn CLI v4](https://ui.shadcn.com/docs/changelog/2026-03-cli-v4)
- One third-party guide warns that AI Elements components rely on Radix APIs and show type errors under Base UI. — summarized in search results on the [shadcn changelog](https://ui.shadcn.com/docs/changelog) (secondary, unverified)
- daisyUI 5 is a Tailwind plugin installed with a single `@plugin` line, ships 35 themes, and markets semantic class names (`btn`, `card`) as a "stable vocabulary" for LLMs. It also offers an MCP. These are daisyUI's own pages, so they are biased. — [daisyUI AI](https://daisyui.com/ai/); [daisyUI UI code generation](https://daisyui.com/ai/ui-code-generation/)
- A 2026 ranking rates daisyUI's default look as generic and puts Mantine between shadcn's polish and daisyUI. It also says AI generation tools default to shadcn. — [mantlr: Tailwind component libraries ranked](https://mantlr.com/blog/tailwind-component-libraries-ranked-shadcn-daisyui-mantine-radix)
- Mantine is an installed npm package styled with CSS Modules, not Tailwind. It has the broadest built-ins (hooks, forms, dates). — [DesignRevision: Mantine vs shadcn](https://designrevision.com/compare/mantine-vs-shadcn)
- Konsta UI v5 is MIT-licensed, Tailwind v4-based iOS (iOS 26 look) and Material (2025) components for React 19, Vue 3 and Svelte 5. It is configured through CSS `@theme`/import and must not be mixed with the old `tailwind.config` wrapper. Sources disagree on the latest version (5.0.5 Nov 2025 vs 5.5.0 Sep 2026). — [Konsta release notes](https://konstaui.com/release-notes); [konstaui.com](https://konstaui.com); [tailkits listing](https://tailkits.com/components/konsta-ui/)
- Anthropic's frontend guidance says to use CSS-only animation for HTML and the **Motion library for React when available**, and to favour "one well-orchestrated page load with staggered reveals" over scattered micro-interactions. — [Claude blog](https://claude.com/blog/improving-frontend-design-through-skills)

### Inferences
- **Option comparison for Offline Club.** Dependency cost labels are my assessment from the sources above. The exact packages a shadcn init adds were not confirmed (see Gaps).

| Option | (a) Agent reliability | (b) Look out of the box | (c) Mobile-first | (d) Setup cost | (e) Dependency cost |
|---|---|---|---|---|---|
| **Keep Tailwind v4 + `app/_ui` + semantic tokens + design rules in AGENTS.md** | High: Tailwind is the agent default, and the repo is already written this way | As distinctive as the tokens (already a custom brand) | Whatever is built | Lowest | **Zero new deps** |
| **shadcn/ui, copy-in components (Base UI default, or `-b radix`)** | Highest documented: v0/Lovable default, plus official MCP and skills | Neutral and "shadcn-looking" unless re-themed. Re-theming through CSS vars is the point | Good (Drawer/Sheet etc.) but desktop-leaning | Low-medium: `init` rewrites `globals.css` tokens, which collides with the current custom `@theme` block | **Several deps** (primitive lib + small utilities, likely icon lib). Needs team approval. `eject` reduces the CLI coupling |
| **Radix / Base UI primitives only** (no shadcn styling) | Good, and agents know Radix APIs well | Unstyled, so you style it yourself with tokens | Neutral | Medium | 1 dep per primitive family |
| **daisyUI 5** | Good (semantic classes) | Rated generic by default, with 35 themes | OK | Very low (`@plugin`) | 1 dep (CSS-only plugin) |
| **Mantine** | Medium, and less AI-specific coverage | Polished-neutral | OK | Medium-high: second styling system (CSS Modules) next to Tailwind | Large. Poor fit with existing Tailwind code |
| **Konsta UI v5** | Medium: smaller corpus, but there is a community agent skill | Native iOS/Material feel | **Best "app-feel"** | Medium | 1 dep. Could clash with the brand look and existing pages |
| **Ionic** | Medium | Native feel | Strong | High: its own component and router model | Large. Poor fit with Next App Router |
| **Motion (Framer Motion)** | High: Anthropic's guidance names it for React | Adds polish | Gestures, sheets | Low | 1 dep. The zero-dep alternative is the existing `motion.css` + `useReducedMotion` |
| **Plain CSS custom properties** | High | Depends on the rules | Any | Already in place | Zero |

- The repo already hand-rolls the primitives shadcn would provide (dialog focus trap, reduced motion, icons). The lowest-risk, highest-consistency move is to **formalize what exists**: a semantic token layer plus an AGENTS.md design-rules section, with no new dependencies. Adopt shadcn selectively only if the team approves dependencies and needs complex accessible widgets such as combobox, date picker or toast.
- If shadcn is approved, initialize with `--dry-run`/`--diff` first. `init` writes its own token block (`--background`, `--primary`, …) into `globals.css`, and that must be merged with the existing OutThere `@theme`. Pick one primitive base (Base UI is the new default; Radix has more training data) and write that choice down in AGENTS.md, so agents do not mix them.
- Konsta or Ionic give a "native" feel but would fight the custom hamster/cream brand and duplicate the Android app's native UI. They are not recommended for a hackathon.

### Gaps
- No controlled benchmark was found that compares agent output quality across component libraries. All "agents prefer shadcn" evidence is vendor or practitioner testimony.
- The exact runtime dependencies `shadcn init` installs in its current version (Base UI default) were not confirmed from a 2026 source. From older knowledge they are probably `clsx`, `tailwind-merge`, `class-variance-authority`, `lucide-react`, `tw-animate-css` plus the primitive package. Verify with `npx shadcn@latest init --dry-run` before asking for approval.
- Park UI (Ark UI + Panda/Tailwind) was not researched in depth, and no 2025-2026 agent-specific evidence was found for it.

## Q2: How to set up a single design-token source plus a CLAUDE.md/AGENTS.md "design rules" section for consistent UI across teammates' agents

### Takeaway
Tailwind v4's CSS-first `@theme` is a single token source that both generates utilities and exposes CSS variables. Pair it with semantic token names, optionally remove default palettes so agents cannot reach for `blue-500`, and add a short written rule set (tokens, fonts, motion, components to reuse, things to avoid). That combination gives every agent the same constraints.

### Cited Findings
- `@theme` variables "aren't just CSS variables — they also instruct Tailwind to create new utility classes". Use `@theme` for tokens that should map to utilities and `:root` for plain variables. Theme variables must be top-level, not nested. — [Tailwind docs: Theme variables](https://tailwindcss.com/docs/theme)
- The namespaces are `--color-*`, `--font-*`, `--radius-*`, `--shadow-*`, `--ease-*`, `--animate-*`, `--breakpoint-*` (variants) and `--container-*`. Each theme variable is also emitted as a CSS var usable as `var(--color-…)`. — [Tailwind docs](https://tailwindcss.com/docs/theme)
- `--color-*: initial;` removes all default colour utilities, leaving only your custom ones. `--*: initial;` removes every default. — [Tailwind docs](https://tailwindcss.com/docs/theme)
- `@theme inline` makes utilities use the referenced value (e.g. `--font-sans: var(--font-inter)`), which avoids fallback surprises. — [Tailwind docs](https://tailwindcss.com/docs/theme)
- Shared tokens can live in their own CSS file (e.g. `brand/theme.css`) imported after `@import "tailwindcss"`. — [Tailwind docs](https://tailwindcss.com/docs/theme)
- Anthropic describes "distributional convergence": without direction, Claude defaults to Inter, "purple gradients on white backgrounds" and minimal motion. Claude is highly steerable. Its advice:
  - "Commit to a cohesive aesthetic. Use CSS variables for consistency."
  - "Dominant colors with sharp accents outperform timid, evenly-distributed palettes."
  - Typography: "Use extremes: 100/200 weight vs 800/900, not 400 vs 600."
  - Backgrounds: layered gradients or patterns instead of flat fills.
  - — [Claude blog: Improving frontend design through Skills](https://claude.com/blog/improving-frontend-design-through-skills)
- Skills are markdown instruction documents that Claude loads only when relevant, so design guidance does not bloat every prompt. — [Claude blog](https://claude.com/blog/improving-frontend-design-through-skills)
- A community CLAUDE.md guardrail example: "Never use default Tailwind palette (`blue-500`, `indigo-600`, etc.). Always define and use custom design tokens". It also flags the stock white-card/shadow-md/rounded-lg pattern as generic. This is community advice, not Anthropic's. — [UX Planet: 5 tips to prevent generic web design in Claude Code](https://uxplanet.org/5-tips-to-prevent-generic-web-design-in-claude-code-7cc044760453) (paywalled; quoted via search snippet)
- shadcn presets encode colours, theme, icon library, fonts and radius in a short code that agents can use ("your agent knows where to start"). — [shadcn CLI v4](https://ui.shadcn.com/docs/changelog/2026-03-cli-v4)

### Inferences
- **Recommended token architecture (zero deps), adapted to the existing `globals.css`:**
  1. Keep brand raw colours in `@theme` (`ink`, `cream`, `fur`, `mint`, …).
  2. Add a **semantic layer** in `@theme inline` that points at the raw colours, e.g. `--color-surface`, `--color-surface-raised`, `--color-text`, `--color-text-muted`, `--color-accent`, `--color-accent-contrast`, `--color-danger`, plus `--radius-card`, `--shadow-card`, `--ease-bounce` and `--animate-pop`. Agents then write `bg-surface text-text-muted rounded-card`.
  3. Leave the green/emerald/teal remap in place for legacy pages, but tell agents in the rules not to use those names in new code. Once migration finishes, `--color-green-*: initial` etc. can enforce it.
  4. Move tokens to `app/theme.css` if the team wants a single file that is easy to review and owned by one person. Note that `globals.css` is effectively a shared file under the team rules.
- **AGENTS.md "Design rules" section.** `AGENTS.md`/`CLAUDE.md` are shared files under team rule §4 and need human OK. The section should be short and prescriptive:
  - Use semantic tokens only, with no hex values or default palette classes.
  - Reuse `app/_ui` components (list them).
  - Use icons only from `app/_ui/icons.tsx`.
  - Fonts: Inter body plus a named display font, with weight extremes for headings.
  - Motion: `motion.css` classes, always respect `useReducedMotion`, one orchestrated entrance per screen.
  - Layout: mobile-first at 360-430 px, touch targets of at least 44 px, bottom nav pattern, safe-area padding.
  - Copy is Romanian with correct ș/ț.
  - Banned: purple gradients, generic white-card + shadow-md grids, emoji as icons.
  - Before finishing, check the `/tema` page, which already exists as a theme showcase.
- Optionally package the same rules as a project skill (`.claude/skills/offline-club-ui/SKILL.md`) so they load only during UI work. This would also need team agreement, because it is tooling config.

### Gaps
- No quantitative evidence was found on how much a CLAUDE.md design section improves consistency across multiple agents. The support is qualitative guidance from Anthropic and community posts.

## Q3: Do tools that give agents up-to-date docs (Context7 MCP, shadcn MCP, llms.txt) help?

### Takeaway
They plausibly help, especially for fast-moving APIs like Next 16 and Tailwind v4, but effectiveness evidence is vendor-only. For this repo the most valuable "doc tool" already exists: Next.js 16 ships its docs in `node_modules/next/dist/docs/`, and the repo's AGENTS.md points agents there. The shadcn MCP only matters if shadcn is adopted.

### Cited Findings
- The shadcn MCP server lets assistants browse, search and install components from registries (official, private or namespaced like `@acme`). Setup is `pnpm dlx shadcn@latest mcp init --client claude` or a `.mcp.json` entry running `npx shadcn@latest mcp`, then `/mcp` to verify. — [shadcn docs: MCP](https://ui.shadcn.com/docs/mcp)
- shadcn's connector appears on Claude's connectors directory (listed as added March 2026). — [Claude connectors: shadcn ui](https://claude.com/connectors/shadcn-ui)
- CLI v4 adds `shadcn info` (framework, CSS vars, installed components) and `shadcn docs` (docs and examples per component) for agents. — [shadcn CLI v4](https://ui.shadcn.com/docs/changelog/2026-03-cli-v4)
- Context7 MCP pulls "up-to-date, version-specific documentation and code examples" with two tools (`resolve-library-id`, `query-docs`). It is installed with `claude mcp add`, and a CLAUDE.md rule can make Claude call it automatically. Effectiveness claims come from Upstash, the vendor. — [KDnuggets: Context7 with Claude Code](https://kdnuggets.com/how-to-give-claude-code-up-to-date-documentation-with-context7); [upstash/context7 GitHub](https://github.com/upstash/context7); [Upstash blog](https://upstash.com/blog/context7-llmtxt-cursor)
- llms.txt is a pre-processed docs summary for LLMs, and Context7 ingests submitted llms.txt files. No independent measurement of its benefit was found. — [Upstash blog](https://upstash.com/blog/context7-llmtxt-cursor)

### Inferences
- An MCP server is tooling config, so it needs team agreement. A user-scope MCP on one laptop affects only that teammate, while a project `.mcp.json` affects everyone.
- Context7 is a free hosted service, not a package dependency. It is low-cost to try per user, but it sends queries to a third party.

### Gaps
- No independent benchmark of Context7 or llms.txt accuracy gains was found.

## Q4: PWA considerations for a mobile-first web app paired with an Android app

### Takeaway
The app already has a Next.js `manifest.ts`, but it needs brand-consistent name and colours, real PNG and maskable icons, `viewport-fit=cover`, and safe-area-aware bottom navigation. Standalone-mode safe-area behaviour is inconsistent on iOS, so test on real devices.

### Cited Findings
- The Next.js App Router supports `app/manifest.(js|ts)` returning fields like `display: 'standalone'`. — [Next.js docs: PWAs](https://nextjs.org/docs/15/app/guides/progressive-web-apps)
- A WebKit bug report says `viewport-fit=cover` fixes safe-area insets for home-screen web apps, `env(safe-area-inset-bottom)` returned 0 in standalone mode without it, and `black-translucent` caused odd positioning. — [WebKit Bugzilla 236445](https://bugs.webkit.org/show_bug.cgi?id=236445)
- A Next.js PWA boilerplate recommends making the bottom nav a flex child of a full-height `dvh` column instead of `position: fixed; bottom: 0`, because the fixed version can sit above the iOS home indicator in standalone mode. Another guide pads it with `max(1rem, env(safe-area-inset-bottom))`. Reports conflict on whether insets read as 0 in standalone mode. — [PWA boilerplate (jqueryscript)](https://next.jqueryscript.net/next-js/pwa-boilerplate-native-app-template); [WeWeb community thread](https://community.weweb.io/t/pwa-safe-area-using-env-safe-area-inset-bottom/17206.md); [Frontend Masters: safe areas](https://frontendmasters.com/courses/pwas-v2/safe-areas-with-css-environmental-variables)
- web.dev's PWA "App design" module covers app-like design for installed PWAs (display modes, safe areas, theme colour). — [web.dev Learn PWA: App design](https://web.dev/learn/pwa/app-design)

### Inferences
- Zero-dependency fixes for this repo:
  - Align `manifest.ts` with the layout metadata: name and short_name "OutThere", `theme_color: #1e3d30`, `background_color: #fcf6e6`.
  - Add 192/512 PNG icons and a `purpose: "maskable"` icon.
  - Add `viewportFit: "cover"` to the `viewport` export.
  - Add `pb-[max(env(safe-area-inset-bottom),0.75rem)]`-style padding, or a `--safe-bottom` token, to the bottom nav and `PageShell`.
  - Use `dvh` units.
- A service worker or offline caching would need either hand-written `sw.js` (zero deps) or a library like Serwist (a dependency). For a hackathon, installability alone probably does not require a service worker in Chromium today. Not verified here (see Gaps).
- Pairing with Android: keep the same Inter font (already done) and the same brand tokens. Consider exporting the token values in a form the Android team can copy, such as a JSON or Kotlin colour list generated from `theme.css`.

### Gaps
- The current Chromium installability criteria (service worker requirement in 2026) were not verified in this session.
- Exact current iOS 26 standalone safe-area behaviour was not confirmed. Sources conflict.

## Q5: Icons, fonts with Romanian diacritics, and illustrations that avoid the generic AI look

### Takeaway
Anthropic explicitly lists Inter (the current font) among overused "AI default" fonts. Pairing Inter body text with a distinctive display font is the cheapest way to stand out. Any font must be checked for real comma-below ș/ț (U+0218–U+021B), because many fonts render cedilla forms instead. The repo's custom `icons.tsx` and hamster illustrations are already a distinctiveness asset.

### Cited Findings
- The frontend-design guidance names Inter, Roboto, Arial and system fonts as overused. It recommends pairing a distinctive display font with a refined body font, and dramatic weight and size contrast. — [Claude blog](https://claude.com/blog/improving-frontend-design-through-skills); [frontend-design skill mirror](https://mcpservers.org/claude-skills/anthropic/frontend-design)
- Some fonts map Romanian ș/ț to the legacy cedilla glyphs (Ş ş Ţ ţ). Reports exist for Open Sans and Arimo on Google Fonts. — [Mozilla bug 1419570](https://bugzilla.mozilla.org/show_bug.cgi?id=1419570); [Mozilla support thread](https://support.mozilla.org/pl/questions/1041333); [Fedora L10N Ro fonts](https://fedoraproject.org/wiki/L10N/Tasks/Ro_fonts)
- Font Squirrel lists Romanian-supporting fonts (e.g. PT Sans/PT Serif). — [Font Squirrel: Romanian](https://www.fontsquirrel.com/fonts/list/language/romanian)
- shadcn presets include an icon library choice, and `registry:font` can distribute fonts. — [shadcn CLI v4](https://ui.shadcn.com/docs/changelog/2026-03-cli-v4)

### Inferences
- Fonts are zero-dependency through `next/font/google`, which self-hosts at build time. Always request the `latin-ext` subset (as the layout already does) and visually test the string "Și știi ce? Țara, însă, câștigă" in the chosen display font.
- Candidate display fonts to test are left unverified on purpose; see Gaps. Pick one with a playful or rounded character that fits the "Joacă" hamster brand. Check its specimen page for the U+0218–021B glyphs before committing.
- Icons: keep `app/_ui/icons.tsx` (zero deps, consistent stroke). If the team approves a dependency, an icon package such as Lucide (shadcn's usual default) or Phosphor (has a "duotone/fill" style that is less generic) would give breadth. Either way, AGENTS.md should name **one** icon source so agents do not mix sets.
- Illustrations: the existing hamster mascot (`Hamster.tsx`, `HamsterNote.tsx`, `--color-fur`, `--color-outline`) is the strongest anti-generic asset. Rules should tell agents to reuse it and not to generate stock-like SVG blobs or emoji. Event photos (`EventPhoto.tsx`) also beat illustrations for a real-world social app.

### Gaps
- No authoritative 2025-2026 list was found of Google Fonts confirmed to have correct comma-below ș/ț. Inter's coverage (believed good in `latin-ext`) and display candidates (e.g. Bricolage Grotesque, Fraunces, Space Grotesk, Nunito, Baloo 2) were **not verified** in this session.
- No sourced 2025-2026 comparison of icon sets (Lucide vs Phosphor vs Tabler) or illustration libraries was gathered.

## Q6: Lowest-friction upgrade path for the current stack (Next.js 16 + React 19 + Tailwind v4 + Supabase)

### Takeaway
The stack is already the agent-preferred stack. The upgrade path is incremental and can start with zero new dependencies: semantic tokens, design rules, PWA fixes and shell components. Only then, with approval, add shadcn components selectively and possibly Motion.

### Cited Findings
- The `globals.css` comment in the repo itself names the intended path: "semantic tokens (bg-accent, text-muted) page by page" (local repo, read-only inspection).
- Tailwind v4 supports CSS-first tokens, removing defaults with `initial`, and shared theme files. — [Tailwind docs](https://tailwindcss.com/docs/theme)
- shadcn supports Next.js templates, presets, `--dry-run`/`--diff`, per-component installs, and `eject` to drop the `shadcn` package dependency. — [shadcn CLI v4](https://ui.shadcn.com/docs/changelog/2026-03-cli-v4); [shadcn changelog](https://ui.shadcn.com/docs/changelog)
- Anthropic recommends the Motion library for React animations when available. — [Claude blog](https://claude.com/blog/improving-frontend-design-through-skills)

### Inferences
Suggested phased plan. Each phase maps to a small TASKS.md task under ~300 lines:
1. **Phase 0 (zero deps):**
   - Add semantic tokens to `globals.css` (or a new `app/theme.css`).
   - Add the "Design rules" section to AGENTS.md (needs human OK).
   - Fix the manifest, `viewportFit` and safe areas.
   - Document the `app/_ui` components and the `/tema` showcase as the visual reference.
2. **Phase 1 (zero deps):**
   - Migrate high-traffic pages (feed, activity, profile) from `green-*`/`stone-*` classes to semantic tokens.
   - Choose and add one display font via `next/font`.
3. **Phase 2 (needs dependency approval, optional):**
   - `npx shadcn@latest init --dry-run` to inspect the changes.
   - Merge its token names onto the existing semantic tokens.
   - Add only the components that are missing (Sheet/Drawer, Toast, Select/Combobox).
   - Optionally add the shadcn MCP and skills, `motion`, and an icon package. Add each dependency in its own commit per team rule §7.
4. Avoid Mantine, Ionic and Konsta. Each adds a second styling or component paradigm next to the existing Tailwind code, which raises inconsistency risk across several agents.

### Gaps
- The impact of Next 16-specific features (`cacheComponents`, `partialPrefetching`) on client-heavy UI libraries such as Radix/Base UI portals or Motion was not researched. Agents should consult `node_modules/next/dist/docs/` as the repo instructs.
