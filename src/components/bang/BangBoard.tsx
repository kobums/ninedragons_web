import { useEffect, useState } from 'react';
import type {
  BGCard,
  BGCardInfo,
  BGEvent,
  BGGameState,
  BGPlayContext,
  BGPlayPayload,
  BGPlayerView,
  BGShootContext,
  BGTargetCheck,
} from '../../types/bang';
import {
  BG_COLOR_LABEL,
  BG_PANIC_RANGE,
  bgBangCheck,
  bgCardFace,
  bgCardInfo,
  bgCardLabel,
  bgCardName,
  bgDiscardNeed,
  bgDistanceLabel,
  bgMustRespond,
  bgPendingDemand,
  bgPendingTitle,
  bgPlayCheck,
  bgRoleName,
  bgSuitIsRed,
  bgTargetCheck,
  bgUnlimitedBang,
  bgWeaponName,
  bgWeaponRange,
} from '../../types/bang';
import type { BGToast } from '../../hooks/useBangGameState';
import './BangBoard.css';

interface BangBoardProps {
  game: BGGameState;
  toasts: BGToast[];
  onPlay: (payload: BGPlayPayload) => void;
  // index 생략 = 포기
  onRespond: (index?: number) => void;
  onPick: (index: number) => void;
  onDiscard: (indexes: number[]) => void;
  onEndTurn: () => void;
}

