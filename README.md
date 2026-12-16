# CricScope — T20 Player Intelligence

A ball-by-ball analytics app for men's T20 internationals and five franchise leagues: the IPL, BBL, CPL, SA20 and ILT20.

The app answers questions like:

- How good is a player across all T20s, not just one tournament?
- How does a batter perform in the powerplay, middle overs, and death overs?
- Which bowlers are elite at each phase?
- How does a player compare with another player of the same role?
- What does a venue or team profile look like across seasons?

## Status

**Phases 0–7 built; Phase 6 publish-to-web still pending.** Cricsheet data is downloaded, parsed and validated: **6,293 matches, 1,440,885 deliveries, 19/19 parser checks and 48/48 aggregate checks passed**, including the 2024 and 2026 T20 World Cup finals and the 2025 IPL final. A DuckDB database, career/phase/leaderboard views and 29 Power BI Parquet marts (including the team-level `fact_team_match` mart) are built. The Option C Streamlit app ships eight pages - Home, Player Profile, Leaderboards, Compare Players, Match Scorecard, Teams, Tournament Report and About / Data - all reading `data/processed/t20.duckdb` directly, with a clearly labelled demo fallback if the database is absent. Coverage spans six competitions (men's T20Is, IPL, BBL, CPL, SA20 and ILT20); the Tournament Report includes nine presets and can embed a published Power BI report through `PBI_EMBED_URL`. The Power BI companion (4-page `CricScope.pbip` report and 10-table semantic model with 36 DAX measures) is versioned in `powerbi/`; publishing it to the web is the remaining Phase 6 step.

## Data source

- **Cricsheet** ball-by-ball JSON: <https://cricsheet.org/>
- Scope: all men's T20 internationals + IPL, BBL, CPL, SA20 and ILT20.
- The Pakistan Super League (PSL) is intentionally excluded: no PSL data is downloaded, parsed or shown.
- Cricsheet data is used under its open licence; attribution is required: **"Data provided by Cricsheet."**
- No scraping of Cricbuzz, ESPNcricinfo, or other sites. No copyrighted logos or player photos.

## Stack

| Layer | Choice |
|---|---|
| Pipeline | Python 3.13, requests, pandas, PyArrow, DuckDB |
| Storage | DuckDB + Parquet |
| App | Streamlit + Plotly |
| BI companion | Power BI model documented in `powerbi/`, native Tournament Report in the app |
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
├── powerbi/              # CricScope PBIP report, semantic model, marts, CSV exports (generated marts/CSV are gitignored)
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

If Cricsheet shows an anti-bot page, download the six competition ZIPs (`t20s_male_json.zip`, `ipl_json.zip`, `bbl_json.zip`, `cpl_json.zip`, `sat_json.zip`, `ilt_json.zip`) and `people.csv` manually into `data/raw/incoming/` and re-run `python -m pipeline.download`. See [`pipeline/README.md`](pipeline/README.md) for the exact URLs.

Parse and validate the ball-by-ball data:

```powershell
python -m pipeline.parse
python -m pipeline.validate
python -m pipeline.aggregate
python -m pipeline.validate_aggregate
```

See [`docs/data_sources.md`](docs/data_sources.md), [`docs/data_dictionary.md`](docs/data_dictionary.md), and [`docs/validation_report.md`](docs/validation_report.md).

Run the app:

```powershell
streamlit run app/Home.py
```

The app opens at <http://localhost:8501>. It reads the live DuckDB analytics layer built by the pipeline; if `data/processed/t20.duckdb` is missing it falls back to a labelled demo dataset.

## Deployment

The app is deployed on Streamlit Community Cloud from `main` with entry point `app/Home.py`. Because the DuckDB database is gitignored, the app downloads a gzipped snapshot from this repository's GitHub Release (`data-snapshot-2026-12-16`) on first start, verifies its SHA-256 and caches the connection for the process. Configure the snapshot URL (and read-only token for this private repo) in app secrets; see [`docs/deployment.md`](docs/deployment.md) for the exact settings, secrets and snapshot refresh steps.

To verify deployment behaviour locally, remove or rename `data/processed/t20.duckdb`, set `CRICSCOPE_DB_URL`/`CRICSCOPE_DB_TOKEN`/`CRICSCOPE_DB_SHA256`, and run the app; without a URL the app falls back to the labelled demo fixtures.

## Roadmap

| Phase | Deliverable |
|---|---|
| 0 | Project scaffold, git, plan, design options |
| 1 | Cricsheet download pipeline ✅ |
| 2 | Ball-by-ball parser + scoring tests ✅ |
| 3 | Aggregations, dimensions, DuckDB + Power BI marts ✅ |
| 4 | Streamlit MVP: home, player profile, leaderboards ✅ |
| 5 | Compare players, scorecards, teams, polish ✅ |
| 6 | Power BI companion report + embedding — 4-page PBIP report and semantic model built ✅; publish-to-web embed pending |
| 7 | BBL, CPL, SA20 and ILT20 (PSL excluded by request) ✅ |
| 8 | Advanced analytics (optional) |
| 9 | Deployment and portfolio packaging — Streamlit Community Cloud deployment with snapshot bootstrap built; publish step pending |

The full phase plan is in [`docs/plan.md`](docs/plan.md).

## Design direction

**Option C — Modern Sports Analytics** (selected 2026-12-04): dark canvas, glass surfaces, cyan/lime accents, Space Grotesk headings, phase radar and percentile visuals. The five options and interactive previews are in [`docs/design-options.md`](docs/design-options.md) and [`docs/mockups/`](docs/mockups/). The choice applies to both Streamlit and the Power BI companion.

## Legacy files

The original 2024 PBIX, CSV, and images are preserved in [`legacy/2024/`](legacy/2024/). They are reference material, not the production dataset. See [`legacy/README.md`](legacy/README.md).

## Licence

Code licence: to be added. Data: Cricsheet open data, with attribution. Player metadata enrichment will use Wikidata/Wikipedia and must preserve attribution.
