# Data Directory

This folder holds the pipeline's data. **Nothing here is committed except the `.gitkeep` placeholders.**

| Folder | Contents | Committed? |
|---|---|---|
| `raw/` | Cricsheet ZIPs and extracted JSON | No |
| `raw/incoming/` | Manual download drop folder | Only `.gitkeep` |
| `raw/extracted/` | Extracted Cricsheet JSON | No |
| `interim/` | Parsed intermediate Parquet/JSON | No |
| `processed/` | DuckDB database and analytics marts | No |
| `enrichment/` | Player metadata (Wikidata/Wikipedia) | No |

## Source

- **Cricsheet**: <https://cricsheet.org/>
- MVP downloads: all men's T20 internationals + IPL.
- Attribution: **"Data provided by Cricsheet."**

## Regenerating

The pipeline will be added in Phase 1–3:

```powershell
python -m pipeline.download
python -m pipeline.parse
python -m pipeline.aggregate
python -m pipeline.validate
```

The final database will be `data/processed/t20.duckdb`. Deployment will use a pre-aggregated copy so raw ball-by-ball data is not shipped to Streamlit Community Cloud.

## Rules

- Do not commit raw JSON, ZIPs, Parquet, or DuckDB files.
- Do not edit files in `raw/` by hand. Fixes belong in the parser or in a documented correction layer.
- Keep player and team names normalized in the pipeline, not in the app.
