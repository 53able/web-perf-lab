// V1 analysis: audit-ID diff, replacement map (from LH13 source metadata), score/metric medians & IQR.
import {readFileSync, readdirSync, writeFileSync, mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';

const RAW = 'results/v1/raw';
const files = readdirSync(RAW).filter((f) => f.endsWith('.json'));
const load = (f) => JSON.parse(readFileSync(`${RAW}/${f}`, 'utf8'));
const q = (arr, p) => { const s = [...arr].sort((a, b) => a - b); const i = (s.length - 1) * p; const lo = Math.floor(i);
  return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo); };
// Mann-Whitney U (two-sided, normal approximation with tie correction). Returns {z, p}.
function mannWhitney(a, b) {
  const all = [...a.map((v) => ({v, g: 0})), ...b.map((v) => ({v, g: 1}))].sort((x, y) => x.v - y.v);
  const ranks = new Array(all.length); let tie = 0;
  for (let i = 0; i < all.length;) { let j = i; while (j + 1 < all.length && all[j + 1].v === all[i].v) j++;
    const r = (i + j) / 2 + 1; for (let k = i; k <= j; k++) ranks[k] = r; const t = j - i + 1; tie += t ** 3 - t; i = j + 1; }
  const n1 = a.length, n2 = b.length, N = n1 + n2;
  const R1 = all.reduce((s, x, i) => s + (x.g === 0 ? ranks[i] : 0), 0);
  const U = R1 - n1 * (n1 + 1) / 2, mu = n1 * n2 / 2;
  const sigma = Math.sqrt(n1 * n2 / 12 * ((N + 1) - tie / (N * (N - 1))));
  if (sigma === 0) return {z: 0, p: 1};
  const z = (U - mu) / sigma;
  const erf = (x) => { const t = 1 / (1 + 0.3275911 * Math.abs(x)); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; };
  return {z, p: 1 - erf(Math.abs(z) / Math.SQRT2)};
}
const fmt = (x, d = 0) => Number.isFinite(x) ? x.toFixed(d) : '-';

const byKey = {};
for (const f of files) { const [, page, v] = f.match(/^(.*)-lh(\d+)-\d+\.json$/); (byKey[`${page}|${v}`] ||= []).push(load(f)); }

// audit id sets (performance category refs + all audits)
const any12 = byKey['static|12'][0], any13 = byKey['static|13'][0];
const ids12 = new Set(Object.keys(any12.audits)), ids13 = new Set(Object.keys(any13.audits));
const removed = [...ids12].filter((x) => !ids13.has(x)).sort();
const added = [...ids13].filter((x) => !ids12.has(x)).sort();

// replacement map from LH13 audit metadata (replacesAudits)
const require = createRequire(import.meta.url);
const replacedBy = {};
const insightsDir = 'node_modules/lh13/core/audits/insights';
for (const f of readdirSync(insightsDir).filter((f) => f.endsWith('.js'))) {
  const src = readFileSync(`${insightsDir}/${f}`, 'utf8');
  const m = src.match(/id:\s*'([^']+)'[\s\S]*?replacesAudits:\s*\[([^\]]*)\]/);
  if (m) for (const old of m[2].match(/'[^']+'/g) || []) (replacedBy[old.slice(1, -1)] ||= []).push(m[1]);
}

const metrics = [['score', (l) => l.categories.performance.score * 100, 0],
  ['FCP', (l) => l.audits['first-contentful-paint'].numericValue, 0],
  ['LCP', (l) => l.audits['largest-contentful-paint'].numericValue, 0],
  ['TBT', (l) => l.audits['total-blocking-time'].numericValue, 0],
  ['CLS', (l) => l.audits['cumulative-layout-shift'].numericValue, 3],
  ['SI', (l) => l.audits['speed-index'].numericValue, 0]];

let md = `# V1 結果：Lighthouse 12.8.2 vs 13.7.0\n\n生成: ${new Date().toISOString()} / 実行数: ${files.length} ファイル\n\n`;
md += `## スコアと指標（中央値 [四分位範囲 p25–p75]、ms）\n\n| ページ | 版 | n | ${metrics.map((m) => m[0]).join(' | ')} |\n|---|---|---|${metrics.map(() => '---').join('|')}|\n`;
const summary = {};
for (const page of ['static', 'images', 'js-heavy']) for (const v of ['12', '13']) {
  const runs = byKey[`${page}|${v}`] || [];
  const cells = metrics.map(([name, fn, d]) => { const xs = runs.map(fn); summary[`${page}|${v}|${name}`] = xs;
    return `${fmt(q(xs, .5), d)} [${fmt(q(xs, .25), d)}–${fmt(q(xs, .75), d)}]`; });
  md += `| ${page} | ${v} | ${runs.length} | ${cells.join(' | ')} |\n`;
}
md += `\n判定：Mann-Whitney U 検定（両側、正規近似、多重比較の補正なし）で p < 0.05 なら「差あり」、それ以外は「差は検出されず」（n は上表。images は各版30回、他は10回）。参考として中央値差と IQR も示す。\n\n| ページ | 指標 | 中央値差 (13−12) | 許容幅 (max IQR) | z | p | 判定 |\n|---|---|---|---|---|---|---|\n`;
for (const page of ['static', 'images', 'js-heavy']) for (const [name, , d] of metrics) {
  const a = summary[`${page}|12|${name}`], b = summary[`${page}|13|${name}`];
  if (!a?.length || !b?.length) continue;
  const diff = q(b, .5) - q(a, .5); const tol = Math.max(q(a, .75) - q(a, .25), q(b, .75) - q(b, .25));
  const t = mannWhitney(a, b);
  md += `| ${page} | ${name} | ${fmt(diff, d)} | ${fmt(tol, d)} | ${fmt(t.z, 2)} | ${fmt(t.p, 3)} | ${t.p < 0.05 ? '**差あり**' : '差は検出されず'} |\n`;
}
md += `\n## 監査 ID の差分（static ページの JSON で比較）\n\n- 12 の監査数: ${ids12.size} / 13 の監査数: ${ids13.size}\n- 13 で消えた ID: ${removed.length} 件\n- 13 で増えた ID: ${added.length} 件\n\n`;
md += `### 消えた ID と後継（LH13 ソースの replacesAudits から機械的に抽出）\n\n| 消えた ID | 後継 insight |\n|---|---|\n`;
for (const id of removed) md += `| \`${id}\` | ${(replacedBy[id] || []).map((x) => `\`${x}\``).join(', ') || '（replacesAudits 指定なし）'} |\n`;
const ins12 = [...ids12].filter((x) => x.endsWith('-insight')), ins13 = [...ids13].filter((x) => x.endsWith('-insight'));
md += `\n### 増えた ID\n\n${added.length ? added.map((x) => `\`${x}\``).join(', ') : 'なし'}\n\n`;
md += `insight 監査は 12.8.2 の時点ですでに ${ins12.length} 個あり、13.7.0 では ${ins13.length} 個。13 は新しい監査を足したのではなく、旧監査を削除した。\n`;
md += `「replacesAudits 指定なし」の中にも、名前の近い insight が存在するものがある（例: \`legacy-javascript\` と \`legacy-javascript-insight\`、\`uses-http2\` と \`modern-http-insight\`）。この表は LH13 ソースのメタデータだけに基づく。\n`;
mkdirSync('results', {recursive: true});
writeFileSync('results/v1.md', md);
writeFileSync('results/v1-summary.json', JSON.stringify({removed, added, replacedBy}, null, 2));
console.log(md);
