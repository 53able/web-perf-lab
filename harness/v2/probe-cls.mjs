// V2 supplement: raw layout-shift entries (value, hadRecentInput, ms after click) for P3 and P4,
// same throttling as run.mjs. 10 runs x 5 views each.
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';
const BASE = process.env.BASE || 'https://site-woad-nine-78.vercel.app';
const N = Number(process.env.N || 10);
const browser = await chromium.launch({channel: 'chrome', headless: true});
const all = [];
for (const pattern of ['P3', 'P4']) for (let i = 1; i <= N; i++) {
  const ctx = await browser.newContext({viewport: {width: 412, height: 823}}); const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', {cacheDisabled: true});
  await cdp.send('Network.emulateNetworkConditions', {offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8});
  await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
  await page.addInitScript(() => { window.__ls = []; window.__clicks = [];
    addEventListener('pointerdown', () => window.__clicks.push(performance.now()), true);
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__ls.push({value: e.value, hadRecentInput: e.hadRecentInput, startTime: e.startTime})))
      .observe({type: 'layout-shift', buffered: true}); });
  await page.goto(`${BASE}/v2/?p=${pattern}&sn=0`, {waitUntil: 'load'}); await page.waitForTimeout(1500);
  for (let v = 1; v <= 5; v++) { await page.click(`nav a[href="/v2/view/${v}"]`); await page.waitForSelector(`main[data-ready="${v}"]`, {timeout: 30000}); await page.waitForTimeout(800); }
  const d = await page.evaluate(() => ({ls: window.__ls, clicks: window.__clicks}));
  for (const s of d.ls) { const c = d.clicks.filter((t) => t <= s.startTime).pop();
    all.push({pattern, run: i, value: +s.value.toFixed(4), hadRecentInput: s.hadRecentInput, msAfterClick: c == null ? null : Math.round(s.startTime - c)}); }
  await ctx.close();
}
await browser.close();
writeFileSync('results/v2-cls-probe.json', JSON.stringify(all, null, 1));
const sum = {};
for (const r of all) { const k = `${r.pattern}|${r.hadRecentInput ? 'excluded(hadRecentInput)' : 'counted'}`; (sum[k] ||= []).push(r.msAfterClick); }
let md = `# V2 補足：P3 / P4 の layout-shift 生データ\n\n条件は run.mjs と同じ（CPU 4x、RTT 150ms / 1.6Mbps、キャッシュ無効）。各パターン ${N} 回 × 5 画面。値 0.001 未満も含む全エントリ。\n\n| パターン | 扱い | 件数 | クリックからの時間 中央値 (ms) | 最小〜最大 (ms) |\n|---|---|---|---|---|\n`;
for (const [k, xs] of Object.entries(sum)) { const s = xs.filter((x) => x != null).sort((a, b) => a - b); const [p, t] = k.split('|');
  md += `| ${p} | ${t} | ${xs.length} | ${s[Math.floor(s.length / 2)]} | ${s[0]}〜${s[s.length - 1]} |\n`; }
writeFileSync('results/v2-cls-probe.md', md); console.log(md);
