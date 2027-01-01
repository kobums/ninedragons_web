// 리버시 메시지·상태 타입

export type ReversiColor = 'black' | 'white';

// 칸 상태 (0 빈칸, 1 흑, 2 백)
export type ReversiStone = 0 | 1 | 2;

export type ReversiMessageType =
  // 클라 → 서버
  | 'rv_join_game'
  | 'rv_rejoin_game'
  | 'rv_move'
  | 'rv_rematch'
  // 서버 → 클라
  | 'rv_player_joined'
  | 'rv_waiting_player'
  | 'rv_game_state'
  | 'rv_event'
  | 'rv_game_over'
  | 'rv_rematch_offer'
  | 'rv_rematch_status'
  | 'rv_opponent_disconnected'
  | 'rv_opponent_reconnected'
  | 'rv_session_expired'
  | 'rv_error';

export interface ReversiMessage {
  type: ReversiMessageType;
  payload?: unknown;
}

export interface ReversiCell {
  row: number;
  col: number;
}

// 완전 공개 정보 게임. yourColor 외에는 양쪽이 같은 스냅샷을 받는다.
export interface ReversiGameState {
  gameId: string;
  phase: 'play' | 'game_over';
  yourColor: ReversiColor;
  // 지금 둘 색
  currentColor: ReversiColor;
  blackName: string;
  whiteName: string;
  // 8×8, 항상 가득 채워져 온다. board[row][col], row 0 이 위, col 0 이 왼쪽
  board: ReversiStone[][];
  // 판 위 돌 수
  blackCount: number;
  whiteCount: number;
  // currentColor 가 둘 수 있는 칸. 양쪽에 같은 값이 오므로 내 차례일 때만 화면에 표시한다
  legalMoves: ReversiCell[];
  // 직전에 놓인 칸
  lastMove: ReversiCell | null;
  // 직전 수로 뒤집힌 칸
  lastFlipped: ReversiCell[];
  // 놓인 수 (패스 제외)
  moveCount: number;
  opponentConnected: boolean;
}

export interface ReversiEvent {
  kind: 'joined' | 'placed' | 'passed' | 'game_over';
  // passed 는 패스한 색
  seat?: ReversiColor;
  name: string;
  message: string;
}

export interface ReversiGameOver {
  // 무승부는 빈 문자열
  winner: ReversiColor | '';
  winnerName: string;
  reason: 'count' | 'draw' | 'forfeit';
  blackCount: number;
  whiteCount: number;
}

export const REVERSI_BOARD_SIZE = 8;
