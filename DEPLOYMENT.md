# 배포 가이드

이 프론트는 **단독 이미지로 배포되지 않는다.** gowoobro 모노레포의 통합 정적 nginx
이미지(`kobums/gowoobro_static_web`)에 SPA 4개(tomelater / gym / apple / ninedragons)
중 하나로 빌드되어 들어간다. 서버에는 `web` 컨테이너 1대만 뜬다.

```
ninedragons.gowoobro.com → nginx-proxy(VIRTUAL_HOST_MULTIPORTS) → web 컨테이너 :9003 (정적)
wss://ninedragonsapi.gowoobro.com → ninedragons_back 컨테이너 :8003
```

WebSocket은 프론트가 절대 주소로 직접 붙으므로(`src/components/NineDragonsApp.tsx`)
nginx 쪽 프록시 설정이 필요 없다.

## 배포 (프론트·백엔드 공통)

1. 변경사항을 이 저장소 `main`에 머지한다. (자동 배포는 없다 — 아래를 직접 실행)
   스크립트는 git이 아니라 로컬 폴더를 그대로 빌드한다. 배포 전에 `ninedragons_web`·`ninedragons_back`을
   `main`으로 바꾸고 pull해서, 작업 트리가 깨끗한지 확인한다.
2. 모노레포의 배포 스크립트를 실행한다. 손으로 buildx·compose를 돌리지 않는다.

   ```bash
   cd ~/develop/gowoobro
   DEPLOY_HOST=gomini ninedragons/deploy.sh web    # 프론트만
   DEPLOY_HOST=gomini ninedragons/deploy.sh back   # 백엔드만
   DEPLOY_HOST=gomini ninedragons/deploy.sh        # 둘 다
   ```

   스크립트가 하는 일: 백엔드 `go vet ./...`·`go test ./server/` / 프론트 `npm run build`(tsc -b)
   → 이미지 빌드·푸시(`kobums/gowoobro_static_web`은 모노레포 루트 컨텍스트 + `-f web/Dockerfile`,
   `kobums/ninedragons_back`) → 서버 `~/gomini_docker/public`에서 `docker compose pull/up -d`
   → 이미지 라벨 마커와 실행 중 컨테이너 대조 → 프론트 200 확인.
   `DEPLOY_HOST` 없이 실행하면 이미지 푸시까지만 한다. 서버 경로는 `COMPOSE_DIR`로 바꿀 수 있다.

3. 추가 확인: 프론트는 `index.html`의 asset 해시가 바뀌었는지, 백엔드는 아래 WebSocket 핸드셰이크를 본다.

⚠️ 통합 이미지는 tomelater / gym / apple 프론트와 **공유**한다. 재빌드하면 그 3개도
각 프론트 저장소의 로컬 상태 그대로(체크아웃된 브랜치·커밋 안 된 변경 포함) 함께 배포되므로, 빌드 전에 네 프론트
모두 의도한 상태인지 확인할 것.

ℹ️ `web/Dockerfile`은 lockfile을 복사하지 않고 `npm install`을 돌린다(mac lockfile로
linux 이미지를 빌드하면 rollup 네이티브 패키지가 빠져 죽는 문제 회피). 그래서 번들
해시·크기가 로컬 `npm run build` 결과와 다를 수 있는데, 소스 차이가 아니라 의존성
재해석 결과다.

## 백엔드 확인

WebSocket 핸드셰이크가 101로 떨어지는지 본다. (HTTP/2로 붙으면 400이 나오므로
`--http1.1` 필수)

```bash
curl -s -i -N --http1.1 \
  -H "Connection: Upgrade" -H "Upgrade: websocket" \
  -H "Sec-WebSocket-Version: 13" -H "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==" \
  https://ninedragonsapi.gowoobro.com/ws | head -3
```

## 서버 구성

- 서버: `gomini1`(ssh 별칭 `gomini`). 2026-12-10 vultr(`/data`, docker-compose v1)에서 이전했다.
- 운영 compose: 서버의 `~/gomini_docker/public/docker-compose.yml`. 정본은 맥의
  `~/develop/server/gomini1/public`이고 `cd ~/develop/server/gomini1 && make pub`으로 올린다.
- 들어오는 길: Caddy(`risksync_edge`) → `nginx-proxy`(`VIRTUAL_HOST`, 이 프론트는 `VIRTUAL_HOST_MULTIPORTS`) → 컨테이너.
  인증서는 Caddy가 발급·갱신하므로 새 주소는
  `~/develop/server/gomini1/edge/Caddyfile` 사이트 목록에도 넣고 `make edge`로 반영한다.
  `acme-companion`·`LETSENCRYPT_HOST`는 쓰지 않는다.

## 레거시

- `Dockerfile`, `docker-compose.yml`(`kobums/ninedragons_web` 이미지)은 통합 nginx 이전의
  단독 실행용이다. 운영에서는 쓰지 않는다.
- GitHub Actions 자동 배포(`.github/workflows/deploy.yml`)와 이 저장소의 옛 `deploy.sh`는 서버 경로가
  `/path/to/your/project` 플레이스홀더인 채로 남아 동작하지 않았고, 푸시 대상 이미지도
  더는 쓰이지 않아 제거했다.
