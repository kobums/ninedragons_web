#!/usr/bin/env bash
# 공유 미리보기 이미지 생성: og.html → public/og-image.png (1200×630)
# 사용법: tools/og-image/gen.sh   (macOS + Google Chrome 필요 — 시스템 글꼴 SF Pro 로 찍는다)
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
OUT="$DIR/../../public/og-image.png"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"

"$CHROME" --headless=new --disable-gpu --hide-scrollbars \
  --force-device-scale-factor=1 --window-size=1200,630 \
  --virtual-time-budget=5000 \
  --screenshot="$OUT" "file://$DIR/og.html" >/dev/null

[ -s "$OUT" ] || { echo "❌ 이미지 생성 실패: $OUT" >&2; exit 1; }
echo "생성: $OUT (macOS 가 아니면 대체 글꼴로 찍히니 눈으로 한 번 확인할 것)"
