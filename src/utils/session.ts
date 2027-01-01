// 재접속용 세션 ID 저장소
// sessionStorage를 쓰는 이유: 탭 단위로 격리되어 같은 브라우저의 두 탭으로
// 각각 접속해도 세션이 섞이지 않고, 앱 전환 후 복귀해도 값이 유지된다.

export const ND_SESSION_KEY = 'ninedragons_session_id';
export const NC_SESSION_KEY = 'numberchange_session_id';
export const DV_SESSION_KEY = 'davinci_session_id';
export const ST_SESSION_KEY = 'schottentotten_session_id';
export const JH_SESSION_KEY = 'jekyllhyde_session_id';

// 끝난 판의 세션에는 그때 주소의 방 코드를 함께 적어 둔다
const finishedKey = (key: string) => `${key}:finished`;
const roomInUrl = () =>
  (new URLSearchParams(window.location.search).get('room') ?? '').toUpperCase();

export const getSessionId = (key: string): string | null => {
  try {
    // 판이 끝난 뒤 다른 초대 링크를 열었으면 끝난 판 대신 그 방으로 간다
    const finishedRoom = sessionStorage.getItem(finishedKey(key));
    if (finishedRoom !== null && finishedRoom !== roomInUrl()) {
      clearSessionId(key);
      return null;
    }
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
};

export const saveSessionId = (key: string, sessionId: string) => {
  try {
    sessionStorage.setItem(key, sessionId);
    sessionStorage.removeItem(finishedKey(key));
  } catch {
    // 저장 실패 시 재접속 복구만 안 될 뿐 게임 진행에는 지장 없다
  }
};

// 판이 끝났다. 세션은 재대결을 기다리는 동안만 남겨 둔다
export const markSessionFinished = (key: string) => {
  try {
    sessionStorage.setItem(finishedKey(key), roomInUrl());
  } catch {
    // ignore
  }
};

export const clearSessionId = (key: string) => {
  try {
    sessionStorage.removeItem(key);
    sessionStorage.removeItem(finishedKey(key));
  } catch {
    // ignore
  }
};
