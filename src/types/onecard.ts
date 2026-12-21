// 원카드 메시지·상태 타입 — 와이어 계약(spec-onecard.md)과 1:1 대응.
// 메시지 타입명·payload 필드명은 백엔드와 공유하므로 변경 금지.
//
// 은닉 규칙: yourHand 는 본인 스냅샷에만 실리고 타인·관전자에게는 키 자체가
// 없다. 덱 내용은 어디에도 오지 않는다. 종료 뒤에는 result.ranking 으로
// 모두의 남은 손패가 공개된다.

// 무늬 — 스페이드, 하트, 다이아, 클로버
export type OCSuit = 'S' | 'H' | 'D' | 'C';

// 카드 코드 — "S1"…"S13", "H1"…, "D1"…, "C1"…(1=A, 11=J, 12=Q, 13=K),
// 흑백 조커 "JB", 컬러 조커 "JC". 서버가 보내는 문자열을 그대로 쓴다.
export type OCCard = string;

export type OCPhase = 'waiting' | 'turn' | 'game_over';

export type OCMessageType =
  // 클라 → 서버
  | 'oc_join_game'
  | 'oc_fill_bots'
  | 'oc_start'
  | 'oc_rejoin'
  | 'oc_play'
  | 'oc_draw'
  | 'oc_react'
  // 서버 → 클라
  | 'oc_player_joined'
  | 'oc_spectate_joined'
  | 'oc_game_state'
  | 'oc_event'
  | 'oc_game_over'
  | 'oc_player_disconnected'
  | 'oc_player_reconnected'
  | 'oc_session_expired'
  | 'oc_error';

export interface OCMessage {
  type: OCMessageType;
  payload?: unknown;
}

// oc_play payload — suit 는 7 을 낼 때만 싣는다
export interface OCPlayPayload {
  card: OCCard;
  suit?: OCSuit;
}

// 좌석 뷰 — 손패 "수"만 공개. 내용은 본인 yourHand 에만 있다.
export interface OCPlayerView {
  seat: number;
  name: string;
  connected: boolean;
  bot: boolean;
  handCount: number;
}

// 마지막 행동 — play 는 card(7 이면 suit 도), draw·penalty 는 count 가 온다
export interface OCLastAction {
  seat: number;
  kind: 'play' | 'draw' | 'penalty';
  card?: OCCard;
  count?: number;
  suit?: string;
}

// 순위 한 줄 — 남은 장수 오름차순, 같으면 좌석 순. 남은 손패가 공개된다.
export interface OCRankingEntry {
  seat: number;
  name: string;
  handCount: number;
  hand: OCCard[];
}

export interface OCResult {
  winnerSeat: number;
  ranking: OCRankingEntry[];
}

// 서버가 상태 변경마다 보내는 개인화 전체 스냅샷
export interface OCGameState {
  gameId: string;
  // 사설 방 코드 (공용 로비는 '' 또는 생략)
  roomCode?: string;
  phase: OCPhase;
  hostSeat: number;
  // 관전자는 -1
  yourSeat: number;
  // 관전자 수 (생략 가능)
  spectators?: number;
  // 차례 마감 시각 (unixMillis, 없으면 0)
  endsAt: number;
  currentSeat: number;
  players?: OCPlayerView[];
  // 차례 방향 — 1 이면 좌석 번호가 커지는 쪽(시계 방향), -1 이면 반대
  direction: 1 | -1;
  deckLeft: number;
  // 버린 더미 맨 위 카드 코드. 시작 전은 ''
  top: OCCard;
  // 지금 맞춰야 하는 무늬. '' 이면 아무 카드나 낼 수 있다
  activeSuit: OCSuit | '';
  // 받을 카드 수 (없으면 0)
  pendingDraw: number;
  // 본인 손패 — 타인·관전자에게는 키 자체가 없다.
  // 서버가 무늬 S,H,D,C 순, 숫자 오름차순, 조커 맨 뒤로 정렬해 준다.
  yourHand?: OCCard[];
  // 내 차례일 때 낼 수 있는 카드 코드. 그 외에는 []
  playable: OCCard[];
  lastAction?: OCLastAction | null;
  // 종료 뒤에만
  result?: OCResult | null;
}

