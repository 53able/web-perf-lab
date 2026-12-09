// V2 analysis (revised after review).
// Page-view samples: sn=0 -> 1 per run (page lifetime); sn=1 -> initial navigation + 5 soft navigations.
// - Runs where Chrome did not detect exactly 6 soft navigations (5 + terminator) are excluded.
// - INP values with entries === 0 are web-vitals placeholders (no interaction >= durationThreshold); counted separately.
// - Attribution rule (observed): the navigation click and shifts during rendering of the next view are recorded
//   on the view that was current when they started (the previous navigationId).
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
const RAW = process.env.RAW || 'results/v2/raw2';
const q = (arr, p) => { if (!arr.length) return NaN; const s = [...arr].sort((a, b) => a - b); const i = (s.length - 1) * p;
  const lo = Math.floor(i); return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo); };
const TH = {LCP: 2500, INP: 200, CLS: 0.1};
const f = (x, d = 0) => Number.isFinite(x) ? x.toFixed(d) : '-';
const PATTERNS = ['P1', 'P2', 'P3', 'P4'];

const G = {}; const perView = {}; const excluded = []; const placeholders = {}; const initial = {};
for (const file of readdirSync(RAW).filter((x) => x.endsWith('.json'))) {
  const [, pattern, sn] = file.match(/^(P\d)-sn(\d)-\d+\.json$/);
  const d = JSON.parse(readFileSync(`${RAW}/${file}`, 'utf8'));
  if (d.softnavs.length !== 6) { excluded.push(`${file} (softnavs=${d.softnavs.length})`); continue; }
  const last = {};
  for (const m of d.wv) last[`${m.navigationId}|${m.name}`] = m;
  const initId = d.wv.find((m) => m.navigationType !== 'soft-navigation')?.navigationId;
  const softIds = d.softnavs.map((s) => s.navigationId).sort((a, b) => a - b).slice(0, 5);
  const views = sn === '1' ? [initId, ...softIds] : [initId];
  // initial-navigation TTFB / LCP (same static HTML for all patterns)
  const ttfb = last[`${initId}|TTFB`]?.value, lcp0 = last[`${initId}|LCP`]?.value;
  if (ttfb != null && lcp0 != null) (initial[`${pattern}|${sn}`] ||= []).push({ttfb, lcp: lcp0});
  views.forEach((id, idx) => {
    const g = (G[`${pattern}|${sn}`] ||= {LCP: [], INP: [], CLS: [], pass: [], views: 0});
    g.views++;
    const vals = {};
    for (const name of ['LCP', 'INP', 'CLS']) {
      const m = last[`${id}|${name}`];
      if (!m) continue;
      if (name === 'INP' && m.entries === 0) { placeholders[`${pattern}|${sn}`] = (placeholders[`${pattern}|${sn}`] || 0) + 1; continue; }
      g[name].push(m.value); vals[name] = m.value;
      if (sn === '1') (((perView[`${pattern}|${idx}`] ||= {})[name]) ||= []).push(m.value);
    }
    g.pass.push(['LCP', 'INP', 'CLS'].every((n) => vals[n] === undefined || vals[n] <= TH[n]) ? 1 : 0);
  });
}

let md = `# V2(a) 結果：検証用 SPA でのソフトナビゲーション計測（再計測版）\n\n生成: ${new Date().toISOString()} / データ: \`${RAW}\`\n\n`;
md += `条件: Chrome 159（Playwright, headless）、viewport 412×823、CPU 4x、RTT 150ms / 1.6Mbps、キャッシュ無効、web-vitals 6.2.3（reportAllChanges、durationThreshold 16ms）。`;
md += `1回 = 初回読み込み（全パターン共通の静的 Home）→ 5回の画面遷移（各画面で Filter を1回クリック。View 3 だけ 150ms、他は 20ms）→ 集計から除外する終端遷移。\n\n`;
md += `除外した回: ${excluded.length ? excluded.join(', ') : 'なし'}\n\n`;

md += `## 初回読み込み（全パターン共通ページ）の TTFB と LCP\n\n初回ページの HTML は全パターン同一。LCP の差は TTFB でほぼ説明される。\n\n| パターン | 計測 | n | TTFB 中央値 | TTFB > 1000ms の回数 | LCP 中央値 | (LCP − TTFB) 中央値 |\n|---|---|---|---|---|---|---|\n`;
for (const p of PATTERNS) for (const sn of ['0', '1']) {
  const r = initial[`${p}|${sn}`] || [];
  md += `| ${p} | sn=${sn} | ${r.length} | ${f(q(r.map((x) => x.ttfb), .5))} | ${r.filter((x) => x.ttfb > 1000).length} | ${f(q(r.map((x) => x.lcp), .5))} | ${f(q(r.map((x) => x.lcp - x.ttfb), .5))} |\n`;
}

md += `\n## ページビュー単位の p75（sn=0: 従来の計測、sn=1: reportSoftNavs）\n\nsn=0 の LCP は初回ページだけの値で、パターンの実装を反映しない（上表のとおり TTFB のノイズを含む）。\n\n| パターン | 計測 | ページビュー数 | LCP p75 (n) | INP p75 (n) | INP 仮値(8ms)で除外 | CLS p75 (n) | 全指標「良好」の割合 |\n|---|---|---|---|---|---|---|---|\n`;
for (const p of PATTERNS) for (const sn of ['0', '1']) {
  const g = G[`${p}|${sn}`]; if (!g) continue;
  md += `| ${p} | sn=${sn} | ${g.views} | ${f(q(g.LCP, .75))} (${g.LCP.length}) | ${f(q(g.INP, .75))} (${g.INP.length}) | ${placeholders[`${p}|${sn}`] || 0} | ${f(q(g.CLS, .75), 3)} (${g.CLS.length}) | ${f(g.pass.reduce((a, b) => a + b, 0) / g.pass.length * 100, 1)}% |\n`;
}

md += `\n## sn=1 の画面別 中央値（0 = 初回読み込み、1〜5 = 遷移後の画面）\n\n計上ルール: 遷移を起こしたクリックと、次の画面の描画中に起きた位置ずれは、遷移元の画面（1つ前の navigationId）に記録される。\n\n| パターン | 画面 | LCP (ms) | INP (ms) | n(INP) | CLS |\n|---|---|---|---|---|---|\n`;
for (const p of PATTERNS) for (let i = 0; i <= 5; i++) {
  const v = perView[`${p}|${i}`]; if (!v) continue;
  md += `| ${p} | ${i} | ${f(q(v.LCP || [], .5))} | ${f(q(v.INP || [], .5))} | ${(v.INP || []).length} | ${f(q(v.CLS || [], .5), 3)} |\n`;
}
writeFileSync('results/v2.md', md);
console.log(md);
