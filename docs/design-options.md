# UI Design Options

> **Gate:** No UI implementation starts until one option is selected. Reply with **A**, **B**, **C**, **D**, or a named hybrid. The choice will be recorded in `docs/plan.md` and applied consistently to Streamlit and Power BI.

The app is a cricket analytics product, not a generic dashboard. The design must make dense stats easy to scan, work on mobile, and still look distinctive enough for a portfolio.

All options avoid copyrighted logos and player photos. Player identity can use initials, generated avatars, country flags, and team colour accents.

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

## Option C — Modern Sports Analytics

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

| Criterion | A Broadcast | B Cricbuzz Clean | C Analytics | D Editorial |
|---|---|---|---|---|
| Stats density | Medium | **High** | High | Low |
| Mobile friendliness | Medium | **High** | Medium | Medium |
| Portfolio wow factor | High | Medium | **High** | High |
| Build effort | Medium | **Low–Medium** | High | High |
| Power BI consistency | **High** | Medium | Low | Medium |
| Familiarity for cricket fans | High | **High** | Low–Medium | Medium |

## Recommendation

**Option B as the base, with Option A's header and hero accents.**

This gives the app the familiarity and density cricket fans expect, while the navy/gold hero keeps it from looking like a generic clone. It is also the fastest path to a polished MVP, and it leaves room to add Option C-style advanced charts later.

If the priority is maximum portfolio impact and you are comfortable with more design work, choose **C**. If the priority is a premium broadcast feel that matches the existing PBIX, choose **A**. If you want a narrative, blog-like product, choose **D**.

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
