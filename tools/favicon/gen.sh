#!/usr/bin/env bash
# 파비콘·앱 아이콘 생성 (macOS + Google Chrome 필요 — 숫자는 시스템 글꼴 SF Pro 로 찍는다)
# 사용법: tools/favicon/gen.sh
#   icon.html            → public/icon.png (512), public/icon-192.png, public/apple-touch-icon.png (180)
#   public/favicon.svg   → public/favicon.png (96, 투명 바탕, 밝은 탭 기준 색)
# 탭에 보이는 파비콘 그림은 public/favicon.svg 를 직접 고친다.
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
PUB="$DIR/../../public"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

shot() { # <html> <크기> <출력> [추가 옵션]
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars \
    --force-device-scale-factor=1 --window-size="$2,$2" \
    --virtual-time-budget=3000 --user-data-dir="$TMP/profile" ${4:-} \
    --screenshot="$3" "file://$1" >/dev/null 2>&1
  [ -s "$3" ] || { echo "이미지 생성 실패: $3" >&2; exit 1; }
}

shot "$DIR/icon.html" 1024 "$TMP/icon-1024.png"
sips -z 512 512 "$TMP/icon-1024.png" --out "$PUB/icon.png" >/dev/null
sips -z 192 192 "$TMP/icon-1024.png" --out "$PUB/icon-192.png" >/dev/null
sips -z 180 180 "$TMP/icon-1024.png" --out "$PUB/apple-touch-icon.png" >/dev/null
# 대체용 PNG 는 밝은 탭 기준 색으로 고정한다. 찍는 컴퓨터가 다크 모드면 SVG 의
# 어두운 탭 규칙이 적용돼 밝은 타일로 찍히므로, 그 규칙을 뺀 사본을 찍는다.
grep -v 'prefers-color-scheme' "$PUB/favicon.svg" > "$TMP/favicon-light.svg"
printf '%s' '<!doctype html><meta charset="utf-8"><style>*{margin:0}html,body{width:96px;height:96px;overflow:hidden;background:transparent}img{display:block;width:96px;height:96px}</style><img src="favicon-light.svg" alt="">' > "$TMP/favicon.html"
shot "$TMP/favicon.html" 96 "$PUB/favicon.png" --default-background-color=00000000

echo "생성: public/icon.png, icon-192.png, apple-touch-icon.png, favicon.png"
