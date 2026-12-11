#!/bin/sh
# V3: CrUX History API で、従来の LCP と実験指標の週ごとの推移を取得する。
set -eu
ORIGIN=${1:?origin}; FF=${2:-PHONE}
curl -sS -X POST "https://chromeuxreport.googleapis.com/v1/records:queryHistoryRecord?key=${CRUX_API_KEY}" \
  -H 'Content-Type: application/json' \
  -d "{\"origin\":\"${ORIGIN}\",\"formFactor\":\"${FF}\",\"metrics\":[\"largest_contentful_paint\",\"experimental_largest_contentful_paint_with_softnavs\",\"interaction_to_next_paint\",\"experimental_interaction_to_next_paint_with_softnavs\",\"experimental_navigation_types_with_softnavs\"]}"
