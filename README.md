# T20 Player Intelligence

A ball-by-ball analytics app for men's T20 internationals and the IPL.

The app answers questions like:

- How good is a player across all T20s, not just one tournament?
- How does a batter perform in the powerplay, middle overs, and death overs?
- Which bowlers are elite at each phase?
- How does a player compare with another player of the same role?
- What does a venue or team profile look like across seasons?

## Status

**Phase 4 UI shell complete on demo data.** The Cricsheet download pipeline and Option C Streamlit shell are built: Home, Player Profile, and Leaderboards. The parser and DuckDB layer are next; the current app runs on a small, clearly labelled demo dataset until Cricsheet files are downloaded.

## Data source

- **Cricsheet** ball-by-ball JSON: <https://cricsheet.org/>
- MVP scope: all men's T20 internationals + IPL.
- Cricsheet data is used under its open licence; attribution is required: **"Data provided by Cricsheet."**
- No scraping of Cricbuzz, ESPNcricinfo, or other sites. No copyrighted logos or player photos.

## Stack

| Layer | Choice |
|---|---|
| Pipeline | Python 3.13, requests, pandas/Polars |
| Storage | DuckDB + Parquet |
| App | Streamlit + Plotly |
| BI companion | Power BI (existing 2024 report, rebuilt in Phase 6) |
| Tests | pytest |
| Deployment | Streamlit Community Cloud (fallback: Render/Railway/Fly.io) |

## Repository layout

```
t20-player-intelligence/
├── app/                  # Streamlit app (Option C shell)
│   ├── Home.py
│   ├── views/            # page scripts used by st.navigation
│   ├── components/
│   └── utils/
├── pipeline/             # download, parse, aggregate, validate
├── data/
│   ├── raw/              # Cricsheet ZIPs and JSON (gitignored)
│   ├── interim/          # parsed intermediate files (gitignored)
│   ├── processed/        # DuckDB / Parquet marts (gitignored)
│   └── enrichment/       # player metadata (gitignored)
├── powerbi/              # Phase 6 report assets and screenshots
├── docs/                 # plan, design options, data dictionary
├── tests/                # unit and reconciliation tests
├── legacy/2024/          # original PBIX, CSV, and images
├── requirements.txt
└── README.md
```

## Quick start

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m pipeline.download
```

If Cricsheet shows an anti-bot page, download the three files manually into `data/raw/incoming/` and re-run `python -m pipeline.download`. See [`pipeline/README.md`](pipeline/README.md) for the exact URLs.

Run the app:

```powershell
streamlit run app/Home.py
```

The app opens at <http://localhost:8501>. It currently uses a demo dataset and says so in the interface; the DuckDB adapter lands in Phase 3–4.

## Roadmap

| Phase | Deliverable |
|---|---|
| 0 | Project scaffold, git, plan, design options |
| 1 | Cricsheet download pipeline |
| 2 | Ball-by-ball parser + scoring tests |
| 3 | Aggregations, dimensions, DuckDB |
| 4 | Streamlit MVP: home, player profile, leaderboards |
| 5 | Compare players, scorecards, teams, polish |
| 6 | Power BI companion report + embedding |
| 7 | BBL, PSL, CPL, SA20, ILT20 |
| 8 | Advanced analytics (optional) |
| 9 | Deployment and portfolio packaging |

The full phase plan is in [`docs/plan.md`](docs/plan.md).

## Design direction

**Option C — Modern Sports Analytics** (selected 2026-12-04): dark canvas, glass surfaces, cyan/lime accents, Space Grotesk headings, phase radar and percentile visuals. The five options and interactive previews are in [`docs/design-options.md`](docs/design-options.md) and [`docs/mockups/`](docs/mockups/). The choice applies to both Streamlit and the Power BI companion.

## Legacy files

The original 2024 PBIX, CSV, and images are preserved in [`legacy/2024/`](legacy/2024/). They are reference material, not the production dataset. See [`legacy/README.md`](legacy/README.md).

## Licence

Code licence: to be added. Data: Cricsheet open data, with attribution. Player metadata enrichment will use Wikidata/Wikipedia and must preserve attribution.
