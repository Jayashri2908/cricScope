# Deployment

The app is deployed on Vercel at <https://cricscope.vercel.app>.

## Vercel (Next.js)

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
deploying. Git-based Vercel builds do not have the DuckDB database and will
ship an empty dataset unless those files are present, so the project's Vercel
Ignore Command is set to `exit 0`: Git pushes do not create deployments and
production is updated only with the CLI command below from `web/`.

```powershell
# From the repository root, with the Python venv and the database available.
.\.venv\Scripts\python.exe web\scripts\export_web_data.py

cd web
npm install
npm run typecheck
vercel --prod --yes
```

- The Vercel CLI uploads the generated files in `web/public/` along with the
  static build; they are not committed to Git.
- Optional environment variable: `NEXT_PUBLIC_PBI_EMBED_URL` - published Power
  BI report embed URL for the Tournament Report Power BI tab. When unset, the
  tab shows the documented native fallback.
- After a data rebuild, rerun `export_web_data.py` and redeploy.
- No database secrets are needed on Vercel.

See [`web/README.md`](../web/README.md) for the data flow, routes and local
development commands.

**Data attribution:** Data provided by Cricsheet (<https://cricsheet.org>).
