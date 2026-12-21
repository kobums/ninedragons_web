import type { SamokEvent, SamokGameOver, SamokGameState, SamokMessage } from '../types/samok';
import { SAMOK_SESSION_KEY } from '../types/samok';
import { useSnapshotGameState } from './useSnapshotGameState';

// 서버가 수마다 개인화 전체 스냅샷(sm_game_state)을 보내는 스냅샷형 계약이라
// 공용 스냅샷 훅을 그대로 쓴다. 놓인 돌은 스냅샷의 lastMove 표식으로 충분하므로
// 연출 이벤트는 입장(joined)만 2초 표시한다.
export const useSamokGameState = (lastMessage: SamokMessage | null) =>
  useSnapshotGameState<SamokGameState, SamokGameOver, SamokEvent>(lastMessage, {
    prefix: 'sm',
    sessionKey: SAMOK_SESSION_KEY,
    eventTtl: 2000,
    eventFilter: (event) => event.kind === 'joined',
  });
