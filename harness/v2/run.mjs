// V2: SPA soft-navigation measurement with system Chrome via Playwright.
// Each run: fresh context -> hard nav -> 5 soft navs (click nav link, wait ready, click Filter).
import {chromium} from 'playwright';
import {mkdirSync, writeFileSync, existsSync} from 'node:fs';

const BASE = process.env.BASE || 'https://site-woad-nine-78.vercel.app';
const N = Number(process.env.N || 20);
const PATTERNS = (process.env.PATTERNS || 'P1,P2,P3,P4').split(',');
const OUT = 'results/v2/raw';
mkdirSync(OUT, {recursive: true});

const browser = await chromium.launch({channel: 'chrome', headless: true});
console.log('browser', browser.version());

async function once(pattern, sn, i) {
  const ctx = await browser.newContext({viewport: {width: 412, height: 823}});
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', {cacheDisabled: true});
  // ~Fast 4G: 150ms RTT, 1.6Mbps down, 750Kbps up; CPU 4x slowdown
  await cdp.send('Network.emulateNetworkConditions', {offline: false, latency: 150,
    downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8});
  await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});

  const reported = [];
  await page.exposeFunction('__report', (r) => { reported.push(r); });
  await page.goto(`${BASE}/v2/?p=${pattern}&sn=${sn}`, {waitUntil: 'load'});
  await page.waitForTimeout(1500);
  for (let v = 1; v <= 5; v++) {
    await page.click(`nav a[href="/v2/view/${v}"]`);
    await page.waitForSelector(`main[data-ready="${v}"]`, {timeout: 30000});
    await page.waitForTimeout(800);
    await page.click('#filter');
    await page.waitForTimeout(500);
  }
  // terminator soft nav (back to view 1) so that view 5's INP is finalized; excluded in analysis
  await page.click('nav a[href="/v2/view/1"]');
  await page.waitForSelector('main[data-ready="1"]', {timeout: 30000});
  await page.waitForTimeout(1000);
  const data = await page.evaluate(() => ({softnavs: window.__softnavs,
    softnavSupported: window.__softnavSupported !== false, ua: navigator.userAgent}));
  // leave the page so web-vitals flushes final values on visibilitychange/pagehide
  await page.goto('about:blank');
  await page.waitForTimeout(300);
  data.wv = reported;
  await ctx.close();
  return data;
}

for (let i = 1; i <= N; i++) {
  for (const pattern of PATTERNS) {
    for (const sn of (i % 2 ? [0, 1] : [1, 0])) {
      const out = `${OUT}/${pattern}-sn${sn}-${String(i).padStart(2, '0')}.json`;
      if (existsSync(out)) continue;
      try {
        const d = await once(pattern, sn, i);
        writeFileSync(out, JSON.stringify(d));
        console.log(pattern, `sn=${sn}`, `#${i}`, 'metrics', d.wv.length, 'softnavs', d.softnavs.length);
      } catch (e) { console.log(pattern, `sn=${sn}`, `#${i}`, 'ERROR', e.message.split('\n')[0]); }
    }
  }
}
await browser.close();
