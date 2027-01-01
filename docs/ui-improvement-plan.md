# UI Improvement Plan - Reference Study and Option C.2 "Deep Field"

> **Created:** 2026-12-19
> **Status:** Complete - Phases 0-5 done (historical plan; palette superseded)
> **Reference:** shared Behance-style cricket player dashboard mockup (dark green/teal, rich cards, profile card + widgets + side rail)
> **Palette note:** This plan records the Dec 2026 "Deep Field" redesign. The shipped app now uses the **India Blue v2** dark theme and optional **Warm Paper** light theme; current tokens live in `web/app/globals.css` and are documented in `docs/design-options.md` (Option C) and `web/README.md`. Token values and contrast figures below are kept as history; see "Follow-up review" at the end of Phase 5 for what changed in Jan 2027.
> **Current baseline at time of writing:** Option C.2 "Deep Field" foundation (`web/app/globals.css`, `web/components/**`)

## What the reference gets right

1. **Warm dark canvas.** Deep green-black with a teal glow feels premium and sport-specific. Our pure `#000` with neutral grays reads sterile.
2. **Layered card hierarchy.** One large identity card, medium widgets, compact side cards. Radius, borders, inner highlight and shadow create depth without clutter.
3. **Big single-number callouts.** `70%`, `100%`, `80%` with a short label and one line of context. The eye lands on the insight, not the axis.
4. **Editorial composition.** Player card left, performance + events centre, records/feeds right. The page feels designed as a whole, not a stack of equal panels.
5. **Compact nav and controls.** Pill nav, pill tabs, quiet inactive states, teal active underline.
6. **Restrained motion.** Subtle light/glow, hover lift, active accent. No heavy animation.

## What not to copy

- Player photos, jersey artwork, league logos, event posters and news/social feeds (copyright + not in our data).
- Invented "fitness %" or "recovery" widgets. Every number must be computed from Cricsheet data.
- Nested window frame and floating social action rail - portfolio mockup chrome, not app UX.
- Dense decorative text that hides the real stats.

## Current gaps (live screenshots, 2026-12-19)

- **Home:** first viewport is mostly headline + empty right highlight card while its data loads; lots of unused black on desktop; four CTAs wrap into an awkward 2 x 2 block at ~1220px.
- **Player:** hero is large but sparse; controls are split across two disconnected columns with format/Super Over stranded below; every panel has the same gray weight.
- **System:** panel radius/border/shadow are uniform; cyan is the only mood; no ambient brand colour; charts lack an at-a-glance insight header.
- **Strength to protect:** dense sortable tables, Geist typography, real-data discipline, 390px no-overflow, accessible focus states, reduced-motion support.

## Direction: Option C.2 "Deep Field" (historical proposal — superseded by India Blue v2)

Evolve Option C rather than replace it: same fonts, data-first density, flat semantic colours and accessibility, with a warmer field palette and stronger composition. The table below is the original Dec 2026 proposal; the shipped India Blue v2 / Warm Paper tokens are in `docs/design-options.md`.

| Token | Baseline before C.2 | Proposed C.2 (historical) |
|---|---|---|
| Canvas | `#000000` | `#050a09` with decorative field glows (`#0f3b34`, `#0a2d2b`) |
| Surface 1/2/3 | `#181818` / `#1f1f1f` / `#272727` | `#0c1513` / `#111d1a` / `#172622` (green-tinted) |
| Line / strong line | `#272727` / `#313131` | `#1e302b` / `#2b443d` |
| Primary accent | cyan `#22d3ee` | teal `#2dd4bf` (cyan kept for data/Win/Link semantics) |
| Secondary accent | lime `#a3e635` | unchanged (win/positive only) |
| Text | `#f2f2f2` / `#a6a6a6` / `#737373` | `#f3f7f5` / `#a3b5ae` / `#7d9189` |
| Radius | 8-12px | panels `16px`, inner cards `12px`, pills `999px` |
| Elevation | border only | 1px top inner highlight + soft `0 16px 40px rgba(0,0,0,.35)` on focal cards |
| Type | Geist + Geist Mono | unchanged |

