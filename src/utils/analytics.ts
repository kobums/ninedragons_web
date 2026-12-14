// 방문 집계 — 자체 운영 GoatCounter(stats.gowoobro.com)로 페이지뷰를 보낸다.
// 쿠키·개인 식별자를 쓰지 않는 도구라 동의 배너가 필요 없다.
//
// 이 앱은 경로 라우팅 SPA(/onitama, /records)라 count.js 의 자동 집계는
// 첫 진입만 센다. 그래서 자동 집계를 끄고(no_onload) 화면이 바뀔 때마다
// trackPageview 를 직접 부른다. 스크립트는 운영 빌드에서만 주입한다
// (로컬 개발 방문이 섞이지 않게).
//
// 집계는 부가 기능이다. 어떤 실패도 게임 화면을 깨뜨리면 안 된다:
//  - count.js 는 localStorage 를 try 없이 읽는다. 쿠키·저장소를 막은 브라우저에선
//    SecurityError 를 던지고, 그게 React effect 안이면 앱 전체가 내려간다 → try/catch
//  - 광고 차단기·서버 장애로 스크립트를 못 받으면 대기열을 비우고 더는 시도하지 않는다
// 참고: count.js 는 location.search 를 항상 함께 보낸다(?room= 초대 코드 포함).
//       설정으로 끌 수 없고, 짧게 쓰고 버리는 코드라 그대로 둔다.

const ENDPOINT = 'https://stats.gowoobro.com/count';
const SCRIPT_SRC = 'https://stats.gowoobro.com/count.js';

interface GoatCounterVars {
  path: string;
  referrer?: string;
}

declare global {
  interface Window {
    goatcounter?: { count?: (vars: GoatCounterVars) => void };
  }
}

type LoadState = 'idle' | 'loading' | 'ready' | 'failed';
let state: LoadState = 'idle';
// 스크립트가 아직 안 받아졌을 때 들어온 집계 — 로드되면 순서대로 보낸다
const pending: string[] = [];
// 앱 안에서 직전에 본 화면. 두 번째 집계부터는 이걸 referrer 로 넘긴다.
// 안 넘기면 count.js 가 매번 document.referrer(처음 들어온 외부 출처)를 다시 써서
// 카톡으로 들어와 게임 다섯 개를 보면 다섯 번 모두 "카톡 유입"으로 잡힌다.
let previousPath: string | null = null;

const sendPageview = (path: string) => {
  const vars: GoatCounterVars = { path };
  if (previousPath !== null) {
    vars.referrer = `${window.location.origin}${previousPath}`;
  }
  previousPath = path;
  try {
    const count = window.goatcounter?.count;
    if (typeof count === 'function') count(vars);
  } catch {
    // 집계 실패는 무시한다 (저장소 차단 등)
  }
};

const inject = () => {
  state = 'loading';
  const script = document.createElement('script');
  script.async = true;
  script.src = SCRIPT_SRC;
  script.dataset.goatcounter = ENDPOINT;
  script.dataset.goatcounterSettings = JSON.stringify({ no_onload: true });
  script.onload = () => {
    state = 'ready';
    pending.splice(0).forEach(sendPageview);
  };
  script.onerror = () => {
    state = 'failed';
    pending.length = 0;
  };
  document.head.appendChild(script);
};

// path 는 URL 이 아니라 앱 상태에서 만든 정규 경로('/', '/onitama', '/records')를
// 넘긴다 — '/onitama/' 나 없는 경로가 따로 집계되지 않게.
export const trackPageview = (path: string) => {
  if (!import.meta.env.PROD || state === 'failed') return;
  if (state === 'idle') inject();
  if (state === 'ready') sendPageview(path);
  else pending.push(path);
};
