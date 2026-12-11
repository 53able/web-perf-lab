#!/bin/sh
# V3: CrUX API / CrUX History API で、従来値と実験指標（ソフトナビ込み）を取得する。
# 使い方: CRUX_API_KEY=... sh crux-api.sh https://web.dev PHONE > out.json
# API キーは Google Cloud で発行し、Chrome UX Report API に制限しておく。キーはリポジトリに置かない。
set -eu
ORIGIN=${1:?origin}; FF=${2:-PHONE}
curl -sS -X POST "https://chromeuxreport.googleapis.com/v1/records:queryRecord?key=${CRUX_API_KEY}" \
  -H 'Content-Type: application/json' \
  -d "{\"origin\":\"${ORIGIN}\",\"formFactor\":\"${FF}\"}"
