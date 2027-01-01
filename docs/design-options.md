# UI Design Options

> **Selected:** **Option C — Modern Sports Analytics** (2026-12-04). The Next.js web app and the Power BI companion use this direction. The web app's visual language later evolved from C.2 "Deep Field" to **"India Blue v2"** (dark default) with an optional **"Warm Paper"** light theme — see Option C below for the current tokens. B + A remains the fallback if dense tables need a lighter treatment.

The app is a cricket analytics product, not a generic dashboard. The design must make dense stats easy to scan, work on mobile, and still look distinctive enough for a portfolio.

All options avoid copyrighted logos and player photos. Player identity can use initials, generated avatars, country flags, and team colour accents.

---

## Visual previews (start here)

Open **`docs/mockups/index.html`** to see all five directions as visual cards, then open any card for the full page. The live preview is **`docs/mockups/preview.html`**; use the floating **A / B / B+A / C / D** switcher to compare themes with the same sample data.

| Preview | Link |
|---|---|
| A — Broadcast Scorecard | [`preview.html?theme=a`](mockups/preview.html?theme=a) |
| B — Cricbuzz Clean | [`preview.html?theme=b`](mockups/preview.html?theme=b) |
| B + A — Recommended Hybrid | [`preview.html?theme=ba`](mockups/preview.html?theme=ba) |
| C — Modern Sports Analytics | [`preview.html?theme=c`](mockups/preview.html?theme=c) |
| D — Editorial Magazine | [`preview.html?theme=d`](mockups/preview.html?theme=d) |

These are static design mockups, not the final app. Sample numbers are illustrative and will be replaced by Cricsheet-derived statistics.

---

## Option A — Broadcast Scorecard

**Mood:** TV broadcast, premium, authoritative.

| Token | Value |
|---|---|
| Canvas | Deep navy `#0B1F3A` |
| Surface | White `#FFFFFF` / slate `#1E293B` |
| Accent | Gold `#F2B84B` |
| Alert | Red `#E5484D` |
| Text | White `#F8FAFC` on navy, ink `#0F172A` on white |
| Type | Inter or Source Sans 3; bold uppercase labels, tabular numerals |

**Layout:** Full-width navy hero with the tournament/player name, a gold rule, and a scorecard-style card grid. Team blocks sit left and right with the result in the centre. Charts live on white cards with navy headers.

**Signature components:** scorecard cards, team-vs-team header, gold divider, "Player of the Match" ribbon, large result typography.

**App theme sketch:**

```toml
[theme]
primaryColor = "#F2B84B"
backgroundColor = "#F8FAFC"
secondaryBackgroundColor = "#0B1F3A"
textColor = "#0F172A"
font = "sans serif"
```

**Pros:** Matches the visual language of the existing Power BI report; memorable; excellent for match pages and the tournament report.

**Cons:** Large dark blocks can feel heavy; less efficient for long tables; needs careful contrast work.

**Best for:** Home hero, Match Scorecard, Power BI Tournament Report.

---

## Option B — Cricbuzz Clean

**Mood:** Familiar, fast, content-first.

| Token | Value |
|---|---|
| Canvas | White `#FFFFFF` |
| Surface | Light gray `#F8FAFC` |
| Accent | Cricket red `#D71920` |
| Success | Green `#16A34A` |
| Text | Ink `#111827` / muted `#6B7280` |
| Type | Inter; compact 13–14 px tables; bold tabular numbers |

**Layout:** Top navigation with search, a compact player header, a KPI strip, then tabs for Overview / Batting / Bowling / Fielding / Recent. Tables are dense but readable; charts are secondary and sit in cards.

**Signature components:** sticky search, compact stat tables, red active tab, form chips (W / L / NR), recent-innings table.

**App theme sketch:**

```toml
[theme]
primaryColor = "#D71920"
backgroundColor = "#FFFFFF"
secondaryBackgroundColor = "#F8FAFC"
textColor = "#111827"
font = "sans serif"
```

**Pros:** Users already understand the pattern; dense data fits; mobile-friendly; fast to build well.

**Cons:** Can look generic; risks feeling like a Cricbuzz clone; less "wow" in a portfolio.

**Best for:** Player Profile, Leaderboards, Scorecard tables.

---

## Option B + A — Recommended Hybrid

**Mood:** Familiar analytics product with a premium broadcast frame.