Rules:

- Gradients only for the ambient page glow and subtle focal-card sheen; data surfaces stay flat.
- Teal = brand/navigation/primary actions. Cyan/lime/pink/amber keep their existing data meanings.
- All text pairs must keep WCAG AA contrast; test on tinted surfaces.
- No new font, icon set, image assets or runtime dependency.

---

## Phase 0 - Foundation and visual language (P0) - Done

**Goal:** Change the feel globally with tokens and shared components before touching individual pages.

- [x] Update CSS variables in `web/app/globals.css`; add `--elev-*`, `--radius-*`, `--field-*` tokens.
- [x] Add a fixed, `aria-hidden` ambient field backdrop (two radial teal/green glows, no animation, disabled in print).
- [x] Restyle shared primitives:
  - [x] `Panel.tsx`: 16px radius, subtle top highlight, optional `tone="focal"` for the lead card.
  - [x] `Kpi.tsx`: inset stat tiles, tabular numbers, accent rail only on the primary stat.
  - [x] `Tabs.tsx` / `SegmentedControl.tsx`: teal active underline/pill, calm inactive text.
  - [x] `Badge.tsx`, `Button.tsx`, `DataTable.tsx`: align radius/line tokens; table header tinted surface, sticky header contrast.
- [x] Update `docs/design-options.md` with the C.2 token evolution.

**Acceptance:** contrast check (AA) on every text/background pair; focus-visible ring still visible on teal; 390px no overflow; no visual regression in empty/error/skeleton states. (Text-3 was adjusted to `#7D9189` during this phase for AA on tinted surfaces; the current values are `#8f9db3` dark / `#6b5e4c` light after later palette changes.)

## Phase 1 - App shell and Home bento (P0) - Done

**Goal:** First viewport feels like a product, not a text landing page.

**Implemented:** compact circular search trigger in the nav (`.nav-search-btn`) opening a portalled command-palette dialog (`GlobalSearch.tsx`) with `Ctrl/Cmd+K`, combobox/listbox keyboard navigation, focus trap, scroll lock, Escape/backdrop close and focus restore; asymmetric Home hero with focal "Spotlight · All T20s" Kohli card (verified shirt number `18`, fallback monogram) and one row of four CTAs; 12-column bento composing player search + featured profiles (8 cols), compact DOM bar-list run leaders (4 cols) and an 8-card latest results strip (12 cols, league badge, winner accent, outcome colour and Super Over badge, linking to `/scorecard?match=...`). Old `HERO_CHIPS` row removed; hero title stepped down to 48px.

- **Nav:** keep the floating pill. Add a compact "Search players" trigger that opens the existing player search as an overlay/command palette (keyboard `Ctrl/Cmd+K`), so search is global like the reference nav search icon.
- **Home hero:** asymmetric two-column hero. Left: eyebrow, headline, one-line proof, CTAs in a single row (wrap cleanly at tablet). Right: live "Spotlight - Virat Kohli" identity card with avatar monogram, team, runs/SR/wickets; replace blank skeleton with a sized card skeleton and a direct link to the profile.
- **Bento section:** compose `PlayerSearch`, `FeaturedTiles` and `RunLeaders` into a 12-column bento grid:
  - Player search + featured profiles (8 cols)
  - Run leaders (4 cols, compact list with bars)
  - Latest results strip (new, 12 cols): 6-8 recent match cards from `fact_match`/`v_match_summary` with winner, margin and result colour.
- Cut the hero display size one step on desktop (60 -> 48) and tighten vertical padding by ~20%; remove filler tag row duplication if it competes with CTAs.

**Acceptance:** real data visible in first viewport on 1440/1280; no horizontal scroll at 390; LCP remains text/card, no new images; skeleton dimensions match loaded cards to avoid CLS.

## Phase 2 - Player Profile redesign (P0-P1) - Done

**Goal:** Bring the reference's identity-card + insight-widgets composition to the player page using real data.

