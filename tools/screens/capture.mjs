#!/usr/bin/env node
// 게임 화면을 헤드리스 Chrome 으로 찍는다 — 입장 화면 → 대기방 → (봇으로 채워) 게임판.
// 화면에 보이는 글자에서 이모지·줄표(—)를 찾고, 배치가 어긋난 곳(줄 개수·높이·잘림 등)을 찾아
// audit.json 으로 남긴다.
//
//   node tools/screens/capture.mjs <gameId> [--out <dir>] [--mobile] [--base http://localhost:9003]
//                                           [--steps <n>] [--settle <ms>]
//                                           [--play] [--until <정규식>] [--until-max <초>]
//
// 개발 서버(vite :9003)와 로컬 백엔드(:8003)가 떠 있어야 한다.
// 실행마다 새 프로필·새 포트를 쓰므로 여러 개를 동시에 돌려도 된다.

import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const gameId = args.find((a) => !a.startsWith('--'));
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
if (!gameId) {
  console.error('usage: capture.mjs <gameId> [--out dir] [--mobile] [--base url] [--steps n] [--settle ms] [--play] [--until regex] [--until-max sec]');
  process.exit(2);
}
const mobile = args.includes('--mobile');
const base = opt('base', 'http://localhost:9003');
const outDir = resolve(opt('out', join(tmpdir(), 'nd-screens')));
const extraSteps = Number(opt('steps', '0'));
const settle = Number(opt('settle', '3000'));
const CHROME = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const VIEW = mobile ? { width: 390, height: 844, scale: 2 } : { width: 1280, height: 860, scale: 1 };

