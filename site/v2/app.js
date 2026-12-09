// V2: SPA with three soft-navigation implementation patterns.
//   ?p=P1  render pre-built content synchronously
//   ?p=P2  skeleton -> fetch JSON (+400ms simulated latency) -> build 1500-row table
//   ?p=P3  render view with a large image that has no width/height (layout shift)
//   ?p=P4  render text, then insert a 200px banner above it after fetch + 400ms (late layout shift)
//   ?sn=1  web-vitals reportSoftNavs:true, ?sn=0 classic page-lifetime metrics
import {onLCP, onCLS, onINP, onFCP, onTTFB} from '/vendor/web-vitals-6.2.3.js';

const qs = new URLSearchParams(location.search);
const PATTERN = qs.get('p') || 'P1';
const SN = qs.get('sn') === '1';
const keep = `?p=${PATTERN}&sn=${SN ? 1 : 0}`;

window.__wv = [];
window.__softnavs = [];
const rec = (m) => {
  const r = {name: m.name, value: m.value, rating: m.rating, navigationType: m.navigationType,
    navigationId: m.navigationId, navigationURL: m.navigationURL, id: m.id, t: performance.now(),
    entries: m.entries.length, firstEntryStart: m.entries[0] ? m.entries[0].startTime : null};
  window.__wv.push(r);
  if (window.__report) window.__report(r); // harness hook (Playwright exposeFunction); survives page hide
};
// durationThreshold 16: observe the 20ms Filter handler (default 40 would yield web-vitals' 8ms placeholder)
// ?dt=40 reproduces the library default (used only for the article's screenshot of the 8ms placeholder)
const DT = Number(qs.get('dt') || 16);
const opts = {reportAllChanges: true, reportSoftNavs: SN, durationThreshold: DT};
onLCP(rec, opts); onCLS(rec, opts); onINP(rec, opts); onFCP(rec, opts); onTTFB(rec, opts);
try {
  new PerformanceObserver((l) => l.getEntries().forEach((e) =>
    window.__softnavs.push({name: e.name, startTime: e.startTime, navigationId: e.navigationId})))
    .observe({type: 'soft-navigation', buffered: true});
} catch (e) { window.__softnavSupported = false; }

const main = document.getElementById('main');
const busy = (ms) => { const t = performance.now(); while (performance.now() - t < ms) {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function filterButton(view) {
  // View 3 has a slow handler (150ms); others 20ms. Used to see INP attribution per view.
  const b = document.createElement('button');
  b.id = 'filter'; b.textContent = 'Filter';
  b.addEventListener('click', () => { busy(view === 3 ? 150 : 20); b.textContent = 'Filtered'; });
  return b;
}

function text(view) {
  return `<h1>View ${view}</h1>` + Array.from({length: 6}, (_, i) =>
    `<p>Pattern ${PATTERN}, paragraph ${i + 1}. Content for view ${view} used to measure soft navigation paints.</p>`).join('');
}

async function render(view) {
  main.removeAttribute('data-ready');
  if (PATTERN === 'P1') {
    main.innerHTML = text(view);
  } else if (PATTERN === 'P2') {
    main.innerHTML = '<div class="skeleton"></div>';
    const data = await (await fetch('/v2/data.json', {cache: 'no-store'})).json();
    await sleep(400);
    const rows = data.map((r) => `<tr><td>${r.id}</td><td>${r.name}</td><td>${(r.value * view) % 997}</td></tr>`).join('');
    main.innerHTML = text(view) + `<table>${rows}</table>`;
  } else if (PATTERN === 'P3') {
    main.innerHTML = `<img class="hero" src="/v2/hero.jpg?v=${view}" alt="hero ${view}">` + text(view);
    await new Promise((r) => { const img = main.querySelector('img'); img.onload = img.onerror = r; });
  } else if (PATTERN === 'P4') {
    main.innerHTML = text(view);
    await (await fetch('/v2/data.json', {cache: 'no-store'})).json();
    await sleep(400);
    const banner = document.createElement('div');
    banner.style.cssText = 'height:200px;background:#fc6;display:grid;place-items:center';
    banner.textContent = 'Late banner';
    main.prepend(banner);
  }
  main.appendChild(filterButton(view));
  main.dataset.ready = String(view);
}

document.getElementById('nav').addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (!a) return;
  e.preventDefault();
  const view = Number(a.getAttribute('href').split('/').pop());
  history.pushState({view}, '', a.getAttribute('href') + keep);
  render(view);
});
window.addEventListener('popstate', (e) => render(e.state?.view || 1));
