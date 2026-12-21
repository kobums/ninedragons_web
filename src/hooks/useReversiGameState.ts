import type {
  ReversiEvent,
  ReversiGameOver,
  ReversiGameState,
  ReversiMessage,
} from '../types/reversi';
import { GAMES } from '../config/games';
import { useSnapshotGameState } from './useSnapshotGameState';

// 서버가 수마다 개인화 전체 스냅샷(rv_game_state)을 보내는 스냅샷형 계약이라
// 공용 스냅샷 훅을 그대로 쓴다. 놓인 수는 스냅샷의 lastMove·lastFlipped 로 충분하므로
// 연출 이벤트는 입장(joined)과 패스(passed)만 잠시 표시한다.
// 패스는 차례가 그대로 돌아오는 이유를 알려 주는 유일한 신호라 읽을 시간을 넉넉히 둔다.
export const useReversiGameState = (lastMessage: ReversiMessage | null) =>
  useSnapshotGameState<ReversiGameState, ReversiGameOver, ReversiEvent>(lastMessage, {
    prefix: 'rv',
    sessionKey: GAMES.reversi.sessionKey,
    eventTtl: 3000,
    eventFilter: (event) => event.kind === 'joined' || event.kind === 'passed',
  });
