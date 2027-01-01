// 체커(영미식) 메시지·상태 타입

export type CheckersColor = 'black' | 'white';

// 칸 값 (0 빈칸, 1 흑 말, 2 백 말, 3 흑 킹, 4 백 킹)
export type CheckersPiece = 0 | 1 | 2 | 3 | 4;

export type CheckersMessageType =
  // 클라 → 서버
  | 'ck_join_game'
  | 'ck_rejoin_game'
  | 'ck_move'
  | 'ck_rematch'
  // 서버 → 클라
  | 'ck_player_joined'
  | 'ck_waiting_player'
  | 'ck_game_state'
  | 'ck_event'
  | 'ck_game_over'
  | 'ck_rematch_offer'
  | 'ck_rematch_status'
  | 'ck_opponent_disconnected'
  | 'ck_opponent_reconnected'
  | 'ck_session_expired'
  | 'ck_error';

export interface CheckersMessage {
  type: CheckersMessageType;
  payload?: unknown;
}

// 좌표는 언제나 회전하지 않은 절대 좌표다 (row 0 이 위, col 0 이 왼쪽)
export interface CheckersCell {
  row: number;
  col: number;
}

// 완전한 수 하나. 일반 이동은 path 길이 1, captures 는 [].
// 연속 잡기는 path 에 착지 칸이 순서대로, captures 에 잡히는 칸이 같은 순서로 온다.
export interface CheckersMove {
  from: CheckersCell;
  path: CheckersCell[];
  captures: CheckersCell[];
}

// ck_move 로 보내는 모양
export interface CheckersMovePayload {
  from: CheckersCell;
  path: CheckersCell[];
}

// 공개 정보 게임이라 yourColor 외에는 양쪽이 같은 스냅샷을 받는다
export interface CheckersGameState {
  gameId: string;
  phase: 'play' | 'game_over';
  yourColor: CheckersColor;
  currentColor: CheckersColor;
  blackName: string;
  whiteName: string;
  // 항상 8×8
  board: CheckersPiece[][];
  // 남은 말 수 (킹 포함)
  blackCount: number;
  whiteCount: number;
  // currentColor 가 둘 수 있는 완전한 수 전부. 항상 배열
  legalMoves: CheckersMove[];
  // 이번 차례에 잡기가 강제인지
  mustCapture: boolean;
  lastMove: CheckersMove | null;
  // 지금까지 둔 수 (양쪽 합)
  moveCount: number;
  // 잡기·말 이동 없이 지난 수
  quietMoves: number;
  // 무승부가 되는 quietMoves (80)
  drawAt: number;
  opponentConnected: boolean;
}

export interface CheckersEvent {
  kind: 'joined' | 'moved' | 'captured' | 'crowned' | 'game_over';
  seat?: CheckersColor;
  name: string;
  message: string;
}

export interface CheckersGameOver {
  // 무승부는 빈 문자열
  winner: CheckersColor | '';
  winnerName: string;
  reason: 'capture_all' | 'no_moves' | 'draw' | 'forfeit';
  blackCount: number;
  whiteCount: number;
}

export const CHECKERS_BOARD_SIZE = 8;
