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
- MVP downloads: all men's T20 internationals plus IPL, BBL, CPL, SA20 and ILT20 (PSL excluded).
- Attribution: **"Data provided by Cricsheet."**

## Regenerating

The pipeline is built; regenerate everything in this order:

```powershell
python -m pipeline.download
python -m pipeline.parse
python -m pipeline.validate
python -m pipeline.aggregate
python -m pipeline.validate_aggregate
```

The final database is `data/processed/t20.duckdb`; `pipeline.aggregate` also exports pre-aggregated Parquet marts (no ball-by-ball delivery fact by default) to `powerbi/marts/`. The web app ships Parquet snapshots generated from this database by `web/scripts/export_web_data.py` into `web/public/data/`.

## Rules

- Do not commit raw JSON, ZIPs, Parquet, or DuckDB files.
- Do not edit files in `raw/` by hand. Fixes belong in the parser or in a documented correction layer.
- Keep player and team names normalized in the pipeline, not in the app.
