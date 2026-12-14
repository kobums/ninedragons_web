// 방문 집계 — 자체 운영 GoatCounter(stats.gowoobro.com)로 페이지뷰를 보낸다.
// 쿠키·개인 식별자를 쓰지 않는 도구라 동의 배너가 필요 없다.
//
// 이 앱은 경로 라우팅 SPA(/onitama, /records)라 count.js 의 자동 집계는
// 첫 진입만 센다. 그래서 자동 집계를 끄고(no_onload) 화면이 바뀔 때마다
// trackPageview 를 직접 부른다. 스크립트는 운영 빌드에서만 주입한다
// (로컬 개발 방문이 섞이지 않게).

const ENDPOINT = 'https://stats.gowoobro.com/count';
const SCRIPT_SRC = 'https://stats.gowoobro.com/count.js';

interface GoatCounter {
  count: (vars: { path: string; title?: string; event?: boolean }) => void;
}

declare global {
  interface Window {
    goatcounter?: GoatCounter | Record<string, unknown>;
  }
}

// 스크립트가 아직 안 받아졌을 때 들어온 집계 — 로드되면 순서대로 보낸다
const pending: string[] = [];
let loaded = false;
let injected = false;

const send = (path: string) => {
  const gc = window.goatcounter as GoatCounter | undefined;
  gc?.count({ path });
};

const inject = () => {
  if (injected) return;
  injected = true;
  const s = document.createElement('script');
  s.async = true;
  s.src = SCRIPT_SRC;
  s.dataset.goatcounter = ENDPOINT;
  s.dataset.goatcounterSettings = JSON.stringify({ no_onload: true });
  s.onload = () => {
    loaded = true;
    pending.splice(0).forEach(send);
  };
  document.head.appendChild(s);
};

export const trackPageview = (path: string = window.location.pathname) => {
  if (!import.meta.env.PROD) return;
  inject();
  if (loaded) send(path);
  else pending.push(path);
};
