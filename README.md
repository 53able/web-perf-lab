# web-perf-lab

Verification harness for a tech-blog plan on Web performance (2026-12). Three experiments:

| ID | Question | Harness | Result |
|---|---|---|---|
| V1 | Lighthouse 12.8.2 → 13.7.0: which audit IDs disappear, how do CI gates react, does the score change? | `harness/v1/` | `results/v1.md`, `results/v1-ci.txt` |
| V2(a) | How do LCP / INP / CLS change for an SPA when soft navigations are measured (`reportSoftNavs`)? | `harness/v2/` | `results/v2.md` |
| V2(b) | CrUX field data: classic p75 vs soft-nav-inclusive `*_sn` p75, by share of soft navigations | `harness/v2b/*.sql` | `results/v2b/*.csv` |
| V3 | What does the Long Animation Frames API attribute for same-origin / cross-origin / iframe / split / worker cases? | `harness/v3/` | `results/v3.md` |

## Test pages

- `site/` — deployed to Vercel (`https://site-woad-nine-78.vercel.app`): V1 pages, V2 SPA (patterns P1–P4), V3 LoAF page.
- `xorigin/` — a second origin (`https://xorigin.vercel.app`) serving a cross-origin script and iframe for V3.

## Run

```sh
npm install          # Node 22.19+ (Lighthouse 13 requirement); uses the system Google Chrome
npm run v1           # Lighthouse 12 vs 13, 10 runs x 3 pages, alternating order
./harness/v1/ci/run-ci.sh
npm run v2           # Playwright + system Chrome, 20 runs x 4 patterns x 2 modes
npm run v3
bq query --use_legacy_sql=false < harness/v2b/crux.sql
```

Measurements were taken on a single Mac (Apple Silicon) over a home network; absolute numbers are machine- and network-dependent. Compare within a table, not across machines.

web-vitals 6.2.3 is vendored under `site/vendor/` (Apache-2.0, see `web-vitals.LICENSE.txt`).
