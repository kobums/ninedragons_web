import { useEffect, useState } from 'react';
import type { EKCard, EKEvent, EKGameState } from '../../types/kittens';
import {
  ekCardMeta,
  ekEffectAlive,
  ekIsCard,
  ekIsCat,
  ekNeedsTarget,
  ekPlaceLabel,
  ekSoloBlockReason,
} from '../../types/kittens';
import type { EKToast } from '../../hooks/useKittensGameState';
import './KittensBoard.css';

interface KittensBoardProps {
  game: EKGameState;
  toasts: EKToast[];
  // 나에게만 온 미리보기 결과 (덱 맨 위부터 3장). 없으면 null.
  futureCards: EKCard[] | null;
  onPlay: (index: number, targetSeat?: number) => void;
  onPlayPair: (indexes: number[], targetSeat: number) => void;
  onDraw: () => void;
  onNope: () => void;
  onPass: () => void;
  onGive: (index: number) => void;
  onDefusePlace: (position: number) => void;
}

// 이벤트 피드 문구 — 서버 message 우선, 없으면 kind 로 조립
function toastText(event: EKEvent, game: EKGameState): string {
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
    case 'bot_takeover':
      return `${name(event.seat)}님 자리를 봇이 이어받습니다`;
    case 'exploded':
      return `${name(event.seat)}님이 폭탄을 뽑아 탈락했습니다`;
    case 'game_over':
      return '게임이 종료되었습니다';
    default:
      return '';
  }
}