**Implemented:** jersey-number monogram identity card (shirt number only from verified `PLAYER_META`, otherwise initials), compact primary-stat cluster with quiet share actions, one rounded sticky toolbar merging player select/search, format control, Super Over toggle and tabs, three computed signal cards in `signal-cards.tsx` with formula tooltips, overview bento with a two-column lead season chart + insight caption and stacked radar/donut side column, and a matching loading skeleton. Signal formulas are documented in `docs/data_dictionary.md`.

- **Identity card (hero):**
  - Left: enlarged monogram avatar with CSS jersey stripe/number treatment (e.g. `#18` for Kohli; use shirt number only when known in `PLAYER_META`, otherwise monogram).
  - Name, country/team/role, format badge; career primary numbers (Runs, SR, Matches, Wickets) as a compact right cluster.
  - Move Copy link / data badge into a quiet overflow area, not competing with stats.
- **Sticky profile toolbar:** merge player picker, global search trigger, format SegmentedControl, Super Over toggle and tabs into one rounded toolbar under the hero. Stays sticky on desktop. Tabs originally scrolled horizontally at 390px; they now wrap at narrow widths (see the Jan 2027 follow-up below). Removes the orphaned controls gap.
- **Three signal cards (computed, no invented metrics):**
  1. **Form meter** - 0-100 score from last 10 innings/spells vs career baseline (runs/SR or wickets/economy), with one-line comparison and info tooltip.
  2. **Milestone watch** - next boundary milestone (runs to next 1,000 / wickets to next 25 / 50) with marker and progress bar.
  3. **Phase edge** - best phase vs format benchmark, value + delta; lower is better for economy.
  - Add small `?` info popovers defining formulas. Document formulas in `docs/data_dictionary.md`.
- **Overview bento:** lead chart spans 2 columns with an insight caption ("Best season: 2023 - 741 runs"); radar and donut stack in a side column; retain existing chart components.
- **Loading:** preserve the `updating` dim + aria-busy behaviour; signal cards skeleton-match layout.

**Acceptance:** all three signal cards derive from existing `PlayerSplit` / `getPlayerForm` data; no new SQL unless a milestone needs career totals already present; 390px no overflow; loading switch keeps toolbar interactive.

## Phase 3 - Analytics tabs polish (P1) - Done

- Add a shared `InsightHeader` strip to Form, Venues and Matchups: headline stat + one-line evidence + range control.
  - Form: peak score / best rolling window.
  - Venues: top ground by runs or wickets, with innings count.
  - Matchups: most-faced bowler / most-dismissed batter; strong/weak opponent split.
- **Form charts:** soft teal area fill under rolling SR/econ line; highlight best innings bar; compact colour legend (Win/Loss/Tie/NR) above chart; hover retains current tooltip detail.
- **Venues:** focal top-ground card with initials crest + key numbers, remaining 7 bars below; tables keep sort headers.
- **Matchups:** top head-to-head card with two-tone dominance bar (runs vs wickets context); tables stay dense; opponent splits collapsible below.
- Keep reduced-motion behaviour and zero Recharts animation when preferred.

**Acceptance:** each tab answers one question in its first card; no nested card clutter; all numbers match existing queries.

**Implemented:** shared `InsightHeader` strip (`insight-header.tsx`, `.insightStrip`) at the top of Form, Venues and Matchups: icon, kicker, headline metrics with evidence line and, on Form, the range control folded into the strip (rolling-window note + Last 20 / Last 40 / All); Form charts show a compact Win/Loss/Tie/No result legend above the bars and an outlined best-innings/best-spell bar, while rolling SR/economy switch to a soft teal gradient area under the line; Venues leads with a focal top-ground card (initials crest, key numbers) and moves the remaining seven grounds into a sorted bar chart above the existing sortable summary table; Matchups leads with a top head-to-head card carrying a two-tone delivery-dominance bar (scoring balls vs dot balls for batting, dot balls bowled vs scoring balls conceded for bowling; label/percentage legend + `role="img"` summary), keeps the existing bars and dense tables, and folds opponent splits into a native `<details>` disclosure below. All motion still collapses under `prefers-reduced-motion` and Recharts animation stays off when reduced motion is preferred.

