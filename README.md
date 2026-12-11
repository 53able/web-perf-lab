# web-perf-lab

Verification harness for a tech-blog plan on Web performance (2026-12). Experiments:

| ID | Question | Harness | Result |
|---|---|---|---|
| V1 | Lighthouse 12.8.2 → 13.7.0: which audit IDs disappear, how do CI gates react, does the score change? | `harness/v1/` | `results/v1.md`, `results/v1-ci.txt` |
| V2(a) | How do LCP / INP / CLS change for an SPA when soft navigations are measured (`reportSoftNavs`)? | `harness/v2/` | `results/v2.md` |
| V2(b) | **Superseded by V2(c).** Same as V2(c), but the soft-nav share was not normalized within the device (kept for the record) | `harness/v2b/*.sql` | `results/v2b.md`, `results/v2b/*.csv` |
| V2(c) | CrUX field data: classic p75 vs soft-nav-inclusive `*_sn` p75, by share of soft navigations (share normalized within the device) | `harness/v2c/crux.sql` | `results/v2c/*.csv` |
| V2(d) | Follow-ups on V2(c): distribution denominators, `_sn` availability by month, pass→fail breakdown, NULL share, 75–100% bucket | `harness/v2d/*.sql` | `results/v2d/*.csv` |
| CrUX API | Classic vs experimental soft-nav metrics for one origin via the CrUX API and CrUX History API | `harness/v3/crux-api.sh`, `harness/v3/crux-history.sh` | `results/v3/api-*.json`, `results/v3/history-*.json` |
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
bq query --use_legacy_sql=false --parameter=yyyymm:INT64:202611 --parameter=device:STRING:phone < harness/v2c/crux.sql
CRUX_API_KEY=... sh harness/v3/crux-api.sh https://web.dev PHONE
```

`harness/v3/crux-*.sh` belong to the CrUX API check, not to V3 (LoAF); they share the directory only.

Note: in `chrome-ux-report.materialized.device_summary`, `navigation_types_*` are fractions of the origin's page views across all devices. Divide by the sum of the device's `navigation_types_sn_*` columns to get the per-device share (V2(c) does this; V2(b) did not).

Measurements were taken on a single Mac (Apple Silicon) over a home network; absolute numbers are machine- and network-dependent. Compare within a table, not across machines.

web-vitals 6.2.3 is vendored under `site/vendor/` (Apache-2.0, see `web-vitals.LICENSE.txt`).