// ---------- 카드 한 장 ----------
// 면 전체가 종류 색이다 (갈색 = 즉시 사용, 남색 = 장비). 이름은 왼쪽 위에 둔다.
// 무늬(♠♥♦♣)와 숫자는 술통·감옥·다이너마이트의 "뒤집기" 판정에 쓰이므로
// 어느 화면에서도 지우지 않는다 (안 보이면 게임이 안 된다).
// 낼 수 있는지 알리는 문구(reason)는 카드 아래에 적는다. 낼 수 없는 카드는
// 통째로 흐려지므로 사유를 카드 안에 두면 같이 안 보인다.
function BangCardTile({
  card,
  reason,
  ok,
  selected = false,
  actionable = false,
  onTap,
}: {
  card: BGCard;
  reason?: string;
  ok?: boolean;
  selected?: boolean;
  actionable?: boolean;
  onTap?: () => void;
}) {
  const info = bgCardInfo(card.kind);

  const className = [
    'play-card',
    'bg-card',
    `c-${info.color}`,
    ok === false ? 'dimmed' : '',
    selected ? 'selected' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const face = (
    <>
      <span className="play-card-name">{info.name}</span>
      <span className="bg-card-foot">
        {info.color === 'blue' && (
          <span className="play-card-note">
            <span>{BG_COLOR_LABEL.blue}</span>
            {info.range !== undefined && <span>사거리 {info.range}</span>}
          </span>
        )}
        <span className="bg-card-face">{bgCardFace(card)}</span>
      </span>
    </>
  );

  const label = `${bgCardLabel(card)}${reason ? ` · ${reason}` : ''}`;

  return (
    <div className="bg-card-cell">
      {actionable && onTap ? (
        <button
          type="button"
          className={className}
          onClick={onTap}
          disabled={ok === false}
          aria-label={label}
          title={label}
        >
          {face}
        </button>
      ) : (
        <div className={className} title={label}>
          {face}
        </div>
      )}
      {reason && <span className="bg-card-reason">{reason}</span>}
    </div>
  );
}

// 남의 손패 — 뒷면. 캣 벌로우·강탈!은 보이지 않는 카드를 지목한다.
function BangCardBack({
  index,
  selected,
  onTap,
}: {
  index: number;
  selected: boolean;
  onTap: () => void;
}) {
  return (
    <button
      type="button"
      className={`play-card back bg-card ${selected ? 'selected' : ''}`}
      onClick={onTap}
      aria-label={`손패 ${index + 1}번째 카드 (뒷면)`}
    >
      <span className="play-card-name">손패 {index + 1}</span>
    </button>
  );
}

// 앞에 깔린 장비 — 작은 카드. 이름 + 무늬·숫자 한 줄.
function BangMiniCard({ card }: { card: BGCard }) {
  return (
    <span
      className={`play-card mini bg-mini-card c-${bgCardInfo(card.kind).color}`}
      title={bgCardLabel(card)}
    >
      {bgCardName(card.kind)}
      <span className="bg-mini-face">{bgCardFace(card)}</span>
    </span>
  );
}

// 체력 — 남은 만큼 채운 점, 잃은 만큼 빈 점 + 숫자
function BangHearts({ hp, maxHp }: { hp: number; maxHp: number }) {
  const total = Math.max(0, Math.min(maxHp, 8));
  return (
    <span
      className="bg-hearts"
      role="img"
      aria-label={`체력 ${hp} / ${maxHp}`}
      title={`체력 ${hp} / ${maxHp}`}
    >
      {Array.from({ length: total }).map((_, i) => (
        <span key={i} className={`bg-heart ${i < hp ? 'on' : 'off'}`} />
      ))}
      <span className="bg-hearts-num">
        {hp}/{maxHp}
      </span>
    </span>
  );
}

// 이벤트 토스트 문구 — 서버 message 우선, 없으면 kind 로 조립
function toastText(event: BGEvent, game: BGGameState): string {
  if (event.message) return event.message;
  const name = (seat?: number) =>
    (game.players ?? []).find((p) => p.seat === seat)?.name ??
    event.name ??
    '?';

  switch (event.kind) {
    case 'joined':
      return `${name(event.seat)}님이 입장했습니다`;
    case 'left':
      return `${name(event.seat)}님이 나갔습니다`;
    case 'started':
      return '게임이 시작되었습니다';
    case 'turn':
      return `${name(event.seat)}님 차례입니다`;
    case 'draw':
      return `${name(event.seat)}님이 카드를 뽑았습니다`;
    case 'flip':
      return '덱을 뒤집었습니다';
    case 'dynamite':
      return '다이너마이트가 터졌습니다';
    case 'jail':
      return '감옥 판정을 했습니다';
    case 'bang':
      return `${name(event.seat)}님이 뱅!을 쐈습니다`;
    case 'miss':
      return '빗나감!으로 막았습니다';
    case 'barrel':
      return '술통으로 피했습니다';
    case 'hit':
      return `${name(event.seat)}님이 체력을 잃었습니다`;
    case 'heal':
      return `${name(event.seat)}님이 체력을 회복했습니다`;
    case 'duel':
      return '결투가 벌어졌습니다';
    case 'gatling':
      return '기관총을 썼습니다';
    case 'indians':
      return '인디언!을 썼습니다';
    case 'store':
      return '잡화점이 열렸습니다';
    case 'eliminated':
      return `${name(event.seat)}님이 탈락했습니다`;
    case 'reward':
      return '무법자를 잡아 카드 3장을 뽑습니다';
    case 'penalty':
      return '보안관이 부관을 쏴 손패와 장비를 모두 버립니다';
    case 'discard':
      return `${name(event.seat)}님이 손패를 줄였습니다`;
    case 'auto_action':
      return '시간이 지나 자동으로 행동했습니다';
    case 'bot_takeover':
      return `${name(event.seat)}님 자리를 봇이 이어받습니다`;
    case 'game_over':
      return '게임이 종료되었습니다';
    // react 등 토스트로 쓰지 않는 이벤트 — 훅에서 걸러지지만 방어
    default:
      return '';
  }
}

export function BangBoard({
  game,
  toasts,
  onPlay,
  onRespond,
  onPick,
  onDiscard,
  onEndTurn,
}: BangBoardProps) {
  // ---------- 로컬 선택 ----------
  const [selectedHand, setSelectedHand] = useState<number | null>(null);
  const [targetSeat, setTargetSeat] = useState<number | null>(null);
  const [targetCardIndex, setTargetCardIndex] = useState<number | null>(null);
  const [discardSel, setDiscardSel] = useState<number[]>([]);
  // 제출 직후 ~ 다음 스냅샷 사이의 연타 방지.
  // 서버가 거부(bg_error)해도 잠깐 뒤 풀려 재시도할 수 있다 —
  // 진짜 진행 여부는 스냅샷(phase·currentSeat·pending)이 결정한다.
  const [submitted, setSubmitted] = useState(false);
  // 이번 차례에 뱅!을 썼는지. 서버가 yourBangUsed 를 주면 그 값을 쓰고,
  // 없으면 여기서 추적한다 (한 차례 1장 제한 안내용).
  const [localBangUsed, setLocalBangUsed] = useState(false);

  const players = game.players ?? [];
  const me = players.find((p) => p.seat === game.yourSeat);
  // 관전자(yourSeat -1)·탈락자는 행동 UI 전부 숨김
  const isSpectator = game.yourSeat < 0 || !me;
  const iAmAlive = !isSpectator && !!me?.alive;
  const isDead = !isSpectator && !me?.alive;

  const myHand = game.yourHand ?? [];
  const myEquip = me?.equipment ?? [];
  const storeCards = game.storeCards ?? [];
  const pending = game.pending ?? null;
  const myHp = me?.hp ?? 0;
  const myMaxHp = me?.maxHp ?? 0;
  const myRange = bgWeaponRange(myEquip);
  const unlimited = bgUnlimitedBang(myEquip);
  const bangUsed = game.yourBangUsed ?? localBangUsed;
  const aliveCount = players.filter((p) => p.alive).length;

  const isMyTurn = iAmAlive && game.currentSeat === game.yourSeat;
  const mustRespond = bgMustRespond(
    pending,
    game.phase,
    game.yourSeat,
    iAmAlive,
  );

  // 스냅샷 컨텍스트(phase/currentSeat/pending)가 바뀌면 로컬 선택과 연타
  // 잠금을 리셋한다 — 남아 있던 선택이 다음 상황에 잘못 확정되지 않게.
  const ctxKey = [
    game.phase,
    game.currentSeat,
    pending?.kind ?? '',
    pending?.bySeat ?? -1,
    pending?.targetSeat ?? -1,
    (pending?.passed ?? []).length,
  ].join('|');
  useEffect(() => {
    setSelectedHand(null);
    setTargetSeat(null);
    setTargetCardIndex(null);
    setDiscardSel([]);
    setSubmitted(false);
  }, [ctxKey]);

  // 뱅! 사용 여부는 차례가 끝나면 풀린다 (phase 왕복으로는 리셋하지 않는다)
  useEffect(() => {
    if (!isMyTurn) setLocalBangUsed(false);
  }, [isMyTurn]);

  // 내 손패·체력이 실제로 바뀌면(=서버가 내 행동을 처리했으면) 즉시 잠금 해제.
  // 한 차례에 카드를 여러 장 내는 게임이라 2초씩 묶이면 답답하다.
  const mySig = `${myHand.length}|${myHp}|${myEquip.length}|${game.deckLeft}`;
  useEffect(() => {
    setSubmitted(false);
  }, [mySig]);

  const lockSubmit = () => {
    setSubmitted(true);
    // 스냅샷이 오지 않아도 2초 뒤에는 풀어 재시도할 수 있게 한다
    setTimeout(() => setSubmitted(false), 2000);
  };

  // ---------- 카운트다운 (서버 endsAt 기준, 탭 복귀 시 즉시 재동기화) ----------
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
  const seconds = Math.ceil(remaining / 1000);
  const clock = (ms: number) => {
    const s = Math.ceil(ms / 1000);
    if (s < 60) return `${s}초`;
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  const nameOf = (seat: number) =>
    players.find((p) => p.seat === seat)?.name ?? '?';

  // ---------- 판정 컨텍스트 ----------
  const shootCtx: BGShootContext = {
    mySeat: game.yourSeat,
    range: myRange,
    bangUsed,
    unlimited,
    isMyTurn,
  };
  // "사거리 안에 상대가 있는가" 는 뱅! 사용 여부와 무관하게 센다
  const rangeCtx: BGShootContext = { ...shootCtx, bangUsed: false };

  const hasBangTarget = players.some((p) => bgBangCheck(p, rangeCtx).ok);
  const hasNearTarget = players.some(
    (p) =>
      p.seat !== game.yourSeat &&
      p.alive &&
      (p.distanceFromYou ?? -1) >= 0 &&
      (p.distanceFromYou ?? 99) <= BG_PANIC_RANGE,
  );
  const hasOtherTarget = players.some(
    (p) => p.seat !== game.yourSeat && p.alive,
  );

  const playCtx: BGPlayContext = {
    ...shootCtx,
    hp: myHp,
    maxHp: myMaxHp,
    alivePlayers: aliveCount,
    equipment: myEquip,
    hasBangTarget,
    hasNearTarget,
    hasOtherTarget,
  };

  const canAct = !isSpectator && iAmAlive && !submitted;

  // ---------- 선택된 카드 ----------
  const selectedCard: BGCard | null =
    selectedHand !== null && selectedHand < myHand.length
      ? myHand[selectedHand]
      : null;
  const selectedInfo: BGCardInfo | null = selectedCard
    ? bgCardInfo(selectedCard.kind)
    : null;
  const selectedCheck: BGTargetCheck | null = selectedCard
    ? bgPlayCheck(selectedCard, playCtx)
    : null;
  const needsTarget = selectedInfo !== null && selectedInfo.rule !== 'none';
  const targetPlayer =
    targetSeat === null
      ? null
      : (players.find((p) => p.seat === targetSeat) ?? null);

  // 대상 좌석 판정 — 뱅!은 사거리, 나머지는 카드별 규칙
  const seatCheckFor = (card: BGCard, p: BGPlayerView): BGTargetCheck =>
    card.kind === 'bang'
      ? bgBangCheck(p, shootCtx)
      : bgTargetCheck(card.kind, p, game.yourSeat);

  // ---------- 행동 ----------
  const handlePlay = () => {
    if (!canAct || !selectedCard || selectedHand === null) return;
    if (!selectedCheck?.ok) return;
    if (needsTarget && targetSeat === null) return;
    if (selectedInfo?.needsCard && targetCardIndex === null) return;
    lockSubmit();
    if (selectedCard.kind === 'bang') setLocalBangUsed(true);
    const payload: BGPlayPayload = { index: selectedHand };
    if (needsTarget && targetSeat !== null) payload.targetSeat = targetSeat;
    if (selectedInfo?.needsCard && targetCardIndex !== null) {
      payload.targetCardIndex = targetCardIndex;
    }
    onPlay(payload);
    setSelectedHand(null);
    setTargetSeat(null);
    setTargetCardIndex(null);
  };

  const handleRespond = (index?: number) => {
    if (!canAct || !mustRespond) return;
    lockSubmit();
    onRespond(index);
  };

  const handlePick = (index: number) => {
    if (!canAct || game.phase !== 'store_pick') return;
    if (game.currentSeat !== game.yourSeat) return;
    lockSubmit();
    onPick(index);
  };

  const handleDiscard = () => {
    if (!canAct || game.phase !== 'discard') return;
    lockSubmit();
    onDiscard(discardSel);
  };

  const handleEndTurn = () => {
    if (!canAct || !isMyTurn) return;
    lockSubmit();
    onEndTurn();
  };

  const toggleDiscard = (index: number) => {
    setDiscardSel((prev) =>
      prev.includes(index)
        ? prev.filter((i) => i !== index)
        : [...prev, index],
    );
  };

  // ---------- 지금 할 일 ----------
  const discardNeed = bgDiscardNeed(myHand.length, myHp);
  const myPick = game.phase === 'store_pick' && game.currentSeat === game.yourSeat;
  const myDiscard = game.phase === 'discard' && isMyTurn;
  const myPlay = !isSpectator && !isDead && isMyTurn && game.phase === 'turn';

  // 아직 대응하지 않은 좌석 (대기 안내용)
  const waitingSeats = pending
    ? players
        .filter((p) => {
          if (!p.alive) return false;
          if ((pending.passed ?? []).includes(p.seat)) return false;
          if (pending.targetSeat >= 0) return p.seat === pending.targetSeat;
          return p.seat !== pending.bySeat;
        })
        .map((p) => p.name)
    : [];

  const pendingTitle = pending
    ? bgPendingTitle(
        pending,
        nameOf(pending.bySeat),
        pending.targetSeat >= 0 ? nameOf(pending.targetSeat) : '전원',
      )
    : '';
  const bangState = unlimited ? '무제한' : bangUsed ? '사용함' : '가능';

  // 제목 — 지금 할 일 한 가지, 내 일이 아니면 누구 차례인지
  const statusTitle = (() => {
    if (mustRespond && pending) return '대응하세요';
    if (myPick) return '가져갈 카드를 고르세요';
    if (myDiscard) {
      return discardNeed > 0
        ? `손패를 ${myHp}장까지 줄이세요`
        : '버릴 카드가 없습니다';
    }
    if (isMyTurn && game.phase === 'draw') return '카드를 뽑는 중입니다';
    if (isMyTurn) return '내 차례입니다';
    if (game.phase === 'respond' && pending) return pendingTitle;
    if (game.phase === 'store_pick') {
      return `${nameOf(game.currentSeat)}님이 고르는 중입니다`;
    }
    return `${nameOf(game.currentSeat)}님 차례입니다`;
  })();

  const statusSub = (() => {
    if (mustRespond && pending) return pendingTitle;
    if (myPick) return '';
    if (myDiscard) return `손패 ${myHand.length}장 · 체력 ${myHp}`;
    if (myPlay) return `사거리 ${myRange} · 뱅! ${bangState}`;
    if (game.phase === 'respond' && pending) {
      return waitingSeats.length > 0
        ? `${waitingSeats.join(', ')}님의 대응을 기다리는 중입니다`
        : '처리 중입니다';
    }
    return '';
  })();

  // ---------- 원탁 배치 ----------
  // 내 좌석을 아래쪽(6시)에 두고 좌석 순서대로 시계방향으로 앉힌다.
  const ordered = (() => {
    const sorted = [...players].sort((a, b) => a.seat - b.seat);
    if (sorted.length === 0) return sorted;
    const start = Math.max(
      0,
      sorted.findIndex((p) => p.seat === game.yourSeat),
    );
    return [...sorted.slice(start), ...sorted.slice(0, start)];
  })();

  const seatStyle = (index: number, total: number) => {
    // 화면 좌표는 아래쪽이 +y 라 90°가 6시 방향 = 내 자리
    const angle = Math.PI / 2 + (2 * Math.PI * index) / Math.max(1, total);
    const x = 50 + 37 * Math.cos(angle);
    const y = 50 + 37 * Math.sin(angle);
    return { '--x': `${x}%`, '--y': `${y}%` } as React.CSSProperties;
  };

  const discardTop = game.discardTop ?? null;

  return (
    <div className={`bg-board ${myPlay ? 'with-bar' : ''}`}>
      <div className="bg-toasts">
        {toasts.map((toast) => (
          <div key={toast.id} className="bg-toast">
            {toastText(toast.event, game)}
          </div>
        ))}
      </div>

      {/* 상단 상태 — 지금 할 일 · 남은 시간 · 덱 · 생존자 · 버린 카드 */}
      <div className="bg-status">
        <span className="bg-status-title">
          {statusTitle}
          {game.endsAt > 0 && (
            <span className={`bg-deadline ${seconds <= 10 ? 'urgent' : ''}`}>
              {clock(remaining)}
            </span>
          )}
        </span>
        {statusSub && <span className="bg-status-sub">{statusSub}</span>}
        {isSpectator && <span className="bg-status-sub">관전 중입니다</span>}
        {isDead && <span className="bg-status-sub">탈락했습니다</span>}
        {game.phase !== 'respond' && game.lastAction?.message && (
          <span className="bg-status-sub">{game.lastAction.message}</span>
        )}
        <span className="bg-status-meta">
          <span>
            덱 <b>{game.deckLeft}장</b>
          </span>
          <span>
            생존 <b>{aliveCount}명</b>
          </span>
          {discardTop && (
            <span>
              버린 카드 <b>{bgCardName(discardTop.kind)}</b>{' '}
              <span
                className={`bg-inline-face ${
                  bgSuitIsRed(discardTop.suit) ? 'red' : 'black'
                }`}
              >
                {bgCardFace(discardTop)}
              </span>
            </span>
          )}
        </span>
      </div>

      {/* ---------- 대응 (내가 대응해야 할 때만) ---------- */}
      {pending && mustRespond && (
        <section className="bg-section">
          <div className="bg-section-head">
            <span className="bg-section-title">대응</span>
            <span className="bg-section-note">{bgPendingDemand(pending)}</span>
          </div>
          <div className="bg-card-grid">
            {myHand.map((card, index) =>
              card.kind === pending.need ? (
                <BangCardTile
                  key={card.id}
                  card={card}
                  ok={canAct}
                  actionable
                  onTap={() => handleRespond(index)}
                />
              ) : null,
            )}
          </div>
          {myHand.every((c) => c.kind !== pending.need) && (
            <p className="bg-section-foot">
              손에 {bgCardName(pending.need)} 카드가 없습니다
            </p>
          )}
          <button
            type="button"
            className="bg-choice-button danger"
            onClick={() => handleRespond(undefined)}
            disabled={!canAct}
          >
            포기
          </button>
        </section>
      )}

      {/* ---------- 잡화점 ---------- */}
      {game.phase === 'store_pick' && (
        <section className="bg-section">
          <div className="bg-section-head">
            <span className="bg-section-title">잡화점</span>
          </div>
          <div className="bg-card-grid">
            {storeCards.map((card, index) => (
              <BangCardTile
                key={`${card.id}-${index}`}
                card={card}
                ok={myPick ? canAct : undefined}
                actionable={myPick}
                onTap={() => handlePick(index)}
              />
            ))}
            {storeCards.length === 0 && (
              <span className="bg-row-empty">남은 카드가 없습니다</span>
            )}
          </div>
        </section>
      )}

      {/* ---------- 손패 줄이기 ---------- */}
      {myDiscard && (
        <section className="bg-section">
          <div className="bg-section-head">
            <span className="bg-section-title">손패 줄이기</span>
            {discardNeed > 0 && (
              <span className="bg-section-note">
                {discardSel.length}/{discardNeed}장
              </span>
            )}
          </div>
          <div className="bg-card-grid">
            {myHand.map((card, index) => (
              <BangCardTile
                key={card.id}
                card={card}
                ok
                actionable
                selected={discardSel.includes(index)}
                onTap={() => toggleDiscard(index)}
              />
            ))}
          </div>
          <button
            type="button"
            className="bg-main-button"
            onClick={handleDiscard}
            disabled={!canAct || discardSel.length !== discardNeed}
          >
            {discardNeed > 0 ? '버리기' : '차례 끝내기'}
          </button>
        </section>
      )}

      {/* ---------- 내 정체 ---------- */}
      {!isSpectator && me && (
        <section className="bg-section">
          <div className="bg-section-head">
            <span className="bg-section-title">내 정체</span>
            <span className={`bg-role r-${game.yourRole ?? ''}`}>
              {bgRoleName(game.yourRole)}
            </span>
          </div>
          <div className="bg-me-row">
            <BangHearts hp={myHp} maxHp={myMaxHp} />
            <span className="bg-me-stat">
              {bgWeaponName(myEquip)} · 사거리 {myRange}
            </span>
          </div>
          {myEquip.length > 0 && (
            <div className="bg-mini-row">
              {myEquip.map((card) => (
                <BangMiniCard key={card.id} card={card} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* ---------- 원탁 ---------- */}
      <section className="bg-section">
        <div className="bg-section-head">
          <span className="bg-section-title">원탁</span>
          {!isSpectator && (
            <span className="bg-section-note">내 사거리 {myRange}</span>
          )}
        </div>
        <div className="bg-table">
          {ordered.map((p, index) => {
            const shoot = bgBangCheck(p, shootCtx);
            const dist = bgDistanceLabel(p, game.yourSeat);
            const isMeSeat = p.seat === game.yourSeat;
            const hasDist = !isMeSeat && p.alive && (p.distanceFromYou ?? -1) >= 0;
            const inRange = hasDist && (p.distanceFromYou ?? 99) <= myRange;
            const equipCount = (p.equipment ?? []).length;
            return (
              <div
                key={p.seat}
                className={[
                  'bg-seat',
                  p.seat === game.currentSeat ? 'active' : '',
                  !p.alive ? 'dead' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={seatStyle(index, ordered.length)}
                title={[p.name, dist, isMeSeat ? '' : shoot.reason]
                  .filter(Boolean)
                  .join(' · ')}
              >
                <span className="bg-seat-name">
                  <span className="bg-seat-name-text">
                    {p.name}
                    {isMeSeat && ' (나)'}
                  </span>
                  {p.bot && <span className="ui-tag">봇</span>}
                </span>
                {/* 거리는 이 게임의 핵심이라 좌석에서 가장 크게 읽힌다 */}
                {hasDist && (
                  <span className={`bg-seat-dist ${inRange ? 'in' : 'out'}`}>
                    <span className="bg-seat-dist-label">거리</span>
                    {p.distanceFromYou}
                  </span>
                )}
                {!p.alive && <span className="ui-tag">탈락</span>}
                <BangHearts hp={p.hp} maxHp={p.maxHp} />
                <span className="bg-seat-hand">
                  손패 {p.handCount}
                  {equipCount > 0 && ` · 장비 ${equipCount}`}
                </span>
                {p.role && (
                  <span className={`bg-role r-${p.role}`}>
                    {bgRoleName(p.role)}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ---------- 참가자 상세 ---------- */}
      <section className="bg-section">
        <div className="bg-section-head">
          <span className="bg-section-title">참가자</span>
        </div>
        <div className="bg-players">
          {ordered.map((p) => {
            const isMeRow = p.seat === game.yourSeat;
            const equipment = p.equipment ?? [];
            const hasDist = !isMeRow && p.alive && (p.distanceFromYou ?? -1) >= 0;
            return (
              <div
                key={p.seat}
                className={[
                  'bg-player',
                  p.seat === game.currentSeat ? 'active' : '',
                  !p.alive ? 'dead' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <div className="bg-player-head">
                  <span className="bg-player-name">
                    <span className="bg-player-name-text">
                      {p.name}
                      {isMeRow && ' (나)'}
                    </span>
                    {p.bot && <span className="ui-tag">봇</span>}
                    {!p.connected && !p.bot && p.alive && (
                      <span className="ui-tag">끊김</span>
                    )}
                    {!p.alive && <span className="ui-tag">탈락</span>}
                  </span>
                  {p.role && (
                    <span className={`bg-role r-${p.role}`}>
                      {bgRoleName(p.role)}
                    </span>
                  )}
                </div>
                <div className="bg-player-stats">
                  <BangHearts hp={p.hp} maxHp={p.maxHp} />
                  <span>손패 {p.handCount}장</span>
                  {hasDist && <span>거리 {p.distanceFromYou}</span>}
                </div>
                {equipment.length > 0 && (
                  <div className="bg-mini-row">
                    {equipment.map((card) => (
                      <BangMiniCard key={card.id} card={card} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ---------- 내 손패 ---------- */}
      {!isSpectator && !isDead && !myDiscard && (
        <section className="bg-section">
          <div className="bg-section-head">
            <span className="bg-section-title">내 손패</span>
            <span className="bg-section-note">{myHand.length}장</span>
          </div>
          <div className="bg-card-grid">
            {myHand.map((card, index) => {
              const check = bgPlayCheck(card, playCtx);
              return (
                <BangCardTile
                  key={card.id}
                  card={card}
                  ok={myPlay ? check.ok && canAct : undefined}
                  actionable={myPlay}
                  selected={selectedHand === index}
                  reason={myPlay ? check.reason : undefined}
                  onTap={() => {
                    setSelectedHand(index);
                    setTargetSeat(null);
                    setTargetCardIndex(null);
                  }}
                />
              );
            })}
            {myHand.length === 0 && (
              <span className="bg-row-empty">손패가 없습니다</span>
            )}
          </div>
        </section>
      )}

      {/* ---------- 카드 사용 · 대상 고르기 ---------- */}
      {myPlay && selectedCard && selectedInfo && selectedCheck && (
        <section className="bg-section">
          <div className="bg-section-head">
            <span className="bg-section-title">{selectedInfo.name} 사용</span>
            <span
              className={`bg-inline-face ${
                bgSuitIsRed(selectedCard.suit) ? 'red' : 'black'
              }`}
            >
              {bgCardFace(selectedCard)}
            </span>
          </div>
          <p className="bg-effect-desc">{selectedInfo.desc}</p>
          {selectedCheck.reason !== selectedInfo.desc && (
            <p className={`bg-section-foot ${selectedCheck.ok ? '' : 'lack'}`}>
              {selectedCheck.reason}
            </p>
          )}

          {needsTarget && (
            <>
              <p className="bg-step">대상</p>
              <div className="bg-target-grid">
                {players.map((p) => {
                  const check = seatCheckFor(selectedCard, p);
                  const selected = targetSeat === p.seat;
                  const dist = bgDistanceLabel(p, game.yourSeat);
                  return (
                    <button
                      key={p.seat}
                      type="button"
                      className={`bg-target ${selected ? 'selected' : ''}`}
                      onClick={() => {
                        if (!check.ok) return;
                        setTargetSeat(p.seat);
                        setTargetCardIndex(null);
                      }}
                      disabled={!check.ok || !canAct}
                      aria-label={`${p.name}, ${check.reason}`}
                    >
                      <span className="bg-target-title">
                        <span className="bg-target-name">{p.name}</span>
                        {p.bot && <span className="ui-tag">봇</span>}
                        {dist && <span className="bg-target-dist">{dist}</span>}
                      </span>
                      <span className="bg-target-reason">{check.reason}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* 캣 벌로우·강탈! — 대상의 카드 1장까지 고른다 */}
          {selectedInfo.needsCard && targetPlayer && (
            <>
              <p className="bg-step">{targetPlayer.name}님의 카드</p>
              <div className="bg-card-grid">
                {Array.from({ length: targetPlayer.handCount }).map((_, i) => (
                  <BangCardBack
                    key={`hand-${i}`}
                    index={i}
                    selected={targetCardIndex === i}
                    onTap={() => setTargetCardIndex(i)}
                  />
                ))}
                {(targetPlayer.equipment ?? []).map((card, i) => (
                  <BangCardTile
                    key={card.id}
                    card={card}
                    ok
                    actionable
                    selected={targetCardIndex === targetPlayer.handCount + i}
                    onTap={() => setTargetCardIndex(targetPlayer.handCount + i)}
                  />
                ))}
                {targetPlayer.handCount === 0 &&
                  (targetPlayer.equipment ?? []).length === 0 && (
                    <span className="bg-row-empty">가진 카드가 없습니다</span>
                  )}
              </div>
            </>
          )}

          <div className="bg-confirm-row">
            <button
              type="button"
              className="bg-main-button"
              onClick={handlePlay}
              disabled={
                !canAct ||
                !selectedCheck.ok ||
                (needsTarget && targetSeat === null) ||
                (selectedInfo.needsCard && targetCardIndex === null)
              }
            >
              사용
            </button>
            <button
              type="button"
              className="bg-choice-button"
              onClick={() => {
                setSelectedHand(null);
                setTargetSeat(null);
                setTargetCardIndex(null);
              }}
            >
              취소
            </button>
          </div>
        </section>
      )}

      {/* ---------- 하단 행동 바 ---------- */}
      {myPlay && (
        <div className="bg-action-bar">
          {selectedCard && (
            <span className="bg-action-text">
              {bgCardName(selectedCard.kind)} 선택 중
            </span>
          )}
          {/* 카드를 고른 동안에는 "사용" 이 주 버튼이라 한 단 낮춘다 */}
          <button
            type="button"
            className={selectedCard ? 'bg-choice-button' : 'bg-main-button'}
            onClick={handleEndTurn}
            disabled={!canAct}
          >
            차례 끝내기
          </button>
        </div>
      )}
    </div>
  );
}
