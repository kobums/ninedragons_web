import { useEffect, useRef, useState } from 'react';
import { clearSessionId, markSessionFinished } from '../utils/session';

// 2인 게임 공용: 판이 끝난 뒤의 재대결 상태.
// 서버는 결과를 보낸 뒤 60초 동안 방과 세션을 그대로 둔다. 그사이 연결이 끊겨도
// 같은 세션으로 돌아와 이어 갈 수 있다.
const WINDOW_MS = 60_000;

interface RematchState {
  // 재대결 창이 닫히는 시각. 판이 끝나기 전에는 null
  deadline: number | null;
  requested: boolean;
  offered: boolean;
  opponentAway: boolean;
  // 서버가 방을 먼저 정리했는지 (상대가 끝내 돌아오지 않은 경우)
  closed: boolean;
  // 끊겼다 붙은 뒤 서버의 지금 상태를 받았는지
  synced: boolean;
}

export interface Rematch extends Omit<RematchState, 'synced'> {
  // 연결돼 있고 서버와 상태가 맞는지
  isConnected: boolean;
  request: () => void;
}

interface RematchMessage {
  type: string;
  payload?: unknown;
}

interface RematchOptions {
  // 메시지 타입 프리픽스 ('om_' → 'om_game_over' 등). 구룡투는 ''
  prefix: string;
  sessionKey: string;
  isConnected: boolean;
  lastMessage: RematchMessage | null;
  onRequest: () => void;
}

const initialState: RematchState = {
  deadline: null,
  requested: false,
  offered: false,
  opponentAway: false,
  closed: false,
  synced: true,
};

const reduce = (prev: RematchState, type: string, payload: unknown): RematchState => {
  switch (type) {
    case 'game_start':
      return initialState;

    case 'game_state': {
      const game = payload as { opponentConnected: boolean; phase?: string; isOver?: boolean };
      const isOver = game.isOver || game.phase === 'game_over';
      return { ...(isOver ? prev : initialState), opponentAway: !game.opponentConnected };
    }

    case 'game_over':
      // 돌아왔을 때 다시 받은 결과라면 남은 시간을 그대로 둔다
      return { ...prev, deadline: prev.deadline ?? Date.now() + WINDOW_MS, synced: true };

    case 'rematch_status': {
      const status = payload as {
        secondsLeft: number;
        youRequested: boolean;
        opponentRequested: boolean;
      };
      return {
        ...prev,
        deadline: Date.now() + status.secondsLeft * 1000,
        requested: status.youRequested,
        offered: status.opponentRequested,
        synced: true,
      };
    }

    case 'rematch_offer':
      return { ...prev, offered: true };

    case 'error':
      // 신청이 거절됐다. 사유는 토스트가 보여 준다
      return { ...prev, requested: false };

    case 'opponent_disconnected':
      return { ...prev, opponentAway: true };

    case 'opponent_reconnected':
      return { ...prev, opponentAway: false };

    case 'session_expired':
      return prev.deadline === null ? initialState : { ...prev, closed: true };

    default:
      return prev;
  }
};

export const useRematch = ({
  prefix,
  sessionKey,
  isConnected,
  lastMessage,
  onRequest,
}: RematchOptions): Rematch => {
  const [state, setState] = useState(initialState);

  useEffect(() => {
    if (!lastMessage?.type.startsWith(prefix)) return;
    const type = lastMessage.type.slice(prefix.length);
    setState((prev) => reduce(prev, type, lastMessage.payload));
    if (type === 'game_over') markSessionFinished(sessionKey);
  }, [lastMessage, prefix, sessionKey]);

  useEffect(() => {
    if (!isConnected) setState((prev) => ({ ...prev, synced: false }));
  }, [isConnected]);

  // 결과 화면을 스스로 떠나면 자리도 버린다. 다시 고른 게임이 끝난 판으로 열리지 않게 한다.
  const isOverRef = useRef(false);
  isOverRef.current = state.deadline !== null;
  useEffect(
    () => () => {
      if (isOverRef.current) clearSessionId(sessionKey);
    },
    [sessionKey],
  );

  const request = () => {
    setState((prev) => ({ ...prev, requested: true }));
    onRequest();
  };

  const { synced, ...rematch } = state;
  return { ...rematch, isConnected: isConnected && synced, request };
};
