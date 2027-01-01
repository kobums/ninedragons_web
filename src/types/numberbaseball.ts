// 숫자 야구 메시지·상태 타입

// 자리. first 가 먼저 입장한 쪽이고 선공이다
export type NumberBaseballSide = 'first' | 'second';

export type NumberBaseballPhase = 'setup' | 'play' | 'game_over';

export type NumberBaseballMessageType =
  // 클라 → 서버
  | 'nb_join_game'
  | 'nb_rejoin_game'
  | 'nb_set_secret'
  | 'nb_guess'
  | 'nb_rematch'
  // 서버 → 클라
  | 'nb_player_joined'
  | 'nb_waiting_player'
  | 'nb_game_state'
  | 'nb_event'
  | 'nb_game_over'
  | 'nb_rematch_offer'
  | 'nb_rematch_status'
  | 'nb_opponent_disconnected'
  | 'nb_opponent_reconnected'
  | 'nb_session_expired'
  | 'nb_error';

export interface NumberBaseballMessage {
  type: NumberBaseballMessageType;
  payload?: unknown;
}

// 추리 한 번과 그 결과
export interface NumberBaseballGuess {
  // 숫자 문자열 (예: "047". 첫 자리 0 가능)
  guess: string;
  strike: number;
  ball: number;
}

// 은닉형. 수신자마다 다른 스냅샷이다. 상대의 비밀 숫자는 종료 전까지 어디에도 없다.
export interface NumberBaseballGameState {
  gameId: string;
  yourSide: NumberBaseballSide;
  // play 단계에서 지금 추리할 쪽 (setup 에서는 "first" 고정, 의미 없음)
  currentSide: NumberBaseballSide;
  firstName: string;
  secondName: string;
  phase: NumberBaseballPhase;
  // 비밀 숫자의 자릿수 (3)
  digits: number;
  maxRounds: number;
  // 지금 라운드 (1부터. setup 에서는 1)
  round: number;
  // 내 비밀 숫자. 아직 안 정했으면 키 자체가 없다
  yourSecret?: string;
  youReady: boolean;
  opponentReady: boolean;
  // 내가 한 추리, 오래된 것부터. 항상 배열
  yourGuesses: NumberBaseballGuess[];
  // 상대가 내 숫자에 한 추리, 오래된 것부터. 항상 배열
  opponentGuesses: NumberBaseballGuess[];
  // 이번 판에서 3스트라이크를 했는지 (선공이 맞힌 뒤 후공 차례를 기다리는 동안 표시용)
  youSolved: boolean;
  opponentSolved: boolean;
  opponentConnected: boolean;
}

export interface NumberBaseballEvent {
  kind: 'joined' | 'secret_set' | 'guessed' | 'game_over';
  seat?: NumberBaseballSide;
  name: string;
  message: string;
}

export interface NumberBaseballGameOver {
  // 무승부는 빈 문자열
  winner: NumberBaseballSide | '';
  winnerName: string;
  reason: 'solved' | 'both_solved' | 'max_rounds' | 'forfeit';
  // 종료 시 공개되는 두 비밀 숫자. 몰수로 끝났고 아직 안 정했으면 ""
  firstSecret: string;
  secondSecret: string;
  rounds: number;
}

// games.ts 의 numberbaseball 항목과 같은 값이다. 셸 상수는 오목처럼 여기서 관리한다.
export const NB_WS_PATH = '/ws/numberbaseball';
export const NB_LOG_PREFIX = '[NumberBaseball] WebSocket';
// sessionStorage 키. 값을 바꾸면 기존 재접속 세션이 끊기므로 불변으로 둔다.
export const NB_SESSION_KEY = 'nb_session_id';
