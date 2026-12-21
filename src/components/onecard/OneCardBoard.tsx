import { useEffect, useState } from 'react';
import type {
  OCCard,
  OCEvent,
  OCGameState,
  OCLastAction,
  OCSuit,
} from '../../types/onecard';
import {
  OC_JOKER_BLACK,
  OC_JOKER_COLOR,
  OC_SUITS,
  OC_SUIT_NAME,
  OC_SUIT_SYMBOL,
  ocCardEffect,
  ocCardLabel,
  ocCardRank,
  ocCardSuit,
  ocCardSymbol,
  ocIsJoker,
  ocIsRedSuit,
  ocIsSuit,
  ocNeedsSuit,
  ocRankLabel,
} from '../../types/onecard';
import type { OCToast } from '../../hooks/useOneCardGameState';
import './OneCardBoard.css';

interface OneCardBoardProps {
  game: OCGameState;
  toasts: OCToast[];
  // suit 는 7 을 낼 때만 넘긴다
  onPlay: (card: OCCard, suit?: OCSuit) => void;
  onDraw: () => void;
}

type NameOf = (seat?: number) => string;

// 이벤트 피드 문구 — 서버 message 우선, 없으면 kind 로 조립
function toastText(event: OCEvent, nameOf: NameOf): string {
  // 내고 받는 일은 상태 줄 아래의 마지막 행동 한 줄에 남는다. 매 차례 알림까지 띄우면 참가자 목록을 계속 가린다
  if (event.kind === 'played' || event.kind === 'drew' || event.kind === 'suit_changed') return '';
  if (event.message) return event.message;
  const name = event.name ?? nameOf(event.seat);

  switch (event.kind) {
    case 'joined':
      return `${name}님이 입장했습니다`;
    case 'left':
      return `${name}님이 나갔습니다`;
    case 'started':
      return '게임이 시작되었습니다';
    case 'skipped':
      return '다음 차례를 건너뜁니다';
    case 'reversed':
      return '차례 방향이 바뀌었습니다';
    case 'again':
      return `${name}님이 한 번 더 합니다`;
    case 'one_card':
      return `${name}님 원카드`;
    case 'reshuffled':
      return '버린 더미를 섞어 덱을 만들었습니다';
    case 'bot_takeover':
      return `${name}님 자리를 봇이 이어받습니다`;
    case 'game_over':
      return '게임이 종료되었습니다';
    default:
      return '';
  }
}

// 마지막 행동 한 줄 — 스냅샷의 lastAction 을 글로 옮긴다
function lastActionText(action: OCLastAction, nameOf: NameOf): string {
  const name = nameOf(action.seat);
  if (action.kind === 'play') {
    if (!action.card) return `${name}님이 카드를 냈습니다`;
    const played = `${name}님이 ${ocCardLabel(action.card)} 카드를 냈습니다`;
    return ocNeedsSuit(action.card) && action.suit && ocIsSuit(action.suit)
      ? `${played}. 무늬는 ${OC_SUIT_NAME[action.suit]}입니다`
      : played;
  }
  const count = action.count ?? 1;
  return action.kind === 'penalty'
    ? `${name}님이 공격으로 ${count}장을 받았습니다`
    : `${name}님이 ${count}장을 받았습니다`;
}

// 카드 한 장 — 무늬 카드는 흰 종이에 무늬·숫자(왼쪽 위)와 효과(왼쪽 아래),
// 조커는 면 전체가 색이고 "조커"라고 적는다. 색은 OneCardApp.css 의 .oc-card.* 가 정한다.
function OCCardFace({
  code,
  size,
  dimmed,
  selected,
  onClick,
}: {
  code: OCCard;
  size: 'hand' | 'table';
  dimmed?: boolean;
  selected?: boolean;
  // 있으면 누를 수 있는 카드(버튼)로 그린다
  onClick?: () => void;
}) {
  const joker = ocIsJoker(code);
  const effect = ocCardEffect(code);
  const classes = [
    'play-card',
    'oc-card',
    `size-${size}`,
    code === OC_JOKER_BLACK ? 'joker-black' : '',
    code === OC_JOKER_COLOR ? 'joker-color' : '',
    joker ? '' : 'paper',
    !joker && ocIsRedSuit(ocCardSuit(code)) ? 'red' : '',
    dimmed ? 'dimmed' : '',
    selected ? 'selected' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const label = `${ocCardLabel(code)} 카드${effect ? `, ${effect}` : ''}`;

  const body = (
    <>
      {joker ? (
        <span className="play-card-name">조커</span>
      ) : (
        <span className="play-card-index oc-card-index">
          <span className="oc-suit-glyph">{ocCardSymbol(code)}</span>
          {ocRankLabel(ocCardRank(code)) || '?'}
        </span>
      )}
      {effect && <span className="play-card-note">{effect}</span>}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={classes}
        onClick={onClick}
        aria-pressed={selected}
        aria-label={label}
      >
        {body}
      </button>
    );
  }
  return (
    <div className={classes} role="img" aria-label={label}>
      {body}
    </div>
  );
}

