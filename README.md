# Australia's Future Growth Sectors

A public dashboard over a screening exercise that scored Australian research and industrial
capability against five measures. Search, filter, and compare up to three sectors side by side.

Next.js 15 (App Router), statically exported. No server, no database, no secrets.

```bash
npm ci
npm run dev          # http://localhost:3000
npm run verify       # format + lint + typecheck + test + build, same as CI
```

---

## The unit of analysis

A card is one row of the workbook's `Opportunities-SizeOfPrize` sheet — the market-facing
layer, and the only one carrying size of prize. There are 90, at three levels:

| Level         | Rows | What it is                                                                |
| ------------- | ---- | ------------------------------------------------------------------------- |
| `opportunity` | 19   | Groups 2+ domains. Pillar scores are the max across them, per the source. |
| `domain`      | 62   | One of the 87 domains, scored on its own.                                 |
| `wider`       | 9    | Named as a growth area, left outside the taxonomy, never pillar-scored.   |

81 rows carry pillar scores and a size band; the 9 wider-set rows carry neither and are
unranked.

The other sheets come in as structure rather than as the unit. `Domains` supplies
`major_sector` and, through `mapped_opportunity`, the membership of the 19 grouped rows. The
146 `Subdomains` rows are rolled up through `parent_domain_id` so every card knows its
constituent research clusters, and so the dashboard can filter by sector, domain or cluster.
Their names, published 1–146 rank and three-flag screen come across; **their pillar scores do
not** — the site no longer shows them.

`parent_domain_id` is a real foreign key, but the ids are not row positions and the workbook
ships no lookup table. `scripts/domain_map.py` recovers it: 87 of the 146 subdomain rows are
named after a domain and carry ids 0–86 exactly once each, so those rows identify their own
group. It asserts that bijection rather than assuming it.

### The emergence score is this site's, not the report's

`SECTOR EMERGENCE SCORE` is the mean of the four supply-side pillars, skipping nulls, and it
drives the ranking. The source's own `attractiveness` composite exists only at subdomain level
and is not a function of the pillars — over the 120 rows carrying both, the best least-squares
fit still misses by 0.20 with weights summing to 0.39 — so it cannot be recovered or carried
to this layer. Global demand is deliberately outside the mean and gets its own panel: supply
capability and market pull answer different questions.

Ties round half up (`0.6725 → 0.673`), not Python's half-to-even, so the published figure
matches what a reader gets on a calculator.

## Why a static export

`next.config.ts` sets `output: "export"`, so `npm run build` prerenders everything to `out/`
and DigitalOcean serves it as a `static_sites` component. That means:

- **92 prerendered pages** — the index plus one crawlable URL per sector, each with its own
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
  └─ scripts/build_data.py       → src/data/opportunities.json
       ↑ scripts/domain_map.py     recovers the subdomain → domain key
       ↑ scripts/content_seed.py   definitions and cross-cutting themes
  └─ scripts/build_analysis.py   → src/data/analysis.json
       ↑ optionally overridden by content/ai_analysis.json
```

`scripts/map_subdomains.py` is a side tool, not part of the build: it writes a copy of the
workbook with `parent_domain` and `major_sector` filled in, for reading in Excel.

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
- **AI**: `generate_ai_analysis.py` calls the API once per sector on your machine, writes
  `content/ai_analysis.json` with `reviewed: false` on every block, and `build_analysis.py`
  folds it in. Flip `reviewed` to `true` as blocks are checked; the card shows a different
  provenance line for unreviewed text.

Either way the text is pre-generated, so the card headings are plain — `CAPABILITY ASSESSMENT`
and `DEMAND DRIVERS`, not "AI analysis". Only the provenance line under each blurb says where
the words came from.

```bash
export ANTHROPIC_API_KEY=sk-ant-...
python scripts/generate_ai_analysis.py --limit 5   # dry run, read the output
python scripts/generate_ai_analysis.py             # all 90
npm run data:build
```

## CI

`.github/workflows/ci.yml` runs on every push and pull request: format, lint, typecheck,
tests, build, and the data-sync check, in parallel. A final aggregate `CI` job depends on all
of them — point branch protection at that one, so adding a job later cannot silently become
optional.

Tests are `vitest` over the pure logic in `src/lib/filter.ts` and `src/lib/readings.ts`, plus
integrity assertions over the generated JSON. That is deliberately where the logic lives: the
interesting behaviour (AND-not-OR search, the emergence mean skipping a missing pillar, the
hierarchy partitioning 87 domains and 146 clusters exactly once, cascading selects clearing a
stale choice, metric ranges excluding unscored rows, rejecting a tampered `sort` or `m` param)
is testable without rendering anything.

The build needs no network egress: there are no web fonts. The design is a system sans stack
throughout, so nothing is fetched from `fonts.googleapis.com` at build time or at runtime.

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
