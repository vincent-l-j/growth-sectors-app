# Australia's Future Growth Sectors

A public dashboard over a screening exercise that scored 146 Australian research clusters
against five pillars. Search, sort, filter, and compare up to three clusters side by side.

Next.js 15 (App Router), statically exported. No server, no database, no secrets.

```bash
npm ci
npm run dev          # http://localhost:3000
npm run verify       # format + lint + typecheck + test + build, same as CI
```

---

## Why a static export

`next.config.ts` sets `output: "export"`, so `npm run build` prerenders everything to `out/`
and DigitalOcean serves it as a `static_sites` component. That means:

- **150 prerendered pages** — the index plus one crawlable URL per cluster, each with its own
  `<title>` and meta description. This is the reason to use Next here rather than a plain
  Vite SPA: a public reference site that a policy analyst will link to needs real URLs.
- **No runtime cost per visit.** A static site component on App Platform is materially
  cheaper than a service, and there is no instance to size, scale or patch.
- **No secrets anywhere.** The sample specs this was modelled on carry encrypted `EV[...]`
  blobs for Azure credentials and a database URL. This app has none of that, and `.do/*.yaml`
  is safe to keep in the repo as a result.

The constraint that follows: nothing in `src/` may use server-only features. No route
handlers, no middleware, no ISR, no `next/image` with the default loader. If a future
requirement needs any of those, this becomes a `services` component and the spec changes.

## Data pipeline

The dashboard reads two committed JSON files. They are generated from the source workbook by
Python, and the generated output is committed so the Next build needs no Python at all.

```
data/Australia_Future_Growth_Sectors_Data.xlsx    the source
  └─ scripts/build_data.py       → src/data/clusters.json
  └─ scripts/build_analysis.py   → src/data/analysis.json
       ↑ optionally overridden by content/ai_analysis.json
```

```bash
pip install -r scripts/requirements.txt
npm run data:build     # regenerate both JSON files
npm run data:check     # fail if the committed copy has drifted from the workbook
```

`data:check` runs as its own CI job. Without it, someone edits `content_seed.py`, forgets to
rebuild, and the site quietly serves stale content forever.

`src/lib/types.ts` describes the JSON shape by hand. `npm run typecheck` will **not** catch a
drift between those types and what the Python emits — the JSON is imported with a cast in
`src/lib/data.ts`. If you change a builder, change the types.

## The narrative text is generated at build time, never at runtime

The prototype this replaced called the Anthropic API from the browser and returned
`invalid x-api-key` on every card. There is no key that works there: anything the browser can
read, a visitor can read. Proxying it swaps a leaked key for an uncapped bill on every page
view, and it would still mean two people see different text on a site whose job is to be a
stable reference.

So the site ships two kinds of blurb and labels which is which on the card:

- **Derived** (default): written by rule in `build_analysis.py` from the scores on the page.
  Deterministic, free, and structurally unable to invent a fact.
- **AI**: `generate_ai_analysis.py` calls the API once per cluster on your machine, writes
  `content/ai_analysis.json` with `reviewed: false` on every block, and `build_analysis.py`
  folds it in. Flip `reviewed` to `true` as blocks are checked; the card shows a different
  provenance line for unreviewed text.

```bash
export ANTHROPIC_API_KEY=sk-ant-...
python scripts/generate_ai_analysis.py --limit 5   # dry run, read the output
python scripts/generate_ai_analysis.py             # all 146
npm run data:build
```

## CI

`.github/workflows/ci.yml` runs on every push and pull request: format, lint, typecheck,
tests, build, and the data-sync check, in parallel. A final aggregate `CI` job depends on all
of them — point branch protection at that one, so adding a job later cannot silently become
optional.

Tests are `vitest` over the pure filter/sort/URL logic in `src/lib/filter.ts`. That is
deliberately where the logic lives: the interesting behaviour (AND-not-OR search, unscored
clusters sinking rather than sorting as zero, the three-pane cap, rejecting a tampered `sort`
param) is testable without rendering anything.

The build job needs egress to `fonts.googleapis.com`, because `next/font/google` downloads
the typefaces at build time and self-hosts them in the output. Visitors never hit Google. If
you want a hermetic build, download the three woff2 files into `src/app/fonts/` and swap
`next/font/google` for `next/font/local` in `src/app/layout.tsx`.

## Deploys

| Branch    | Workflow                | Environment | Spec               | App name                   |
| --------- | ----------------------- | ----------- | ------------------ | -------------------------- |
| `develop` | `deploy-staging.yml`    | `uat`       | `.do/staging.yaml` | `future-growth-staging`    |
| `main`    | `deploy-production.yml` | `prod`      | `.do/app.yaml`     | `future-growth-production` |

Both deploy workflows run `npm run verify` before touching DigitalOcean. The sample workflows
they were modelled on trigger straight off a push with no `needs:`, which means a failing
build still ships to production — worth fixing in the project those came from too.

### Before the first deploy

1. Create both apps in DigitalOcean, or let the action create them on first run.
2. Set repository secrets `PROD_DO_ACCESS_TOKEN` and `UAT_DO_ACCESS_TOKEN`, scoped to their
   GitHub Environments (`prod`, `uat`) so a staging token cannot deploy production.
3. Edit `repo:` in both `.do/*.yaml` to your actual GitHub org and repo.
4. Edit or remove the `domains:` block in `.do/app.yaml`. It currently points at a
   placeholder hostname.
5. Add branch protection on `main` and `develop` requiring the `CI` check.

## Departures from the sample files you supplied

- **Action SHAs are pinned throughout, including the DigitalOcean one.** Your sample pins
  `actions/checkout` and friends to a SHA but leaves `digitalocean/app_action/deploy@v2` on a
  mutable tag — the one action you hand a deploy token to. That is pinned here to
  `cc55bc9…` (v2.0.11).
- **Your existing pins were checked and are correct.** `9c091bb…`, `820762…` and `5fda3b…`
  really are `v7.0.0` of checkout, setup-node and setup-python. This project reuses those
  exact SHAs so the pins stay consistent across your repos. `actions/upload-artifact` is
  pinned to `043fb46…` (v7.0.1). All five were resolved with
  `git ls-remote --tags`; re-run it yourself rather than trusting this list.
- **`app_spec_location` is passed for production too.** Your `deploy-production.yml` omits it,
  so production deploys against whatever spec is stored in the DigitalOcean console. Staging
  passes a spec and production does not, which is the asymmetry most likely to produce a
  surprise.
- **Node 22, not 24.** 22 is the current LTS and is what the build here was verified against.
  Bump it in `env.NODE_VERSION` and `engines` together if you want 24.
- **No Docker, no Postgres, no migrations job.** There is nothing to migrate.