## Phase 4 - Cross-page consistency (P1-P2) - Done

- **Leaderboards:** top-3 podium cards (rank, avatar monogram, value) above the sortable table; current filters stay.
- **Scorecard:** scoreboard-style hero with team colour bars and result chip; innings switcher as segmented pills; wicket timeline as cards.
- **Teams:** identity header using team colour + initials crest; standings/qualification line highlighted; alias-resolution behaviour unchanged.
- **Tournament:** phase bento (champion, final, team count, match count) + matches timeline; preserve Super Over policy.
- **Compare:** side-by-side identity cards with centre metric deltas; keep table as detail below.

**Acceptance:** one shared visual language across all routes; no duplicated one-off card CSS where a shared primitive exists.

**Implemented:** **Leaderboards** replaces the chart/KPI strip with a top-3 podium built from `Panel` cards (focal No. 1 with crown, `PlayerAvatar` monograms, value, unit and gap to No. 1) above a "Complete top 10" sortable table with median hint; metric pills and "Open a profile" stay. **Scorecard** leads with a focal scoreboard hero (two team rows carrying a generated identity colour bar from `teamAccent()`, winner crown and lime score, result/league/toss/Super Over badges), followed by segmented innings pills that switch the single innings block and a "Fall of wickets" card grid (sequence, score, batter, dismissal detail, over). **Teams** swaps the text header for a focal identity panel (initials crest tinted with the generated team accent, record badges) plus a segmented win/loss/tie/no-result standings bar with legend and win-rate figure; alias-resolution logic untouched. **Tournament** opens with a four-card phase bento (champion = winner of the latest covered match, final fixture/venue + Super Over badge, team count, match count with decided/scores-of-180+ context) replacing the old KPI strip; the Matches tab adds a horizontally scrollable match timeline of cards linking to each scorecard. **Compare** drops the KPI strip and duplicate bottom player cards for side-by-side identity cards (avatar, meta, runs/strike rate/wickets, role, Open profile) followed by a "Metric deltas" table showing each player's value and gap to the group best, with the radar and Head to head table kept below as detail.

## Phase 5 - Motion, accessibility, performance and QA (P1-P2) - Done

- Motion tokens: 150-200ms hover lift on interactive cards, 120ms tab/underline, 180ms chart reveal; all disabled under `prefers-reduced-motion`.
- Accessibility pass: keyboard path for global search, sheet focus trap, `aria-live` announcements for loading/switching, tooltips reachable on focus/hover, contrast audit.
- Performance: no raster assets; keep Recharts lazy where already; verify bundle size unchanged or smaller.
- QA matrix: 390, 768, 1280, 1440 on production build; console error-free; `npm run typecheck`, `npm run build`.
- Optional: add Playwright visual smoke script outside tracked app assets if repeatable screenshot checks are wanted.

**Implemented:** Shared motion tokens cover 150-200ms card lifts, `--dur-tab: 120ms` tab/underline transitions, and `CHART_REVEAL` (180ms ease-out) on every Recharts Bar/Line/Area/Radar/Pie series with `isAnimationActive={!reduced}`; the global `prefers-reduced-motion` rule collapses animations and transitions (computed `1e-05s` verified). The mobile nav menu is a focus-trapped `role="dialog"` (`aria-modal="true"`, `aria-label="Site menu"`) locking scroll, focusing the first link, wrapping Tab/Shift+Tab across toggle and links, closing on Escape or route change, and restoring focus and scroll. `Tabs` adds Home/End keys and a polite `role="status"` announcement of the active section; loading skeletons on every route expose `role="status"`/`aria-live="polite"` with visually hidden status text; Global Search keeps its Ctrl/Cmd+K, Arrow, Enter and Escape keyboard path. Every Recharts root enables `accessibilityLayer` for focus plus arrow-key tooltips, chart grids/ticks use shared theme tokens, and `--text-3` cleared WCAG AA on all four surfaces at the time (`#879a92` in that era; now `#8f9db3` dark / `#6b5e4c` light). QA: `npm run typecheck` and `npm run build` passed (11 static routes; 28 JS files 1,792 KB raw / 517 KB gzip; 8 CSS files 76 KB raw / 18 KB gzip; no raster assets). A headless Chrome matrix at 390x844, 768x1024, 1280x900 and 1440x900 passed all 32 route loads with zero horizontal overflow, zero visible skeletons after settle and zero console errors, plus mobile menu dialog/focus/Escape assertions; keyboard chart tooltips, Tabs Home/End, global search keyboard navigation and reduced-motion collapse were verified locally on the static export.

