import type {
  CheckersEvent,
  CheckersGameOver,
  CheckersGameState,
  CheckersMessage,
} from '../types/checkers';
import { GAMES } from '../config/games';
import { useSnapshotGameState } from './useSnapshotGameState';

// 서버가 수마다 개인화 전체 스냅샷(ck_game_state)을 보내는 스냅샷형 계약이라
// 공용 스냅샷 훅을 그대로 쓴다. 일반 이동은 스냅샷의 lastMove 표시로 충분하므로
// 상태 줄에는 입장·잡기·승격 알림만 2초 띄운다.
export const useCheckersGameState = (lastMessage: CheckersMessage | null) =>
  useSnapshotGameState<CheckersGameState, CheckersGameOver, CheckersEvent>(lastMessage, {
    prefix: 'ck',
    sessionKey: GAMES.checkers.sessionKey,
    eventTtl: 2000,
    eventFilter: (event) =>
      event.kind === 'joined' || event.kind === 'captured' || event.kind === 'crowned',
  });
