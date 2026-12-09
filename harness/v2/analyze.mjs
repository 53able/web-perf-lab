// V2 analysis: per page-view samples. sn=0 -> 1 sample per run (page lifetime).
// sn=1 -> initial navigation + 5 soft navigations per run (terminator = 6th soft nav, excluded).
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
const RAW = 'results/v2/raw';
const q = (arr, p) => { if (!arr.length) return NaN; const s = [...arr].sort((a, b) => a - b); const i = (s.length - 1) * p;
  const lo = Math.floor(i); return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo); };
const TH = {LCP: 2500, INP: 200, CLS: 0.1};
const f = (x, d = 0) => Number.isFinite(x) ? x.toFixed(d) : '-';

const groups = {}; const perView = {}; const softCounts = {}; const missing = {};
for (const file of readdirSync(RAW).filter((x) => x.endsWith('.json'))) {
  const [, pattern, sn] = file.match(/^(P\d)-sn(\d)-\d+\.json$/);
  const d = JSON.parse(readFileSync(`${RAW}/${file}`, 'utf8'));
  const last = {};
  for (const m of d.wv) last[`${m.navigationId}|${m.name}`] = m;
  const navIds = [...new Set(d.wv.map((m) => m.navigationId))];
  const initial = d.wv.find((m) => m.navigationType !== 'soft-navigation')?.navigationId;
  const soft = navIds.filter((id) => id !== initial).sort((a, b) => a - b);
  (softCounts[`${pattern}|${sn}`] ||= []).push(d.softnavs.length);
  const views = sn === '1' ? [initial, ...soft.slice(0, 5)] : [initial];
  views.forEach((id, idx) => {
    const g = (groups[`${pattern}|${sn}`] ||= {LCP: [], INP: [], CLS: [], pass: []});
    const vals = {};
    for (const name of ['LCP', 'INP', 'CLS']) {
      const m = last[`${id}|${name}`];
      if (m) { g[name].push(m.value); vals[name] = m.value; }
      else (missing[`${pattern}|${sn}|${name}`] = (missing[`${pattern}|${sn}|${name}`] || 0) + 1);
      if (sn === '1' && m) ((perView[`${pattern}|${idx}`] ||= {})[name] ||= []).push(m.value);
    }
    // page-view "good" if all present metrics are within threshold (INP absent = no interaction -> ignored)
    g.pass.push(['LCP', 'INP', 'CLS'].every((n) => vals[n] === undefined || vals[n] <= TH[n]) ? 1 : 0);
  });
}

let md = `# V2(a) 結果：検証用 SPA でのソフトナビゲーション計測\n\n生成: ${new Date().toISOString()}\n\n`;
md += `条件: Chrome 159（Playwright, headless）、viewport 412×823、CPU 4x、RTT 150ms / 1.6Mbps、キャッシュ無効。1回 = 初回読み込み → 5回の画面遷移（各画面で Filter ボタンを1回クリック、View 3 だけ 150ms の重い処理）。\n\n`;
md += `## ページビュー単位の p75（sn=0: 従来の計測、sn=1: reportSoftNavs）\n\n| パターン | 計測 | サンプル数 | LCP p75 (ms) | INP p75 (ms) | CLS p75 | 全指標「良好」の割合 | 検出ソフトナビ数/回 |\n|---|---|---|---|---|---|---|---|\n`;
for (const p of ['P1', 'P2', 'P3', 'P4']) for (const sn of ['0', '1']) {
  const g = groups[`${p}|${sn}`]; if (!g) continue;
  const sc = softCounts[`${p}|${sn}`];
  md += `| ${p} | sn=${sn} | ${g.pass.length} | ${f(q(g.LCP, .75))} | ${f(q(g.INP, .75))} | ${f(q(g.CLS, .75), 3)} | ${f(g.pass.reduce((a, b) => a + b, 0) / g.pass.length * 100, 1)}% | ${f(q(sc, .5))} |\n`;
}
md += `\n## sn=1 の画面別 中央値（0 = 初回読み込み、1〜5 = 遷移後の画面）\n\n| パターン | 画面 | LCP (ms) | INP (ms) | CLS | n(INP) |\n|---|---|---|---|---|---|\n`;
for (const p of ['P1', 'P2', 'P3', 'P4']) for (let i = 0; i <= 5; i++) {
  const v = perView[`${p}|${i}`]; if (!v) continue;
  md += `| ${p} | ${i} | ${f(q(v.LCP || [], .5))} | ${f(q(v.INP || [], .5))} | ${f(q(v.CLS || [], .5), 3)} | ${(v.INP || []).length} |\n`;
}
md += `\n## 欠損（キー = パターン|sn|指標。報告されなかったページビュー数）\n\n${Object.entries(missing).map(([k, v]) => `- ${k}: ${v}`).join('\n') || '- なし'}\n`;
writeFileSync('results/v2.md', md);
console.log(md);
