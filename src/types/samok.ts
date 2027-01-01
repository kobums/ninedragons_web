// 사목 메시지·상태 타입

export type SamokColor = 'red' | 'yellow';

// 칸 상태 (0 빈칸, 1 빨강, 2 노랑)
export type SamokStone = 0 | 1 | 2;

export type SamokMessageType =
  // 클라 → 서버
  | 'sm_join_game'
  | 'sm_rejoin_game'
  | 'sm_move'
  | 'sm_rematch'
  // 서버 → 클라
  | 'sm_player_joined'
  | 'sm_waiting_player'
  | 'sm_game_state'
  | 'sm_event'
  | 'sm_game_over'
  | 'sm_rematch_offer'
  | 'sm_rematch_status'
  | 'sm_opponent_disconnected'
  | 'sm_opponent_reconnected'
  | 'sm_session_expired'
  | 'sm_error';

export interface SamokMessage {
  type: SamokMessageType;
  payload?: unknown;
}

export interface SamokCell {
  row: number;
  col: number;
}

// 완전 공개 정보 게임. yourColor 외에는 양측이 같은 스냅샷을 받는다.
export interface SamokGameState {
  gameId: string;
  phase: 'play' | 'game_over';
  yourColor: SamokColor;
  currentColor: SamokColor;
  redName: string;
  yellowName: string;
  // board[row][col], 6×7 로 항상 가득 채워져 온다. row 0 이 맨 위, row 5 가 바닥.
  board: SamokStone[][];
  // 둘 수 있는 줄 (오름차순). 가득 찬 줄은 빠진다.
  legalCols: number[];
  // 직전 돌이 놓인 칸
  lastMove: SamokCell | null;
  moveCount: number;
  opponentConnected: boolean;
}

export interface SamokEvent {
  kind: 'joined' | 'placed' | 'game_over';
  seat?: SamokColor;
  name: string;
  message: string;
}

export interface SamokGameOver {
  // 무승부는 빈 문자열
  winner: SamokColor | '';
  winnerName: string;
  reason: 'four' | 'draw' | 'forfeit';
  // 이어진 돌(4개 이상)의 좌표. 무승부·몰수는 []
  line: SamokCell[];
}

export const SAMOK_ROWS = 6;
export const SAMOK_COLS = 7;

// 셸 상수. games.ts 의 samok 항목과 같은 값이다.
export const SAMOK_WS_PATH = '/ws/samok';
export const SAMOK_LOG_PREFIX = '[Samok] WebSocket';
// sessionStorage 키. 값을 바꾸면 기존 재접속 세션이 끊기므로 불변으로 둔다.
export const SAMOK_SESSION_KEY = 'sm_session_id';
