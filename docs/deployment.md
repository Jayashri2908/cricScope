# Deployment

The primary deployment is the Next.js app in `web/` on Vercel at <https://cricscope.vercel.app>. The original
Streamlit app on Streamlit Community Cloud is kept as a legacy reference and
still works with the snapshot bootstrap described below.

## Vercel (Next.js, primary)

`web/` is a statically exported Next.js App Router app (`output: "export"`).
It runs the analytics workload in the browser through DuckDB-WASM over
Parquet snapshots, so there is no server, no database token and the repository
can stay private.

| Setting | Value |
|---|---|
| Root directory | `web` |
| Framework preset | Next.js |
| Build command | `npm run build` |
| Output directory | `out` |
| Install command | `npm install` |

Generated assets (`web/public/data/*.parquet`, `web/public/data/meta.json`,
`web/public/duckdb/*`) are gitignored and must be produced locally before
deploying. Static Git-based Vercel builds do not have the DuckDB database and
will ship an empty dataset unless those files are present.

```powershell
# From the repository root, with the Python venv and the database available.
.\.venv\Scripts\python.exe web\scripts\export_web_data.py
.\.venv\Scripts\python.exe web\scripts\verify_parity.py

cd web
npm install
npm run typecheck
vercel --prod --yes
```

- The Vercel CLI uploads the generated files in `web/public/` along with the
  static build; they are not committed to Git.
- Optional environment variable: `NEXT_PUBLIC_PBI_EMBED_URL` — published Power
  BI report embed URL for the Tournament Report Power BI tab. When unset, the
  tab shows the documented native fallback.
- After a data rebuild, rerun `export_web_data.py` and redeploy.
- No database secrets are needed on Vercel.

See [`web/README.md`](../web/README.md) for the data flow, routes and local
development commands.

## Streamlit Community Cloud (legacy)

The app reads `data/processed/t20.duckdb`, which is gitignored. On Streamlit
Community Cloud the app downloads the built DuckDB snapshot on first start from
a GitHub Release asset, verifies its SHA-256 and then runs against it exactly
like a local build.

## App settings

Create the app at <https://share.streamlit.io> with:

| Setting | Value |
|---|---|
| Repository | `Jayashri2908/cricScope` |
| Branch | `main` |
| Main file path | `app/Home.py` |
| Python version | `3.13` |

Streamlit Cloud installs `requirements.txt` automatically.

## Secrets

In **App settings → Secrets**, add:

```toml
# Private repo release asset: GitHub API URL for the asset + a read-only token.
CRICSCOPE_DB_URL = "https://api.github.com/repos/Jayashri2908/cricScope/releases/assets/890702071"
CRICSCOPE_DB_TOKEN = "github_pat_..."   # fine-grained PAT, only this repo, Contents: Read-only
CRICSCOPE_DB_SHA256 = "e807671ceca76fa4ac59dd1c8394dd219de2b78ac447ce133858e110a3265c04"

# Optional: published Power BI report embed for the Tournament Report page.
PBI_EMBED_URL = ""
```

- If the repository is made **public**, the token can be removed and
  `CRICSCOPE_DB_URL` can be the release asset browser URL instead:
  `https://github.com/Jayashri2908/cricScope/releases/download/data-snapshot-2026-12-16/t20.duckdb.gz`
- The app accepts gzip-compressed or plain `.duckdb` snapshots and detects the
  format from the file header. Without `CRICSCOPE_DB_URL`, a missing database
  falls back to the labelled demo fixtures.
- Do not commit `.streamlit/secrets.toml`.

## Snapshot release

- Release: <https://github.com/Jayashri2908/cricScope/releases/tag/data-snapshot-2026-12-16>
- Asset: `t20.duckdb.gz` — 28.6 MB gzipped, 85.2 MB decompressed (6,293 matches,
  1,440,885 deliveries).
- Decompressed SHA-256: `e807671ceca76fa4ac59dd1c8394dd219de2b78ac447ce133858e110a3265c04`.
- Cold start downloads and decompresses the snapshot in roughly 15 seconds; it
  is cached per app process, and warm reruns read DuckDB directly.

To publish a fresh snapshot after a data rebuild:

```powershell
python -m pipeline.aggregate --powerbi-csv
# Compress data/processed/t20.duckdb to t20.duckdb.gz (keep the original).
python -c "import gzip, shutil; src = open('data/processed/t20.duckdb', 'rb'); dst = gzip.open('t20.duckdb.gz', 'wb', compresslevel=9); shutil.copyfileobj(src, dst); dst.close(); src.close()"
(Get-FileHash data/processed/t20.duckdb -Algorithm SHA256).Hash
```

Then replace the asset on the release, update `CRICSCOPE_DB_URL` if the asset
ID changes and `CRICSCOPE_DB_SHA256` in app secrets, and restart the app.

## Environment variables

| Variable | Purpose |
|---|---|
| `CRICSCOPE_DB_URL` | Snapshot URL downloaded when `data/processed/t20.duckdb` is absent (secrets or env) |
| `CRICSCOPE_DB_TOKEN` | Optional bearer token for private-repo release asset downloads |
| `CRICSCOPE_DB_SHA256` | Optional expected SHA-256 of the decompressed database |
| `PBI_EMBED_URL` | Optional published Power BI report embed URL |

Local runs with `data/processed/t20.duckdb` present never download or read these.

**Data attribution:** Data provided by Cricsheet (<https://cricsheet.org>).
