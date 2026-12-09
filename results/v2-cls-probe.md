# V2 補足：P3 / P4 の layout-shift 生データ

条件は run.mjs と同じ（CPU 4x、RTT 150ms / 1.6Mbps、キャッシュ無効）。各パターン 10 回 × 5 画面。値 0.001 未満も含む全エントリ。

| パターン | 扱い | 件数 | クリックからの時間 中央値 (ms) | 最小〜最大 (ms) |
|---|---|---|---|---|
| P3 | excluded(hadRecentInput) | 60 | 175 | 5〜180 |
| P4 | counted | 50 | 592 | 587〜963 |
| P4 | excluded(hadRecentInput) | 40 | 3 | 2〜4 |
