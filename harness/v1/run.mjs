// V1: run Lighthouse 12.8.2 and 13.7.0 alternately against three pages, N runs each.
import {spawnSync} from 'node:child_process';
import {mkdirSync, existsSync} from 'node:fs';

const BASE = process.env.BASE || 'https://site-woad-nine-78.vercel.app';
const N = Number(process.env.N || 10);
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PAGES = (process.env.PAGES || 'static,images,js-heavy').split(',');
const OUT = 'results/v1/raw';
mkdirSync(OUT, {recursive: true});

for (let i = 1; i <= N; i++) {
  for (const page of PAGES) {
    // alternate version order each iteration to cancel time drift
    const versions = i % 2 ? ['12', '13'] : ['13', '12'];
    for (const v of versions) {
      const out = `${OUT}/${page}-lh${v}-${String(i).padStart(2, '0')}.json`;
      if (existsSync(out)) continue;
      const r = spawnSync('node', [`node_modules/lh${v}/cli/index.js`, `${BASE}/v1/${page}.html`,
        '--only-categories=performance', '--output=json', `--output-path=${out}`, '--quiet',
        '--chrome-flags=--headless=new --no-first-run'], {env: {...process.env, CHROME_PATH: CHROME}, encoding: 'utf8'});
      console.log(`${page} lh${v} #${i} exit=${r.status}${r.status ? ' ' + r.stderr.slice(-300) : ''}`);
    }
  }
}