// 이벤트 kind 는 서버가 추가할 수 있어 열린 문자열로 둔다.
// joined · started · played · drew · penalty · skipped · reversed · again ·
// suit_changed · one_card · reshuffled · bot_takeover · game_over
export interface OCEvent {
  kind: string;
  seat?: number;
  name?: string;
  message?: string;
}

// oc_game_over 페이로드 — 종료 화면은 마지막 스냅샷과 이 페이로드를 함께 본다
export interface OCGameOverPayload {
  winnerSeat?: number;
  winnerName?: string;
  ranking?: OCRankingEntry[];
}

// sessionStorage 키 — 값을 바꾸면 기존 재접속 세션이 끊기므로 불변
export const OC_SESSION_KEY = 'oc_session_id';

export const OC_MIN_PLAYERS = 2;
export const OC_MAX_PLAYERS = 6;
// oc_fill_bots 는 4인까지 채우고 즉시 시작한다
export const OC_BOT_FILL_TARGET = 4;

// ---------- 카드 코드 해석 ----------
// 화면(판·종료 화면)이 함께 쓴다. 낼 수 있는지는 서버의 playable 로만 판단하고
// 여기서는 글자로 옮기는 일만 한다.

export const OC_SUITS: readonly OCSuit[] = ['S', 'H', 'D', 'C'];

export const OC_SUIT_SYMBOL: Record<OCSuit, string> = {
  S: '♠',
  H: '♥',
  D: '♦',
  C: '♣',
};

export const OC_SUIT_NAME: Record<OCSuit, string> = {
  S: '스페이드',
  H: '하트',
  D: '다이아',
  C: '클로버',
};

export const ocIsSuit = (value: string): value is OCSuit =>
  value === 'S' || value === 'H' || value === 'D' || value === 'C';

// 하트·다이아는 빨강 글자로 쓴다
export const ocIsRedSuit = (suit: OCSuit | null): boolean =>
  suit === 'H' || suit === 'D';

export const OC_JOKER_BLACK = 'JB';
export const OC_JOKER_COLOR = 'JC';

export const ocIsJoker = (code: string): boolean =>
  code === OC_JOKER_BLACK || code === OC_JOKER_COLOR;

// 무늬 — 조커와 모르는 코드는 null
export const ocCardSuit = (code: string): OCSuit | null => {
  if (ocIsJoker(code)) return null;
  const head = code.charAt(0);
  return ocIsSuit(head) ? head : null;
};

// 숫자 1~13 (1=A, 11=J, 12=Q, 13=K) — 조커와 모르는 코드는 0
export const ocCardRank = (code: string): number => {
  if (ocCardSuit(code) === null) return 0;
  const rank = Number(code.slice(1));
  return Number.isInteger(rank) && rank >= 1 && rank <= 13 ? rank : 0;
};

// 카드 왼쪽 위에 쓰는 숫자 글자 — A, 2~10, J, Q, K
export const ocRankLabel = (rank: number): string => {
  if (rank === 1) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return rank >= 2 && rank <= 10 ? String(rank) : '';
};

// 무늬 기호 — 조커와 모르는 코드는 ''
export const ocCardSymbol = (code: string): string => {
  const suit = ocCardSuit(code);
  return suit ? OC_SUIT_SYMBOL[suit] : '';
};

// 문장·작은 칸에 쓰는 표시 글자 — "♥7", "♠A", "흑백 조커", "컬러 조커"
export const ocCardLabel = (code: string): string => {
  if (code === OC_JOKER_BLACK) return '흑백 조커';
  if (code === OC_JOKER_COLOR) return '컬러 조커';
  const rank = ocRankLabel(ocCardRank(code));
  return rank ? `${ocCardSymbol(code)}${rank}` : '카드';
};

// 카드 왼쪽 아래에 쓰는 효과 글자 — 효과 없는 카드는 ''
export const ocCardEffect = (code: string): string => {
  if (code === OC_JOKER_BLACK) return '5장 공격';
  if (code === OC_JOKER_COLOR) return '7장 공격';
  switch (ocCardRank(code)) {
    case 1:
      return '3장 공격';
    case 2:
      return '2장 공격';
    case 7:
      return '무늬 바꾸기';
    case 11:
      return '점프';
    case 12:
      return '방향 반대';
    case 13:
      return '한 번 더';
    default:
      return '';
  }
};

// 낼 때 무늬를 함께 골라야 하는 카드 (7)
export const ocNeedsSuit = (code: string): boolean => ocCardRank(code) === 7;
