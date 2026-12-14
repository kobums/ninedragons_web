#!/usr/bin/env bash
# 공유 미리보기 이미지 생성: og.html → public/og-image.png (1200×630)
# 사용법: tools/og-image/gen.sh   (macOS + Google Chrome 필요, 웹폰트를 받으므로 네트워크 필요)
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
OUT="$DIR/../../public/og-image.png"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"

"$CHROME" --headless=new --disable-gpu --hide-scrollbars \
  --force-device-scale-factor=1 --window-size=1200,630 \
  --virtual-time-budget=5000 \
  --screenshot="$OUT" "file://$DIR/og.html" >/dev/null 2>&1

echo "생성: $OUT"
