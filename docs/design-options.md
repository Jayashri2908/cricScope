# UI Design Options

> **Selected:** **Option C — Modern Sports Analytics** (2026-12-04). The Streamlit app and the Power BI companion use this direction. B + A remains the fallback if dense tables need a lighter treatment.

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

**Streamlit theme sketch:**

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

**Streamlit theme sketch:**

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

## Option C — Modern Sports Analytics

**Status: Selected.** The app uses this direction: dark canvas, glass cards, cyan/lime accents, Space Grotesk headings, radar and phase visuals, and a dark Plotly theme.

**Mood:** Data product, dark, high-performance.

| Token | Value |
|---|---|
| Canvas | Near-black `#0A0E1A` |
| Surface | Slate `#111827` |
| Accent | Cyan `#22D3EE` |
| Secondary | Lime `#A3E635` |
| Highlight | Pink `#F472B6` |
| Text | `#E5E7EB` / muted `#94A3B8` |
| Type | Space Grotesk headings + Inter body; mono numerals |

**Layout:** Dark canvas, glass cards, gradient hero, sticky filter rail. Uses radar charts, heatmaps, phase bars, and comparison overlays. The player profile feels like a scouting product.

**Signature components:** radar comparison, phase heatmap, percentile bars, gradient KPI cards, dark Plotly theme.

**Streamlit theme sketch:**

```toml
[theme]
primaryColor = "#22D3EE"
backgroundColor = "#0A0E1A"
secondaryBackgroundColor = "#111827"
textColor = "#E5E7EB"
font = "sans serif"
```

**Pros:** Stands out in a portfolio; ideal for advanced metrics and comparisons; cohesive dark charts.

**Cons:** Readability and accessibility are harder; can feel over-designed; the embedded Power BI report is light-themed unless rebuilt dark.

**Best for:** Compare Players, Advanced Analytics, Home.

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

**Streamlit theme sketch:**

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

The user selected C for maximum portfolio impact and a distinctive scouting-product feel. The app therefore leads with dark glass surfaces, cyan/lime accents, phase radars, percentile bars, and a dark Plotly theme. The main trade-off is readability and more CSS work; tables will stay high-contrast and the dense leaderboard views will borrow B's compact spacing.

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
2. Add the Streamlit theme and shared layout components.
3. Build the Home and Player Profile pages first.
4. Keep the Power BI report visually aligned in Phase 6.