| Token | Value |
|---|---|
| Canvas | White `#FFFFFF` |
| Surface | Light gray `#F8FAFC` |
| Header | Deep navy `#0B1F3A` with gold `#F2B84B` rule |
| Accent | Cricket red `#D71920` for active tabs and key actions |
| Secondary | Green `#16A34A` for form and positive deltas |
| Text | Ink `#111827` / muted `#6B7280` |
| Type | Inter throughout; tabular numerals; compact 13–14 px tables |

**Layout:** B's compact white body and dense tables, with A's navy/gold header and player hero. The top of the page feels broadcast-grade; the body stays fast to scan and mobile-friendly.

**Signature components:** navy/gold hero, gold top rules on KPI cards, red active tabs, compact tables, form chips, restrained charts.

**Pros:** Best balance of familiarity, density, and portfolio polish; consistent with the existing Power BI report; fastest path to a strong MVP.

**Cons:** Less visually radical than C or D; needs discipline to avoid becoming a plain Cricbuzz clone.

**Best for:** Home, Player Profile, Leaderboards, Power BI Tournament Report.

**Visual mockup:** [B + A Hybrid](mockups/preview.html?theme=ba)

---

## Option C — Modern Sports Analytics (C.2 "Deep Field" → "India Blue v2")

**Status: Selected, evolved, and implemented.** The app runs a static-export analytics front end in Geist / Geist Mono with dense real-data tables. The direction has been through two evolutions:

- **C.2 "Deep Field"** (Dec 2026) — warm green-black canvas, green-tinted surfaces, teal chrome, cyan / lime / pink / amber data accents.
- **India Blue v2** (current) — a two-theme system built around one royal-blue brand: dark default ("India Blue v2": near-black ink canvas, neutral charcoal surfaces, royal jersey blue fills, azure text/icons, saffron warmth, gold for wins) plus an optional light theme ("Warm Paper": alabaster canvas, warm white cards, espresso ink, same royal blue and darker data inks tuned for contrast).

Gradients appear only as ambient backdrop fields or subtle focal-card sheen, never on data surfaces.

**Mood:** Data product, calm, premium match-day broadcast — night session by default, warm paper in daylight.

| Token | Dark "India Blue v2" (default) | Light "Warm Paper" (`[data-theme="light"]`) |
|---|---|---|
| Canvas | `#07090e` + ambient blue / saffron backdrop fields (`#1f6bff`, `#ff9933`) | `#f7f2e8` |
| Surfaces | `#0d1017` / `#131822` / `#1a2130` / `#222b3d` | `#fffdf8` / `#fbf6ec` / `#f3eadb` / `#e9dcc7` |
| Border lines | `#273144` / strong `#38465f` / hover `#4c5d7d` | `#e6d9c4` / strong `#d3c1a4` / hover `#b8a27f` |
| Brand accent | Azure `#4d9fff` for text/icons; royal jersey blue `#1f6bff` for solid fills | Royal blue `#1d4ed8`; fill `#1f5fe0` |
| Data accents | Cyan `#5fd4ff` (ties / info), lime-gold `#facc15` (wins / positive), pink `#f472b6` + rose `#fb7185` (losses), amber `#fb923c` (caution); saffron `#ff9933` for live / highlights | Cyan `#155e75`, lime `#854d0e`, pink `#be185d`, rose `#be123c`, amber `#c2410c`, saffron `#92400e` |
| Text | `#f4f7fc` / muted `#aab6ca` / faint `#8f9db3` | `#1e1812` / muted `#574c3e` / faint `#6b5e4c` |
| Radii + depth | Panels `16px`, inner tiles `12px`, pills `999px`; 1px top inner highlight, focal-card soft shadow | Same |
| Motion | 120–500ms shared tokens; hover lifts / colour changes gated to hover-capable pointers; all collapsed under `prefers-reduced-motion` | Same |
| Type | Geist headings and body + Geist Mono tabular numerals; 12px metadata floor via `--font-size-meta` | Same |

Light accent tokens are deliberately darker than their dark-theme counterparts so small text on tinted badges, pills and chips keeps WCAG AA contrast (e.g. `.livePill` 5.6:1, `.inningsScore` 6.1:1, `.badge-lime` 5.6:1, field-lines "4" chip 5.3:1).

**Layout:** Flat cards on the ambient backdrop, one focal lead card per view with a subtle top sheen, inset KPI tiles with an accent rail on the primary metric only, azure underline tabs and segmented pills, tinted sticky table headers, dense sortable tables, and 1px top highlights instead of glass. At narrow widths grids shrink with `minmax(0, 1fr)`, profile tabs and format controls wrap instead of hiding a horizontal scrollbar, and pages hold 320px without horizontal overflow.

