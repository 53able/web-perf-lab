#!/bin/bash
# LHCI assert + hand-rolled gates, Lighthouse 12 vs 13, using the images page (where LH12 fails image audits).
cd "$(dirname "$0")/../../.."
ROOT=$PWD
for v in 12 13; do
  for page in static images; do
    cfg=$ROOT/harness/v1/ci/lighthouserc.json; [ $page = images ] && cfg=$ROOT/harness/v1/ci/lighthouserc.images.json
    f=$ROOT/results/v1/raw/${page}-lh${v}-01.json
    d=$(mktemp -d); mkdir -p "$d/.lighthouseci"; cp "$f" "$d/.lighthouseci/lhr-1700000000000.json"
    echo "=== LH$v $page: lhci assert ($(basename $cfg)) ==="
    (cd "$d" && "$ROOT/node_modules/.bin/lhci" assert --config="$cfg" > out.txt 2>&1; echo "exit=$?"; sed 's/\x1b\[[0-9;]*m//g' out.txt | grep -E "replaced|✘|found:" | sort -u)
  done
  for s in direct optional-gte optional-lt; do
    echo "=== LH$v static: custom gate [$s] on uses-text-compression ==="
    node harness/v1/ci/custom-gate.mjs "$ROOT/results/v1/raw/static-lh${v}-01.json" $s > /tmp/wpl-gate.txt 2>&1; echo "exit=$?"; grep -E "PASS|FAIL|TypeError" /tmp/wpl-gate.txt | head -1
  done
done
