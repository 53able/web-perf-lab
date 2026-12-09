// V3: LoAF attribution per case. Fresh page per run; click one target; collect LoAF, Event Timing and web-vitals INP attribution.
import {chromium} from 'playwright';
import {writeFileSync, mkdirSync} from 'node:fs';
const BASE = process.env.BASE || 'https://site-woad-nine-78.vercel.app';
const N = Number(process.env.N || 5);
const CASES = ['c1', 'c2', 'c2b', 'c3', 'c4', 'c5'];
mkdirSync('results/v3', {recursive: true});
const browser = await chromium.launch({channel: 'chrome', headless: true});
const out = {browser: browser.version(), runs: []};
for (let i = 1; i <= N; i++) for (const c of CASES) {
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  await page.goto(`${BASE}/v3/loaf.html`, {waitUntil: 'load'});
  await page.waitForTimeout(1500);
  const t0 = await page.evaluate(() => performance.now());
  let executed = null;
  if (c === 'c3') {
    const btn = page.frameLocator('#c3').locator('#inframe');
    await btn.click();
    await page.waitForTimeout(1500);
    executed = (await btn.textContent()) === 'done'; // control: the handler inside the iframe actually ran
  } else { await page.click(`#${c}`); await page.waitForTimeout(1500); }
  const d = await page.evaluate((t0) => ({
    loaf: window.__loaf.filter((f) => f.startTime + f.duration >= t0),
    events: window.__events.filter((e) => e.startTime >= t0), inp: window.__inp}), t0);
  out.runs.push({case: c, i, t0, executed, ...d});
  await ctx.close();
}
await browser.close();
writeFileSync('results/v3/raw.json', JSON.stringify(out, null, 1));

// summarize
const rows = {};
for (const r of out.runs) {
  const s = (rows[r.case] ||= {exec: 0, n: 0, inp: [], loafHit: 0, attributed: 0, srcs: new Set(), fns: new Set(), invokers: new Set()});
  s.n++; if (r.executed) s.exec++;
  const ev = r.events.filter((e) => e.name === 'pointerup' || e.name === 'click' || e.name === 'pointerdown');
  const maxDur = ev.length ? Math.max(...ev.map((e) => e.duration)) : null;
  s.inp.push(maxDur);
  // timestamp matching: LoAF overlapping the interaction's processing window
  const evStart = ev.length ? Math.min(...ev.map((e) => e.startTime)) : r.t0;
  const evEnd = ev.length ? Math.max(...ev.map((e) => e.startTime + e.duration)) : r.t0 + 1000;
  const hits = r.loaf.filter((f) => f.startTime < evEnd && f.startTime + f.duration > evStart);
  if (hits.length) s.loafHit++;
  const scripts = hits.flatMap((f) => f.scripts);
  if (scripts.some((x) => x.sourceURL || x.sourceFunctionName)) s.attributed++;
  scripts.forEach((x) => { s.srcs.add(x.sourceURL || '(empty)'); s.fns.add(x.sourceFunctionName || '(empty)'); s.invokers.add(x.invoker || '(empty)'); });
}
let md = `# V3 結果：LoAF の帰属情報\n\nChrome ${out.browser}、各ケース ${N} 回、スロットリングなし。c2 は \`slow.js?a\`、c2b は \`slow.js?b\`（同じ内容、URL 形を揃えた）。\n\nc3 の対照: iframe 内ハンドラが実行された回数 = ${rows.c3 ? rows.c3.exec : '-'} / ${rows.c3 ? rows.c3.n : '-'}\n\n| ケース | 回数 | 操作の最大 duration 中央値 (ms) | LoAF が重なった回数 | 帰属情報あり | sourceURL | sourceFunctionName | invoker |\n|---|---|---|---|---|---|---|---|\n`;
const med = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : '-'; };
for (const [c, s] of Object.entries(rows)) md += `| ${c} | ${s.n} | ${med(s.inp)} | ${s.loafHit} | ${s.attributed} | ${[...s.srcs].join('<br>')} | ${[...s.fns].join('<br>')} | ${[...s.invokers].join('<br>')} |\n`;
writeFileSync('results/v3.md', md);
console.log(md);