### Follow-up review — Jan 2027 (better-interface audit, phases 1–6)

A read-only interface review of all eight routes (dark + light themes) found 8 HIGH, 4 MEDIUM and 2 LOW issues; all were fixed in 15 commits (`bf936b4..9ef7369`) on `main`:

- **Layout at 320px:** home tagline wraps (normal spaces between word spans), grids use `minmax(0, 1fr)`, compare loading skeleton is fluid; all routes sweep to zero page-level horizontal scroll at 320 / 360 / 390 / 1280.
- **Player toolbar:** tabs and the format segmented control wrap at narrow widths instead of hiding a horizontal scrollbar; tabs now carry `id`, `aria-controls`, `role="tabpanel"` and `aria-labelledby`.
- **Contrast:** light-theme accents darkened (`--saffron #92400e`, `--lime #854d0e`, `--cyan #155e75`); home tagline reveal is colour-only from `--text-2` to `--text-1` at full opacity. Both themes measure zero failing flat text pairs.
- **Accessibility semantics:** leaderboard `<Select>` labelled; truncated venue / team / player / rank text carries `title`; `Panel` heading level is configurable (h2 default, h4 inside innings); player section headings moved to h2/h3; podium link and Super Overs accessible names match visible text.
- **Typography:** 10–11px UI metadata raised to a 12px floor via `--font-size-meta` (including chart ticks).
- **Motion:** live-score strip has Pause / Resume updates; hover-only effects are gated behind `@media (hover: hover) and (pointer: fine)`.
- **Verification:** `npm run typecheck` clean; Lighthouse accessibility / best practices / SEO 1.00 with zero failures on all eight routes; dark and light contrast audits clean; keyboard focus rings and reduced-motion collapse re-checked. Not verified: real screen readers, touch hardware, Firefox / Safari, injected network failures.

---

## Suggested execution order

| Order | Slice | Why first | Main files |
|---|---|---|---|
| 1 | Phase 0 tokens + primitives | One commit lifts every screen; lowest risk | `web/app/globals.css`, shared components |
| 2 | Phase 1 Home bento + global search | First impression / portfolio; uses existing queries | `web/components/home/*`, `web/components/nav.tsx` |
| 3 | Phase 2 Player identity + toolbar + signals | Core product page; reference's strongest idea | `web/components/pages/player/*` |
| 4 | Phase 3 analytics tabs | Finishes the recent feature set | `web/components/pages/player/analysis-*` |
| 5 | Phase 4 remaining pages | Consistency pass | `web/components/pages/*` |
| 6 | Phase 5 polish + QA + docs | Final verification | docs + snapshots |

## Guardrails

- One logical change per conventional commit; push `origin main`.
- Never commit generated `web/public/data`, `web/public/duckdb`, `web/.next`, `web/.vercel`.
- Deploy only with `vercel --prod --yes` from `web/` (Git-triggered Vercel deploys disabled via Ignore Command).
- No copyrighted player photos, league marks or mocked fitness/social data.
- Keep single font family (Geist + Geist Mono), AA contrast in both themes, 320px no page-level viewport overflow.
- Keep docs (`web/README.md`, `docs/design-options.md`, `docs/data_dictionary.md`) in step with code and any new metric definitions.

## Open choices for approval (resolved)

1. **Scope:** Phases 0–5 were delivered in full.
2. **Palette:** Option C.2 "Deep Field" was adopted, then evolved to India Blue v2 with an optional Warm Paper light theme.
3. **Global search:** shipped as the nav command-palette search (`Ctrl/Cmd+K`, `GlobalSearch.tsx`).