// 카드 한 장 — 면 전체가 종류 색이고 이름은 왼쪽 위에 둔다.
// 고양이는 왼쪽 아래에 "고양이"라고 적어 짝으로 내는 카드임을 알린다.
function EKCardFace({
  kind,
  size = 'md',
  selected,
  onClick,
  disabled,
}: {
  kind: string;
  size?: 'sm' | 'md' | 'lg';
  selected?: boolean;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const meta = ekCardMeta(kind);
  const classes = [
    'play-card',
    'ek-card',
    `size-${size}`,
    ekIsCard(kind) ? `kind-${kind}` : 'paper',
    selected ? 'selected' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const body = (
    <>
      <span className="play-card-name">{meta.short}</span>
      {ekIsCat(kind) && <span className="play-card-note">고양이</span>}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={`${classes} tappable`}
        onClick={onClick}
        disabled={disabled}
        aria-pressed={selected}
        aria-label={`${meta.name} 카드`}
      >
        {body}
      </button>
    );
  }
  return (
    <div className={classes} aria-label={`${meta.name} 카드`}>
      {body}
    </div>
  );
}

export function KittensBoard({
  game,
  toasts,
  futureCards,
  onPlay,
  onPlayPair,
  onDraw,
  onNope,
  onPass,
  onGive,
  onDefusePlace,
}: KittensBoardProps) {
  // 서버 회귀로 nil 슬라이스/필드가 와도 죽지 않게 방어한다
  const players = game.players ?? [];
  const hand = game.yourHand ?? [];
  const pending = game.pending ?? null;

  // 관전자(yourSeat -1)와 탈락자는 손패·행동 UI 없이 판만 본다
  const isSpectator = game.yourSeat < 0;
  const me = players.find((p) => p.seat === game.yourSeat);
  const alive = me?.alive ?? false;
  const canAct = !isSpectator && alive;

  const isTurn = game.phase === 'turn';
  const isNopeWindow = game.phase === 'nope_window';
  const isFavorWait = game.phase === 'favor_wait';
  const isDefusePlace = game.phase === 'defuse_place';

  const myTurn = canAct && isTurn && game.currentSeat === game.yourSeat;

  // ----- 로컬 선택·연타 잠금 -----
  const [selected, setSelected] = useState<number[]>([]);
  const [targetMode, setTargetMode] = useState<'favor' | 'pair' | null>(null);
  const [giveIdx, setGiveIdx] = useState<number | null>(null);
  const [placePos, setPlacePos] = useState(0);
  const [submitted, setSubmitted] = useState(false);

  const lockSubmit = () => {
    setSubmitted(true);
    // 서버가 거부(ek_error)해도 잠깐 뒤 풀려 재시도할 수 있다 —
    // 진짜 상태는 다음 스냅샷이 결정한다
    setTimeout(() => setSubmitted(false), 2000);
  };

  // 스냅샷 컨텍스트(단계·차례·펜딩)가 바뀌면 로컬 선택과 잠금을 리셋한다
  useEffect(() => {
    setSelected([]);
    setTargetMode(null);
    setGiveIdx(null);
    setPlacePos(0);
    setSubmitted(false);
  }, [
    game.phase,
    game.currentSeat,
    game.turnsLeft,
    pending?.kind,
    pending?.bySeat,
    pending?.nopeCount,
  ]);

  // ----- 단계 마감 카운트다운 (서버 endsAt 기준, 탭 복귀 시 재동기화) -----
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

  const nameOf = (seat?: number) =>
    players.find((p) => p.seat === seat)?.name ?? '?';

  // ----- 안돼 창 -----
  const pendingKind = pending?.kind ?? '';
  const pendingMeta = ekCardMeta(pendingKind);
  const nopeCount = pending?.nopeCount ?? 0;
  const effectAlive = ekEffectAlive(nopeCount);
  const hasNope = hand.some((c) => c.kind === 'nope');
  // 마지막으로 낸 사람은 자기 카드에 응답하지 않고 기다린다
  const isPendingOwner = pending !== null && game.yourSeat === pending.bySeat;
  const canRespond = isNopeWindow && canAct && !isPendingOwner;

  // ----- 호의 / 되꽂기 -----
  const iAmGiver =
    isFavorWait && canAct && pending !== null && pending.targetSeat === game.yourSeat;
  const iAmPlacer = isDefusePlace && canAct && game.currentSeat === game.yourSeat;

  // ----- 손패 선택 -----
  const kindAt = (i: number) => hand[i]?.kind ?? '';
  const toggleCard = (i: number) => {
    if (!myTurn || submitted) return;
    setSelected((prev) => {
      if (prev.includes(i)) return prev.filter((x) => x !== i);
      const kind = kindAt(i);
      // 같은 종류 고양이 2장만 묶음 선택 (훔치기)
      if (prev.length === 1 && ekIsCat(kind) && kindAt(prev[0]) === kind) {
        return [prev[0], i].sort((a, b) => a - b);
      }
      return [i];
    });
  };

  const isPairSelection = selected.length === 2;
  const soloKind = selected.length === 1 ? kindAt(selected[0]) : '';
  const soloReason = soloKind ? ekSoloBlockReason(soloKind) : null;
  const playBlocked =
    selected.length === 0 || (!isPairSelection && soloReason !== null);

  const playLabel = (() => {
    if (selected.length === 0) return '내기';
    if (isPairSelection) return '훔치기';
    return `${ekCardMeta(soloKind).short} 내기`;
  })();

  const handlePlayTap = () => {
    if (!myTurn || submitted || playBlocked) return;
    if (isPairSelection) {
      setTargetMode('pair');
      return;
    }
    if (ekNeedsTarget(soloKind)) {
      setTargetMode('favor');
      return;
    }
    lockSubmit();
    onPlay(selected[0]);
  };

  const handleTargetTap = (seat: number) => {
    if (submitted || !targetMode) return;
    lockSubmit();
    if (targetMode === 'pair') {
      onPlayPair([...selected].sort((a, b) => a - b), seat);
    } else {
      onPlay(selected[0], seat);
    }
    setTargetMode(null);
    setSelected([]);
  };

  const handleDraw = () => {
    if (!myTurn || submitted) return;
    lockSubmit();
    onDraw();
  };

  const respond = (send: () => void) => {
    if (submitted) return;
    lockSubmit();
    send();
  };

  // 대상 후보 — 훔치기는 손패가 있는 상대만 고를 수 있다
  const targetCandidates = players.filter(
    (p) =>
      p.alive &&
      p.seat !== game.yourSeat &&
      (targetMode === 'pair' ? p.handCount > 0 : true),
  );

  // ----- 상단 안내 문구 -----
  const pendingLine = pending
    ? `${nameOf(pending.bySeat)}님의 ${pendingMeta.name}` +
      (pending.targetSeat >= 0 ? ` → ${nameOf(pending.targetSeat)}님` : '')
    : '';

  // 제목은 지금 누구 차례인지(또는 무엇을 기다리는지) 한 줄
  const bannerTitle = (() => {
    if (isTurn) {
      return myTurn ? '내 차례입니다' : `${nameOf(game.currentSeat)}님의 차례입니다`;
    }
    if (isNopeWindow) return pendingLine || '안돼 응답을 기다리고 있습니다';
    if (isFavorWait) {
      return iAmGiver
        ? '줄 카드 1장을 고르세요'
        : `${nameOf(pending?.targetSeat)}님이 줄 카드를 고르고 있습니다`;
    }
    if (isDefusePlace) {
      return iAmPlacer
        ? '폭탄을 되꽂을 위치를 고르세요'
        : `${nameOf(game.currentSeat)}님이 폭탄을 되꽂고 있습니다`;
    }
    return '';
  })();

  const bannerSub = myTurn
    ? '카드를 내거나 덱에서 1장을 뽑아 차례를 끝내세요'
    : '';

  const showNopeBar = isNopeWindow;
  const maxPlace = Math.max(0, game.deckLeft);

  return (
    <div className={`ek-board ${showNopeBar ? 'with-bar' : ''}`}>
      {/* 이벤트 피드 (최근 3줄) */}
      <div className="ek-feed">
        {toasts.slice(-3).map((toast) => {
          const text = toastText(toast.event, game);
          return text ? (
            <div key={toast.id} className="ek-feed-line">
              {text}
            </div>
          ) : null;
        })}
      </div>

      {/* ---------- 상단 배너: 누구 차례 · 남은 시간 ---------- */}
      <div className="ek-phase-banner">
        <span className="ek-phase-title">
          {bannerTitle}
          {game.turnsLeft > 1 && (
            <span className="ui-tag">남은 차례 {game.turnsLeft}회</span>
          )}
          {game.endsAt > 0 && (
            <span className={`ek-deadline ${urgent ? 'urgent' : ''}`}>
              {remainSec}초
            </span>
          )}
        </span>
        {bannerSub && <span className="ek-phase-sub">{bannerSub}</span>}
        {game.lastAction?.message && (
          <span className="ek-last-action">{game.lastAction.message}</span>
        )}
      </div>

      {/* ---------- 좌석 스트립 ---------- */}
      <div className="ek-seat-strip">
        {players.map((p) => {
          const isMe = p.seat === game.yourSeat;
          const isTurnSeat = p.seat === game.currentSeat && p.alive;
          const offline = !p.connected && !p.bot;
          const isActor = isNopeWindow && pending?.bySeat === p.seat;
          const isTarget =
            pending !== null &&
            pending.targetSeat >= 0 &&
            pending.targetSeat === p.seat;
          return (
            <div
              key={p.seat}
              className={[
                'ek-seat',
                isTurnSeat ? 'turn' : '',
                !p.alive ? 'dead' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <span className="ek-seat-name">
                <span className="ek-seat-name-text">
                  {p.name}
                  {isMe && ' (나)'}
                </span>
                {p.bot && <span className="ui-tag">봇</span>}
                {offline && <span className="ui-tag">끊김</span>}
                {isActor && <span className="ui-tag">낸 사람</span>}
                {isTarget && <span className="ui-tag">대상</span>}
                {!p.alive && <span className="ui-tag">탈락</span>}
              </span>
              {p.alive && (
                <span className="ek-seat-hand" title="손패 수">
                  {p.handCount}장
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* ---------- 중앙 더미: 덱 + 버린 더미 ---------- */}
      <div className="ek-piles">
        <div className="ek-pile">
          <span className="ek-pile-title">덱</span>
          <button
            type="button"
            className={`ek-deck ${myTurn ? 'live' : ''}`}
            onClick={handleDraw}
            disabled={!myTurn || submitted}
            aria-label="덱에서 카드 뽑기"
          />
          <span className="ek-pile-note">{Math.max(0, game.deckLeft)}장</span>
        </div>

        <div className="ek-pile">
          <span className="ek-pile-title">버린 더미</span>
          {game.discardTop ? (
            <EKCardFace kind={game.discardTop} size="md" />
          ) : (
            <div className="ek-discard-empty">없음</div>
          )}
        </div>
      </div>

      {/* ---------- 미리보기 결과 (나만 보임) ---------- */}
      {futureCards && futureCards.length > 0 && !isSpectator && (
        <div className="ek-future">
          <span className="ek-future-title">
            덱 맨 위 {futureCards.length}장
            <span className="ui-tag">나만 보임</span>
          </span>
          <div className="ek-future-row">
            {futureCards.map((card, i) => (
              <div key={`${card}-${i}`} className="ek-future-item">
                <EKCardFace kind={card} size="sm" />
                <span className="ek-future-pos">
                  {i === 0 ? '맨 위' : `${i + 1}번째`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ---------- 내 손패 ---------- */}
      {canAct ? (
        <div className="ek-hand">
          <span className="ek-hand-title">내 손패 {hand.length}장</span>
          {hand.length > 0 ? (
            <div className="ek-hand-row">
              {hand.map((card, i) => (
                <EKCardFace
                  key={`${card.kind}-${i}`}
                  kind={card.kind}
                  selected={selected.includes(i)}
                  onClick={myTurn ? () => toggleCard(i) : undefined}
                  disabled={submitted}
                />
              ))}
            </div>
          ) : (
            <p className="ek-note">손패가 없습니다</p>
          )}

          {myTurn && (
            <div className="ek-turn-actions">
              <button
                type="button"
                className="ek-play-button"
                onClick={handlePlayTap}
                disabled={submitted || playBlocked}
              >
                {playLabel}
              </button>
              <button
                type="button"
                className="ek-draw-button"
                onClick={handleDraw}
                disabled={submitted}
              >
                카드 뽑기
              </button>
              {selected.length === 1 && soloReason && (
                <p className="ek-note warn">{soloReason}</p>
              )}
              {selected.length === 1 && !soloReason && (
                <p className="ek-note">{ekCardMeta(soloKind).effect}</p>
              )}
              {isPairSelection && (
                <p className="ek-note">
                  대상 손패에서 무작위 1장을 가져옵니다
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <p className="ek-note big">
          {isSpectator
            ? '관전 중입니다. 손패는 보이지 않습니다.'
            : '탈락했습니다'}
        </p>
      )}

      {/* ---------- 안돼 창 (하단 고정) ---------- */}
      {showNopeBar && (
        <div className="ek-nope-bar">
          <div className="ek-nope-head">
            <EKCardFace kind={pendingKind} size="lg" />
            <div className="ek-nope-text">
              <span className="ek-nope-who">
                {pending ? `${nameOf(pending.bySeat)}님이 냈습니다` : '판정 대기'}
              </span>
              <span className="ek-nope-what">
                {pendingMeta.name}
                {pending &&
                  pending.targetSeat >= 0 &&
                  ` → ${nameOf(pending.targetSeat)}님`}
              </span>
              <span className="ek-nope-stack">
                <span className="ek-nope-count">안돼 {nopeCount}장</span>
                <span className="ek-nope-verdict">
                  {effectAlive ? '효과 유효' : '효과 무효'}
                </span>
                {game.endsAt > 0 && (
                  <span className={`ek-nope-timer ${urgent ? 'urgent' : ''}`}>
                    {remainSec}초
                  </span>
                )}
              </span>
            </div>
          </div>

          {canRespond ? (
            <div className="ek-nope-buttons">
              <button
                type="button"
                className="ek-nope-button"
                onClick={() => respond(onNope)}
                disabled={submitted || !hasNope}
              >
                안돼
              </button>
              <button
                type="button"
                className="ek-pass-button"
                onClick={() => respond(onPass)}
                disabled={submitted}
              >
                통과
              </button>
            </div>
          ) : (
            <p className="ek-nope-wait">
              다른 플레이어의 응답을 기다리고 있습니다
            </p>
          )}
          {canRespond && !hasNope && (
            <p className="ek-nope-wait">안돼 카드가 없습니다</p>
          )}
        </div>
      )}

      {/* ---------- 대상 선택 오버레이 (호의 · 훔치기) ---------- */}
      {targetMode && (
        <div className="ek-overlay" onClick={() => setTargetMode(null)}>
          <div className="ek-overlay-panel" onClick={(e) => e.stopPropagation()}>
            <h2 className="ek-overlay-title">
              {targetMode === 'pair' ? '훔칠 상대 선택' : '호의 상대 선택'}
            </h2>
            <p className="ek-overlay-sub">
              {targetMode === 'pair'
                ? '상대 손패에서 무작위 1장을 가져옵니다'
                : '상대가 직접 고른 카드 1장을 받습니다'}
            </p>
            <div className="ek-target-list">
              {targetCandidates.length > 0 ? (
                targetCandidates.map((p) => (
                  <button
                    key={p.seat}
                    type="button"
                    className="ek-target-button"
                    onClick={() => handleTargetTap(p.seat)}
                    disabled={submitted}
                  >
                    <span className="ek-target-name">
                      <span className="ek-target-name-text">{p.name}</span>
                      {p.bot && <span className="ui-tag">봇</span>}
                    </span>
                    <span className="ek-target-info">{p.handCount}장</span>
                  </button>
                ))
              ) : (
                <p className="ek-note">고를 수 있는 상대가 없습니다</p>
              )}
            </div>
            <button
              type="button"
              className="ek-ghost-button"
              onClick={() => setTargetMode(null)}
            >
              취소
            </button>
          </div>
        </div>
      )}

      {/* ---------- 호의 — 줄 카드 선택 ---------- */}
      {iAmGiver && hand.length > 0 && (
        <div className="ek-overlay">
          <div className="ek-overlay-panel">
            <h2 className="ek-overlay-title">줄 카드 선택</h2>
            <p className="ek-overlay-sub">
              {nameOf(pending?.bySeat)}님에게 카드 1장을 줍니다
            </p>
            {game.endsAt > 0 && (
              <p className="ek-overlay-time">
                {remainSec}초 뒤 무작위로 정해집니다
              </p>
            )}
            <div className="ek-overlay-cards">
              {hand.map((card, i) => (
                <EKCardFace
                  key={`give-${card.kind}-${i}`}
                  kind={card.kind}
                  size="sm"
                  selected={giveIdx === i}
                  onClick={() => setGiveIdx(i)}
                  disabled={submitted}
                />
              ))}
            </div>
            <button
              type="button"
              className="ek-primary-button"
              onClick={() => {
                if (submitted || giveIdx === null) return;
                lockSubmit();
                onGive(giveIdx);
              }}
              disabled={submitted || giveIdx === null}
            >
              {giveIdx === null
                ? '주기'
                : `${ekCardMeta(kindAt(giveIdx)).short} 주기`}
            </button>
          </div>
        </div>
      )}

      {/* ---------- 해체 — 폭탄 되꽂기 위치 선택 ---------- */}
      {iAmPlacer && (
        <div className="ek-overlay">
          <div className="ek-overlay-panel">
            <h2 className="ek-overlay-title">폭탄 되꽂기</h2>
            <p className="ek-overlay-sub">
              폭탄을 덱 어디에 되꽂을지 고르세요
            </p>
            {game.endsAt > 0 && (
              <p className="ek-overlay-time">
                {remainSec}초 뒤 무작위로 정해집니다
              </p>
            )}

            <div className="ek-place-readout">
              <span className="ek-place-label">
                {ekPlaceLabel(placePos, maxPlace)}
              </span>
              <span className="ek-place-sub">
                덱 {maxPlace}장 중 {placePos}장 아래
              </span>
            </div>

            <input
              type="range"
              className="ek-place-slider"
              min={0}
              max={maxPlace}
              step={1}
              value={Math.min(placePos, maxPlace)}
              onChange={(e) => setPlacePos(Number(e.target.value))}
              aria-label="폭탄을 되꽂을 위치"
            />

            <div className="ek-place-quick">
              <button
                type="button"
                className="ek-quick-button"
                onClick={() => setPlacePos(0)}
              >
                맨 위
              </button>
              <button
                type="button"
                className="ek-quick-button"
                onClick={() => setPlacePos(Math.floor(maxPlace / 2))}
              >
                가운데
              </button>
              <button
                type="button"
                className="ek-quick-button"
                onClick={() => setPlacePos(maxPlace)}
              >
                맨 아래
              </button>
            </div>

            <button
              type="button"
              className="ek-primary-button"
              onClick={() => {
                if (submitted) return;
                lockSubmit();
                onDefusePlace(Math.min(placePos, maxPlace));
              }}
              disabled={submitted}
            >
              되꽂기
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