mkdirSync(outDir, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'nd-chrome-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    '--mute-audio',
    `--window-size=${VIEW.width},${VIEW.height}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

const cleanup = () => {
  try {
    chrome.kill('SIGKILL');
  } catch {
    /* 이미 종료 */
  }
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    /* 프로필 정리 실패는 무시 */
  }
};
process.on('exit', cleanup);

async function devtoolsPort() {
  const file = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100; i++) {
    if (existsSync(file)) {
      const port = Number(readFileSync(file, 'utf8').split('\n')[0]);
      if (port) return port;
    }
    await sleep(100);
  }
  throw new Error('Chrome 이 뜨지 않았습니다');
}

function connect(wsUrl) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(wsUrl);
    let seq = 0;
    const waiting = new Map();
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && waiting.has(msg.id)) {
        const { ok, fail } = waiting.get(msg.id);
        waiting.delete(msg.id);
        if (msg.error) fail(new Error(msg.error.message));
        else ok(msg.result);
      }
    };
    ws.onerror = (e) => rej(e);
    ws.onopen = () =>
      res({
        send: (method, params = {}) =>
          new Promise((ok, fail) => {
            const id = ++seq;
            waiting.set(id, { ok, fail });
            ws.send(JSON.stringify({ id, method, params }));
          }),
        close: () => ws.close(),
      });
  });
}

// 페이지 안에서 돌리는 코드들 ------------------------------------------------

// 버튼 글자로 찾아 누른다. 누른 버튼 글자를 돌려준다.
const CLICK = (pattern) => `(() => {
  const re = new RegExp(${JSON.stringify(pattern)});
  const b = [...document.querySelectorAll('button')].find(
    (el) => re.test(el.textContent || '') && !el.disabled && el.offsetParent !== null,
  );
  if (!b) return '';
  b.click();
  return (b.textContent || '').trim().slice(0, 40);
})()`;

// 화면에 보이는 글자 조각을 모아 이모지·줄표를 찾는다.
const AUDIT = `(() => {
  const EMO = /[\\u{1F000}-\\u{1FAFF}\\u{2600}-\\u{26FF}\\u{2700}-\\u{27BF}\\u{2B00}-\\u{2BFF}\\u{2300}-\\u{23FF}\\u{2190}-\\u{21FF}\\u{25A0}-\\u{25FF}\\u{2900}-\\u{297F}\\u{FE0F}\\u{3030}\\u{303D}]/u;
  const emoji = [];
  const dash = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const t = n.textContent.trim();
    if (!t) continue;
    const el = n.parentElement;
    if (!el || el.closest('.reaction-bar, .reaction-overlay, script, style')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const cls = String(el.className || el.tagName).split(' ')[0];
    // 표기용 기호(카드 문양·화살표·체크·별)는 이모지로 치지 않는다
    if (EMO.test(t.replace(/[♠♥♦♣★✓✕→←↑↓]/g, ''))) emoji.push(cls + ': ' + t.slice(0, 60));
    if (/—|–/.test(t)) dash.push(cls + ': ' + t.slice(0, 80));
  }
  for (const el of document.querySelectorAll('body *')) {
    for (const pseudo of ['::before', '::after']) {
      const c = getComputedStyle(el, pseudo).content;
      if (c && c !== 'none' && c !== 'normal' && EMO.test(c.replace(/[♠♥♦♣★✓✕→←↑↓]/g, ''))) {
        emoji.push(String(el.className).split(' ')[0] + pseudo + ': ' + c);
      }
    }
  }
  return JSON.stringify({ emoji: [...new Set(emoji)], dash: [...new Set(dash)] });
})()`;

// 배치 검사 — 눈으로 놓치기 쉬운 어긋남을 찾는다. 결과는 단서일 뿐이고, 판단은 화면을 보고 한다.
//   줄 개수: 가운데 정렬로 줄바꿈되는 묶음의 줄마다 개수가 다름 (3+1, 2+2 가 섞임)
//   높이·너비: 한 줄에 놓인 같은 종류 칸의 높이가 다름 / 세로로 쌓인 같은 종류 칸의 너비가 다름
//   잘림·넘침: 글자가 칸 안에서 잘리거나 칸 밖으로 나감, 요소가 화면 밖으로 나감
//   외톨이: 여러 줄 글의 마지막 줄에 한두 글자만 남음
const LAYOUT = `(() => {
  const out = [];
  const seen = new Set();
  const skipSel = '.reaction-bar, .reaction-overlay, svg, script, style, [class*="toast"], [class*="-feed"]';
  const nameOf = (el) => {
    const c = typeof el.className === 'string' ? el.className : '';
    return c.split(' ').filter(Boolean).slice(0, 2).join('.') || el.tagName.toLowerCase();
  };
  const add = (kind, el, note) => {
    const key = kind + '|' + nameOf(el) + '|' + note;
    if (seen.has(key) || out.length >= 60) return;
    seen.add(key);
    const r = el.getBoundingClientRect();
    out.push({ kind, el: nameOf(el), note, at: Math.round(r.left) + ',' + Math.round(r.top + window.scrollY) });
  };
  const kids = (el) => [...el.children].filter((c) => {
    const cs = getComputedStyle(c);
    if (cs.position === 'absolute' || cs.position === 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') return false;
    const r = c.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  });
  const scrollsX = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return true;
    }
    return false;
  };
  const vw = document.documentElement.clientWidth;
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest(skipSel)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;

    // 화면 밖
    if ((r.right > vw + 1 || r.left < -1) && cs.position !== 'fixed' && !scrollsX(el)) {
      const pr = el.parentElement.getBoundingClientRect();
      if (!(pr.right > vw + 1 || pr.left < -1)) add('화면 밖', el, Math.round(r.left) + '~' + Math.round(r.right) + ' / ' + vw);
    }

    const ownText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
    if (ownText && cs.display !== 'inline') {
      const text = el.textContent.trim().replace(/[ \\n]+/g, ' ').slice(0, 30);
      if (el.scrollWidth > el.clientWidth + 1) {
        const hidden = cs.overflowX === 'hidden' || cs.overflowX === 'clip';
        add(hidden ? (cs.textOverflow === 'ellipsis' ? '말줄임' : '글자 잘림') : '글자 넘침', el, text);
      } else if (el.scrollHeight > el.clientHeight + 2 && (cs.overflowY === 'hidden' || cs.overflowY === 'clip')) {
        add('글자 잘림', el, text);
      }
      // 외톨이 줄
      if (el.children.length === 0 && el.textContent.trim().length >= 8) {
        const range = document.createRange();
        range.selectNodeContents(el);
        const lines = [];
        for (const rc of range.getClientRects()) {
          const last = lines[lines.length - 1];
          if (last && Math.abs(last.top - rc.top) < 4) last.right = Math.max(last.right, rc.right);
          else lines.push({ top: rc.top, left: rc.left, right: rc.right });
        }
        if (lines.length >= 2) {
          const tail = lines[lines.length - 1];
          if (tail.right - tail.left < parseFloat(cs.fontSize) * 1.6) add('외톨이', el, text);
        }
      }
    }

    const isFlex = cs.display === 'flex' || cs.display === 'inline-flex';
    const isGrid = cs.display === 'grid' || cs.display === 'inline-grid';
    if (!isFlex && !isGrid) continue;
    const cs2 = kids(el);
    if (cs2.length < 2) continue;
    const rects = cs2.map((c) => ({ c, r: c.getBoundingClientRect(), k: nameOf(c).split('.')[0] }));

    // 가운데 정렬 줄바꿈의 줄 개수
    if (isFlex && cs.flexWrap !== 'nowrap' && cs.justifyContent === 'center' && cs2.length >= 3 && !cs.flexDirection.startsWith('column')) {
      const rows = [];
      for (const x of rects) {
        const mid = (x.r.top + x.r.bottom) / 2;
        const row = rows.find((w) => Math.abs(w.mid - mid) < 8);
        if (row) row.n++;
        else rows.push({ mid, n: 1 });
      }
      if (rows.length >= 2 && new Set(rows.map((w) => w.n)).size > 1) add('줄 개수', el, rows.map((w) => w.n).join('+'));
    }

    // 같은 종류 칸의 높이·너비
    const column = isFlex && cs.flexDirection.startsWith('column');
    const groups = {};
    for (const x of rects) (groups[x.k] = groups[x.k] || []).push(x);
    for (const k of Object.keys(groups)) {
      const g = groups[k];
      if (g.length < 2 || k === 'span' || k === 'div' || k === 'button') continue;
      if (column) {
        const ws = g.map((x) => Math.round(x.r.width));
        if (Math.max(...ws) - Math.min(...ws) > 3) add('너비', el, k + ' ' + [...new Set(ws)].join('/'));
        continue;
      }
      for (let i = 0; i < g.length; i++) {
        for (let j = i + 1; j < g.length; j++) {
          const a = g[i].r, b = g[j].r;
          const overlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (overlap > Math.min(a.height, b.height) * 0.5 && Math.abs(a.height - b.height) > 3) {
            add('높이', el, k + ' ' + Math.round(a.height) + '/' + Math.round(b.height));
            i = g.length;
            break;
          }
        }
      }
    }
  }
  return JSON.stringify(out);
})()`;

// ---------------------------------------------------------------------------

const port = await devtoolsPort();
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const page = targets.find((t) => t.type === 'page');
const cdp = await connect(page.webSocketDebuggerUrl);
await cdp.send('Page.enable');
await cdp.send('Runtime.enable');
await cdp.send('Emulation.setDeviceMetricsOverride', {
  width: VIEW.width,
  height: VIEW.height,
  deviceScaleFactor: VIEW.scale,
  mobile,
});

const evaluate = async (expression) => {
  const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) {
    const d = r.exceptionDetails;
    console.error(`  (페이지 스크립트 오류) ${d.exception?.description || d.text}`.slice(0, 300));
  }
  return r.result?.value;
};

const report = { game: gameId, view: mobile ? 'mobile' : 'desktop', shots: [] };
const suffix = mobile ? '-m' : '';

async function shot(name) {
  // 길게 늘어나는 게임판까지 한 장에 담는다
  const metrics = await cdp.send('Page.getLayoutMetrics');
  const height = Math.min(Math.ceil(metrics.cssContentSize.height), 4000);
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, width: VIEW.width, height: Math.max(height, VIEW.height), scale: 1 },
  });
  const file = join(outDir, `${gameId}-${name}${suffix}.png`);
  writeFileSync(file, Buffer.from(data, 'base64'));
  const audit = JSON.parse((await evaluate(AUDIT)) || '{"emoji":[],"dash":[]}');
  const layout = JSON.parse((await evaluate(LAYOUT)) || '[]');
  report.shots.push({ name, file, ...audit, layout });
}

try {
  // 입장 화면(이름 입력칸이나 "혼자 연습" 버튼)이 뜰 때까지 기다린다. 안 뜨면 다시 연다.
  let ready = false;
  for (let attempt = 0; attempt < 3 && !ready; attempt++) {
    await cdp.send('Page.navigate', { url: `${base}/${gameId}` });
    for (let i = 0; i < 24 && !ready; i++) {
      await sleep(500);
      ready = await evaluate(
        `!!document.querySelector('input[type="text"]') || [...document.querySelectorAll('button')].some((b) => /혼자 연습/.test(b.textContent || ''))`,
      );
    }
  }
  if (!ready) {
    const body = await evaluate(
      `(document.querySelector('vite-error-overlay')?.shadowRoot?.textContent || document.body.innerText).replace(/\\s+/g, ' ').slice(0, 500)`,
    );
    console.log(`  (입장 화면이 뜨지 않음) ${body}`);
  }
  await sleep(400);
  await shot('1-lobby');

  // 2인 게임은 "혼자 연습"으로 바로 판에 들어가고, 다인 게임은 새 방을 만들어 입장한다
  // 새 프로필이라 닉네임이 비어 있다 — React 가 알아채도록 네이티브 setter 로 채운다
  const fillName = () =>
    evaluate(`(() => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      for (const el of document.querySelectorAll('input[type="text"]')) {
        if (el.value || /code|room/i.test(el.id + el.name)) continue;
        set.call(el, '보리');
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
    })()`);
  await fillName();
  await sleep(150);
  const practice = await evaluate(CLICK('혼자 연습'));
  if (!practice) {
    await evaluate(CLICK('^\\s*새 방'));
    await sleep(200);
    // 방 종류를 바꾸면 입력칸이 다시 그려지며 비는 경우가 있어 한 번 더 채운다
    await fillName();
    await sleep(150);
    const submit = await evaluate(`(() => {
      const b = document.querySelector('form button[type="submit"]');
      if (!b || b.disabled) return '';
      b.click();
      return (b.textContent || '').trim();
    })()`);
    report.join = submit || '(입장 버튼 없음)';
  } else {
    report.join = practice;
  }
  await sleep(1800);
  await shot('2-waiting');

  const bots = await evaluate(CLICK('봇'));
  await sleep(1800);
  const start = await evaluate(CLICK('게임 시작|^\\s*시작'));
  report.start = [bots, start].filter(Boolean).join(' → ') || '(자동 시작)';
  await sleep(settle);
  await shot('3-board');

  // 시간이 흐른 뒤의 판 (봇이 몇 수 둔 뒤 토스트·응답 바 등)
  // --play 를 주면 tools/screens/acts/<gameId>.js 의 식을 0.5초마다 실행해 실제로 판을 진행시킨다
  const actFile = join(dirname(fileURLToPath(import.meta.url)), 'acts', `${gameId}.js`);
  const act = args.includes('--play') && existsSync(actFile) ? readFileSync(actFile, 'utf8') : '';
  const pass = async (ms) => {
    if (!act) return sleep(ms);
    for (let t = 0; t < ms; t += 500) {
      // 조작 식이 문자열을 돌려주면 마지막 값을 보고서에 남긴다 (조작이 먹는지 따져 볼 때 쓴다)
      const said = await evaluate(act);
      if (typeof said === 'string' && said) report.act = said;
      await sleep(500);
    }
  };
  for (let i = 0; i < extraSteps; i++) {
    await pass(6000);
    await shot(`4-later${i + 1}`);
  }
  // --until <정규식> 을 주면 화면 글자가 맞을 때까지(최대 --until-max 초) 진행한 뒤 한 장 더 찍는다
  const until = opt('until', '');
  if (until) {
    const limit = Number(opt('until-max', '180')) * 1000;
    let hit = false;
    for (let t = 0; t < limit && !hit; t += 1000) {
      await pass(1000);
      hit = await evaluate(`new RegExp(${JSON.stringify(until)}).test(document.body.innerText)`);
    }
    report.ended = hit;
    await sleep(900);
    await shot('5-end');
  }
} finally {
  writeFileSync(join(outDir, `${gameId}-audit${suffix}.json`), JSON.stringify(report, null, 2));
  cdp.close();
  cleanup();
}

const emojiCount = report.shots.reduce((n, s) => n + s.emoji.length, 0);
const dashCount = report.shots.reduce((n, s) => n + s.dash.length, 0);
const layoutCount = report.shots.reduce((n, s) => n + (s.layout?.length || 0), 0);
console.log(
  `${gameId}${suffix}: ${report.shots.length}장 → ${outDir}  (입장: ${report.join} / 시작: ${report.start})  이모지 ${emojiCount} · 줄표 ${dashCount} · 배치 ${layoutCount}`,
);
for (const s of report.shots) {
  for (const e of s.emoji) console.log(`  [${s.name}] 이모지  ${e}`);
  for (const d of s.dash) console.log(`  [${s.name}] 줄표    ${d}`);
  for (const l of s.layout || []) console.log(`  [${s.name}] ${l.kind}  ${l.el} (${l.at})  ${l.note}`);
}
process.exit(0);