export function OneCardBoard({ game, toasts, onPlay, onDraw }: OneCardBoardProps) {
  // 서버 회귀로 nil 슬라이스/필드가 와도 죽지 않게 방어한다
  const players = [...(game.players ?? [])].sort((a, b) => a.seat - b.seat);
  const hand = game.yourHand ?? [];
  const playable = game.playable ?? [];
  const pendingDraw = Math.max(0, game.pendingDraw ?? 0);

  // 관전자(yourSeat -1)는 손패·조작부 없이 판만 본다
  const isSpectator = game.yourSeat < 0;
  const myTurn = !isSpectator && game.currentSeat === game.yourSeat;

  const nameOf: NameOf = (seat) =>
    players.find((p) => p.seat === seat)?.name ?? '?';

  // ----- 로컬 선택·연타 잠금 -----
  // 둘 다 "어느 스냅샷에서 눌렀는지"와 함께 기억한다. 차례·맨 위 카드·장수가
  // 바뀌면 ctx 가 달라져 선택과 잠금이 저절로 풀린다.
  const ctx = [
    game.currentSeat,
    game.top,
    game.activeSuit,
    pendingDraw,
    game.deckLeft,
    hand.length,
  ].join('|');
  const [lockedCtx, setLockedCtx] = useState<string | null>(null);
  const [sevenPick, setSevenPick] = useState<{ card: OCCard; ctx: string } | null>(
    null,
  );
  const submitted = lockedCtx === ctx;

  const lockSubmit = () => {
    setLockedCtx(ctx);
    // 서버가 거부(oc_error)해도 잠깐 뒤 풀려 재시도할 수 있다.
    // 진짜 상태는 다음 스냅샷이 결정한다
    window.setTimeout(() => {
      setLockedCtx((prev) => (prev === ctx ? null : prev));
    }, 2000);
  };

  // 무늬를 고르는 중인 7 (없으면 null)
  const pickingCard =
    myTurn &&
    sevenPick !== null &&
    sevenPick.ctx === ctx &&
    playable.includes(sevenPick.card)
      ? sevenPick.card
      : null;

  const handleCardTap = (code: OCCard) => {
    if (!myTurn || submitted || !playable.includes(code)) return;
    if (ocNeedsSuit(code)) {
      // 7 은 무늬를 고른 뒤에 낸다. 같은 7 을 다시 누르면 접는다
      setSevenPick(pickingCard === code ? null : { card: code, ctx });
      return;
    }
    setSevenPick(null);
    lockSubmit();
    onPlay(code);
  };

  const handleSuitTap = (suit: OCSuit) => {
    if (pickingCard === null || submitted) return;
    lockSubmit();
    onPlay(pickingCard, suit);
    setSevenPick(null);
  };

  const handleDraw = () => {
    if (!myTurn || submitted) return;
    setSevenPick(null);
    lockSubmit();
    onDraw();
  };

  // ----- 차례 마감 카운트다운 (서버 endsAt 기준, 탭 복귀 시 재동기화) -----
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (game.endsAt <= 0) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    const sync = () => setNow(Date.now());
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [game.endsAt]);
  const remaining = game.endsAt > 0 ? Math.max(0, game.endsAt - now) : 0;
  const remainSec = Math.ceil(remaining / 1000);
  const urgent = game.endsAt > 0 && remaining < 6000;

  // ----- 상단 상태 줄 -----
  const statusTitle = myTurn
    ? '내 차례입니다'
    : `${nameOf(game.currentSeat)}님의 차례입니다`;

  // 마지막 행동 한 줄 — 알림이 지나간 뒤에도 남는다
  const lastLine = game.lastAction ? lastActionText(game.lastAction, nameOf) : '';

  // 내 차례에 지금 할 일 한 문장 — 손패 머리 줄 오른쪽에 둔다
  const turnHint = (() => {
    if (!myTurn) return '';
    if (pickingCard !== null) return '바꿀 무늬를 고르세요';
    if (pendingDraw > 0) {
      return playable.length > 0
        ? `공격 카드로 막거나 ${pendingDraw}장을 받으세요`
        : `막을 카드가 없어 ${pendingDraw}장을 받아야 합니다`;
    }
    return playable.length > 0
      ? '낼 카드를 누르거나 카드를 받으세요'
      : '낼 카드가 없어 카드를 받아야 합니다';
  })();

  const activeSuit =
    game.activeSuit && ocIsSuit(game.activeSuit) ? game.activeSuit : null;
  const clockwise = game.direction !== -1;

  return (
    <div className={`oc-board ${isSpectator ? 'spectating' : ''}`}>
      {/* 이벤트 피드 — 위치와 줄 수는 공용 규칙(ui.css)이 정한다 */}
      <div className="oc-feed">
        {toasts.map((toast) => {
          const text = toastText(toast.event, nameOf);
          return text ? (
            <div key={toast.id} className="oc-feed-line">
              {text}
            </div>
          ) : null;
        })}
      </div>

      {/* ---------- 상단 상태 줄: 누구 차례 · 남은 시간 ---------- */}
      <div className="oc-status">
        <span className="oc-status-title">
          {statusTitle}
          {game.endsAt > 0 && (
            <span className={`oc-deadline ${urgent ? 'urgent' : ''}`}>
              {remainSec}초
            </span>
          )}
        </span>
        {/* 비어 있어도 한 줄 자리를 지켜 아래 내용이 밀리지 않게 한다 */}
        <span className="oc-status-sub">{lastLine}</span>
      </div>

      {/* ---------- 참가자 (좌석 순) ---------- */}
      <div className="oc-seats">
        <div className="oc-seats-head">
          <span>참가자 {players.length}명</span>
          <span
            title={
              clockwise
                ? '차례는 아래쪽으로 넘어갑니다'
                : '차례는 위쪽으로 넘어갑니다'
            }
          >
            차례 방향 {clockwise ? '↓' : '↑'}
          </span>
        </div>
        {players.map((p) => {
          const isMe = p.seat === game.yourSeat;
          const offline = !p.connected && !p.bot;
          return (
            <div
              key={p.seat}
              className={`oc-seat ${p.seat === game.currentSeat ? 'turn' : ''}`}
            >
              <span className="oc-seat-name">
                <span className="oc-seat-name-text">
                  {p.name}
                  {isMe && ' (나)'}
                </span>
                {p.seat === game.hostSeat && <span className="ui-tag">호스트</span>}
                {p.bot && <span className="ui-tag">봇</span>}
                {offline && <span className="ui-tag">끊김</span>}
                {p.handCount === 1 && <span className="ui-tag">원카드</span>}
              </span>
              <span className="oc-seat-hand">{p.handCount}장</span>
            </div>
          );
        })}
      </div>

      {/* ---------- 가운데: 덱 · 맨 위 카드 · 지금 무늬 ---------- */}
      <div className="oc-table">
        <div className="oc-pile">
          <div
            className="play-card back oc-card size-table"
            role="img"
            aria-label="덱"
          />
          <span className="oc-pile-note">덱 {Math.max(0, game.deckLeft)}장</span>
        </div>

        <div className="oc-pile">
          {game.top ? (
            <OCCardFace code={game.top} size="table" />
          ) : (
            <div className="oc-top-empty">없음</div>
          )}
          <span className="oc-pile-note">맨 위 카드</span>
        </div>

        <dl className="oc-table-info">
          <div className="oc-info-item">
            <dt>지금 무늬</dt>
            <dd className={ocIsRedSuit(activeSuit) ? 'red' : ''}>
              {activeSuit ? (
                <>
                  <span className="oc-suit-glyph">{OC_SUIT_SYMBOL[activeSuit]}</span>{' '}
                  {OC_SUIT_NAME[activeSuit]}
                </>
              ) : (
                '아무 무늬'
              )}
            </dd>
          </div>
          {pendingDraw > 0 && (
            <div className="oc-info-item">
              <dt>받을 카드</dt>
              <dd>{pendingDraw}장</dd>
            </div>
          )}
        </dl>
      </div>

      {/* ---------- 내 손패 + 조작부 ---------- */}
      {isSpectator ? (
        <p className="oc-note big">관전 중입니다. 손패는 보이지 않습니다.</p>
      ) : (
        <div className="oc-hand">
          <div className="oc-hand-head">
            <span className="oc-hand-title">
              내 손패 {hand.length}장
              {hand.length === 1 && <span className="ui-tag">원카드</span>}
            </span>
            {turnHint && <span className="oc-hand-hint">{turnHint}</span>}
          </div>

          {hand.length > 0 ? (
            <div className="oc-hand-grid">
              {hand.map((code) => {
                const canPlay = myTurn && playable.includes(code);
                return (
                  <OCCardFace
                    key={code}
                    code={code}
                    size="hand"
                    // 내 차례에만 낼 수 없는 카드를 흐리게 한다
                    dimmed={myTurn && !canPlay}
                    selected={pickingCard === code}
                    onClick={canPlay ? () => handleCardTap(code) : undefined}
                  />
                );
              })}
            </div>
          ) : (
            <p className="oc-note">손패가 없습니다</p>
          )}

          {pickingCard !== null ? (
            <div className="oc-suit-pick" role="group" aria-label="바꿀 무늬 선택">
              <div className="oc-suit-grid">
                {OC_SUITS.map((suit) => (
                  <button
                    key={suit}
                    type="button"
                    className={`oc-suit-button ${ocIsRedSuit(suit) ? 'red' : ''}`}
                    onClick={() => handleSuitTap(suit)}
                    disabled={submitted}
                  >
                    <span className="oc-suit-glyph">{OC_SUIT_SYMBOL[suit]}</span>
                    <span className="oc-suit-name">{OC_SUIT_NAME[suit]}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="oc-cancel-button"
                onClick={() => setSevenPick(null)}
              >
                취소
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="oc-draw-button"
              onClick={handleDraw}
              disabled={!myTurn || submitted}
            >
              {pendingDraw > 0 ? `${pendingDraw}장 받기` : '카드 받기'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