**Signature components:** inset KPI tiles with primary rail, focal panels, azure underline tabs with labelled tab panels, azure segmented control, tinted sticky tables, radar / phase / form charts, dense tables that scroll inside their own panel at narrow widths.

**Design tokens live in `web/app/globals.css`** (`--bg-0`, `--surface-*`, `--line-*`, `--accent*`, `--text-*`, `--radius-*`, `--elev-*`, `--field-glow-*`, `--dur-*`, `--font-size-meta`). Theme switching is handled by `ThemeToggle` toggling `data-theme` on the document. The earlier Option C sketch (Space Grotesk + Inter, glass cards, cyan primary) and the green/teal Deep Field palette are both superseded; the built app uses Geist and flat themed surfaces.

**Pros:** Distinctive portfolio-grade sports feel; cohesive dark and light themes with readable dense tables; semantic data colours protected while brand chrome stays calm; light theme covers bright-environment reading.

**Cons:** Deploying a new palette requires verifying contrast in both themes (tinted badges and small metadata are the usual failures); the embedded Power BI report is light-themed unless rebuilt.

**Best for:** Home, Player Profile, Compare Players, Advanced Analytics.

---

## Option D — Editorial Magazine

**Mood:** Story-led, premium, human.

| Token | Value |
|---|---|
| Canvas | Cream `#FAF7F0` |
| Surface | Warm white `#FFFFFF` / sand `#F5EFE6` |
| Accent | Terracotta `#C2410C` |
| Secondary | Forest `#14532D` |
| Highlight | Gold `#B45309` |
| Text | Ink `#1C1917` / muted `#78716C` |
| Type | Fraunces or Playfair Display headings + Inter body |

**Layout:** Large editorial hero, generous whitespace, feature cards, pull quotes, and fewer charts per screen. Player pages read like a profile story with stats embedded as evidence.

**Signature components:** serif headlines, drop caps, "story of the season" cards, large numbers with short captions.

**App theme sketch:**

```toml
[theme]
primaryColor = "#C2410C"
backgroundColor = "#FAF7F0"
secondaryBackgroundColor = "#F5EFE6"
textColor = "#1C1917"
font = "serif"
```

**Pros:** Distinctive and memorable; excellent for a blog or portfolio narrative; less likely to look like a clone.

**Cons:** Least efficient for dense stats; more custom CSS; harder to keep consistent across many pages.

**Best for:** Home, Player Story, About/Data.

---

## Comparison

| Criterion | A Broadcast | B Cricbuzz Clean | B + A Hybrid | C Analytics | D Editorial |
|---|---|---|---|---|---|
| Stats density | Medium | **High** | **High** | High | Low |
| Mobile friendliness | Medium | **High** | **High** | Medium | Medium |
| Portfolio wow factor | High | Medium | **High** | **High** | High |
| Build effort | Medium | **Low–Medium** | **Low–Medium** | High | High |
| Power BI consistency | **High** | Medium | **High** | Low | Medium |
| Familiarity for cricket fans | High | **High** | **High** | Low–Medium | Medium |

## Recommendation and decision

**Selected: Option C — Modern Sports Analytics.**

The user selected C for maximum portfolio impact and a distinctive scouting-product feel. The app therefore leads with flat, border-led panels on an ambient ink field, a royal-blue/azure brand with saffron highlights, cyan/lime data accents, phase radars, percentile bars, dense sortable tables borrowing B's compact spacing, and an optional warm-paper light theme for bright environments. The main trade-off is readability and more CSS work, so both themes are contrast-checked pair by pair.

**Fallback:** B + A remains the recommended lighter alternative if the dark treatment proves hard to read on projectors, mobile, or inside the embedded Power BI tab. The visual comparison is in `docs/mockups/index.html`; C is previewed at `docs/mockups/preview.html?theme=c`.

## What I need from you

Reply with one of:

- **A** — Broadcast Scorecard
- **B** — Cricbuzz Clean
- **C** — Modern Sports Analytics
- **D** — Editorial Magazine
- **B + A header** — recommended hybrid
- Or describe your own hybrid.

Once you choose, I will:

1. Record the decision in `docs/plan.md`.
2. Add the dark analytics theme and shared layout components.
3. Build the Home and Player Profile pages first.
4. Keep the Power BI report visually aligned in Phase 6.
