// Screenshots for the article. Same throttling as harness/v2/run.mjs.
// Each shot overlays a panel listing the metrics web-vitals reported on that page (latest value per navigation).
import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
const BASE = process.env.BASE || 'https://site-woad-nine-78.vercel.app';
const OUT = process.env.OUT || 'results/capture';
mkdirSync(OUT, {recursive: true});
const browser = await chromium.launch({channel: 'chrome', headless: true});

async function open(url) {
  const ctx = await browser.newContext({viewport: {width: 412, height: 823}, deviceScaleFactor: 2});
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', {cacheDisabled: true});
  await cdp.send('Network.emulateNetworkConditions', {offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8});
  await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
  await page.addInitScript(() => { window.__ls = []; window.__down = [];
    addEventListener('pointerdown', () => window.__down.push(performance.now()), true);
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__ls.push({value: e.value, hadRecentInput: e.hadRecentInput, startTime: e.startTime})))
      .observe({type: 'layout-shift', buffered: true}); });
  await page.goto(url, {waitUntil: 'load'}); await page.waitForTimeout(1500);
  return {ctx, page};
}
async function nav(page, v, {filter = true, wait = true} = {}) {
  await page.click(`nav a[href="/v2/view/${v}"]`);
  if (!wait) return;
  await page.waitForSelector(`main[data-ready="${v}"]`, {timeout: 30000}); await page.waitForTimeout(800);
  if (filter) { await page.click('#filter'); await page.waitForTimeout(500); }
}
async function overlay(page, title, {showShifts = false} = {}) {
  await page.evaluate(({title, showShifts}) => {
    document.getElementById('__ov')?.remove();
    const last = {}; const order = [];
    for (const m of window.__wv) { const k = m.navigationId; if (!last[k]) { last[k] = {}; order.push(m); } last[k][m.name] = m; }
    const rows = order.map((m) => { const r = last[m.navigationId];
      const label = m.navigationType === 'soft-navigation' ? (m.navigationURL || '').replace(/^https?:\/\/[^/]+/, '').replace(/\?.*$/, '').replace('/v2/view/', 'View ') : '初回読み込み';
      const inp = r.INP ? `${Math.round(r.INP.value)}ms${r.INP.entries === 0 ? '（仮の値・entries 0）' : ''}` : '—';
      return `<tr><td>${label}</td><td>${r.LCP ? Math.round(r.LCP.value) + 'ms' : '—'}</td><td>${inp}</td><td>${r.CLS ? r.CLS.value.toFixed(3) : '—'}</td></tr>`; }).join('');
    let shifts = '';
    if (showShifts) shifts = '<div style="margin-top:4px">layout-shift: ' + window.__ls.map((s) => {
      const d = window.__down.filter((t) => t <= s.startTime).pop(); return `${s.value.toFixed(3)}（クリック+${d == null ? '?' : Math.round(s.startTime - d)}ms, ${s.hadRecentInput ? '除外' : '計上'}）`; }).join(' / ') + '</div>';
    const div = document.createElement('div'); div.id = '__ov';
    div.style.cssText = 'position:fixed;left:0;right:0;bottom:0;background:rgba(20,20,30,.92);color:#eee;font:11px/1.4 Menlo,monospace;padding:8px 10px;z-index:9999';
    div.innerHTML = `<div style="color:#ffd75f;margin-bottom:4px">${title}</div><table style="width:100%;border-collapse:collapse"><tr style="color:#9cf"><td>ページビュー</td><td>LCP</td><td>INP</td><td>CLS</td></tr>${rows}</table>${shifts}`;
    document.body.appendChild(div);
  }, {title, showShifts});
}

// 1. P1: INP is split per view (View 3 has the 150ms handler)
{ const {ctx, page} = await open(`${BASE}/v2/?p=P1&sn=1`);
  for (let v = 1; v <= 4; v++) await nav(page, v);
  await overlay(page, 'P1 / reportSoftNavs: true / View 4 表示中（Filter 押下後）');
  await page.screenshot({path: `${OUT}/p1-inp-per-view.png`}); await ctx.close(); }

// 2. P4: before / after the late banner
{ const {ctx, page} = await open(`${BASE}/v2/?p=P4&sn=1`);
  await nav(page, 1); await nav(page, 2, {wait: false}); await page.waitForTimeout(150);
  await overlay(page, 'P4 / View 2 へ遷移した直後（バナー挿入前）');
  await page.screenshot({path: `${OUT}/p4-before-banner.png`});
  await page.waitForSelector('main[data-ready="2"]'); await page.waitForTimeout(800);
  await overlay(page, 'P4 / バナー挿入後', {showShifts: true});
  await page.screenshot({path: `${OUT}/p4-after-banner.png`}); await ctx.close(); }

// 3. P3: image without dimensions, shift excluded by hadRecentInput
{ const {ctx, page} = await open(`${BASE}/v2/?p=P3&sn=1`);
  await nav(page, 1); await nav(page, 2, {filter: false});
  await overlay(page, 'P3 / View 2（寸法なし画像）', {showShifts: true});
  await page.screenshot({path: `${OUT}/p3-image-shift.png`}); await ctx.close(); }

// 4. INP placeholder: durationThreshold 40 (library default) vs 16
for (const dt of [40, 16]) { const {ctx, page} = await open(`${BASE}/v2/?p=P1&sn=1&dt=${dt}`);
  for (let v = 1; v <= 3; v++) await nav(page, v);
  await nav(page, 4, {filter: false});
  await overlay(page, `P1 / durationThreshold: ${dt}ms / View 1〜3 で Filter 押下（View 1, 2 は 20ms の処理）`);
  await page.screenshot({path: `${OUT}/inp-threshold-${dt}.png`}); await ctx.close(); }

await browser.close();
console.log('done');
