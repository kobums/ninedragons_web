import type {
  NumberBaseballEvent,
  NumberBaseballGameOver,
  NumberBaseballGameState,
  NumberBaseballMessage,
} from '../types/numberbaseball';
import { NB_SESSION_KEY } from '../types/numberbaseball';
import { useSnapshotGameState } from './useSnapshotGameState';

// 서버가 행동마다 개인화 전체 스냅샷(nb_game_state)을 보내는 스냅샷형 계약이라
// 공용 스냅샷 훅을 그대로 쓴다. 추리와 결과는 기록 표에, 비밀 숫자 준비는 준비 표시에
// 그대로 남으므로 연출 이벤트는 오목처럼 입장(joined)만 2초 표시한다.
export const useNumberBaseballGameState = (lastMessage: NumberBaseballMessage | null) =>
  useSnapshotGameState<NumberBaseballGameState, NumberBaseballGameOver, NumberBaseballEvent>(
    lastMessage,
    {
      prefix: 'nb',
      sessionKey: NB_SESSION_KEY,
      eventTtl: 2000,
      eventFilter: (event) => event.kind === 'joined',
    },
  );
