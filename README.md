# T20 Player Intelligence

A ball-by-ball analytics app for men's T20 internationals and the IPL.

The app answers questions like:

- How good is a player across all T20s, not just one tournament?
- How does a batter perform in the powerplay, middle overs, and death overs?
- Which bowlers are elite at each phase?
- How does a player compare with another player of the same role?
- What does a venue or team profile look like across seasons?

## Status

**Phase 0 — project scaffold.** The data pipeline and UI are not built yet. The UI design direction is being selected before any interface work begins.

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
├── app/                  # Streamlit app (built after the design gate)
│   ├── pages/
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

If Cricsheet shows an anti-bot page, download the four files manually into `data/raw/incoming/` and re-run `python -m pipeline.download`. See [`pipeline/README.md`](pipeline/README.md) for the exact URLs.

The Streamlit app command will be added after the design gate.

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

## Design gate

The UI will not be built until a design direction is chosen. Four options are documented in [`docs/design-options.md`](docs/design-options.md). Once selected, the choice is recorded in the plan and applied consistently to Streamlit and Power BI.

## Legacy files

The original 2024 PBIX, CSV, and images are preserved in [`legacy/2024/`](legacy/2024/). They are reference material, not the production dataset. See [`legacy/README.md`](legacy/README.md).

## Licence

Code licence: to be added. Data: Cricsheet open data, with attribution. Player metadata enrichment will use Wikidata/Wikipedia and must preserve attribution.
