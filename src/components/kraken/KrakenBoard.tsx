import { useEffect, useState } from 'react';
import type {
  KRCard,
  KREvent,
  KRGameState,
  KRPlayerView,
} from '../../types/kraken';
import {
  KR_CARD_LABEL,
  KR_ROLE_LABEL,
  KR_ROLE_POOL,
  KR_TOTAL_ROUNDS,
} from '../../types/kraken';
import type { KRToast } from '../../hooks/useKrakenGameState';
import './KrakenBoard.css';

interface KrakenBoardProps {
  game: KRGameState;
  toasts: KRToast[];
  // 지목 — 타 좌석의 미공개 카드 1장을 뒤집는다
  onPoint: (targetSeat: number, cardIndex: number) => void;
  // 손패 선언 (거짓 가능) — 꽝 수는 남은 장수에서 자동 계산된다
  onClaim: (treasure: number, kraken: number) => void;
}

// 이벤트 토스트 문구 — 서버 message 우선, 없으면 kind 로 조립
function toastText(event: KREvent, game: KRGameState): string {
  if (event.message) return event.message;
  const name = (seat?: number) =>
    // 퇴장 이벤트는 스냅샷에서 좌석이 이미 빠진 뒤라 이벤트의 name 이 우선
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
    case 'round_start':
      return '카드를 다시 나눕니다';
    case 'round_end':
      return '라운드가 끝났습니다';
    case 'claim':
      return `${name(event.seat)}님이 손패를 선언했습니다`;
    case 'auto_point':
      return '시간이 초과되어 무작위로 지목되었습니다';
    case 'timeout':
      return '시간이 초과되었습니다';
    case 'bot_takeover':
      return `${name(event.seat)}님 자리를 봇이 이어받습니다`;
    case 'game_over':
      return '게임이 종료되었습니다';
    // react 등 토스트로 쓰지 않는 이벤트 — 훅에서 걸러지지만 방어
    default:
      return '';
  }
}

// 카드 앞면의 종류 클래스 — 보물·크라켄은 면 전체가 그 색이고,
// 꽝(과 서버가 보낸 모르는 종류)은 흰 종이다
const faceClass = (card: KRCard): string =>
  card === 'treasure' || card === 'kraken'
    ? `kr-face card-${card}`
    : 'kr-face paper';

export function KrakenBoard({
  game,
  toasts,
  onPoint,
  onClaim,
}: KrakenBoardProps) {
  // 카드 탭 → 확인 흐름의 로컬 선택 상태 (좌석 + 카드 인덱스)
  const [selected, setSelected] = useState<{
    seat: number;
    index: number;
  } | null>(null);
  // 제출 직후 ~ 다음 스냅샷 사이의 연타 방지 (지목·선언 공용).
  // 서버가 거부(kr_error)해도 잠깐 뒤 풀려 재시도할 수 있다 —
  // 진짜 진행 여부는 스냅샷(currentSeat·revealsLeft)이 결정한다.
  const [submitted, setSubmitted] = useState(false);
  const lockSubmit = () => {
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 2000);
  };

  // 선언 입력 초안 (보물 수 스테퍼 + 크라켄 토글)
  const [claimTreasure, setClaimTreasure] = useState(0);
  const [claimKraken, setClaimKraken] = useState(false);

  const players = game.players ?? [];
  const me = players.find((p) => p.seat === game.yourSeat);
  // 관전자(yourSeat -1)는 지목·선언 UI 전부 숨김
  const isSpectator = game.yourSeat < 0 || !me;
  const yourHand = game.yourHand ?? [];
  const found = game.found ?? { treasure: 0, treasureTotal: 0, kraken: 0 };
  const role = game.yourRole ?? '';
  const pool = game.rolePool ?? KR_ROLE_POOL[players.length] ?? null;

  // 스냅샷 컨텍스트(라운드·지목권·남은 공개 수)가 바뀌면 로컬 선택과
  // 연타 잠금을 리셋한다 — 남아 있던 선택이 다음 상황에 잘못 확정되지 않게.
  useEffect(() => {
    setSelected(null);
    setSubmitted(false);
  }, [game.round, game.currentSeat, game.revealsLeft, game.phase]);

  // 라운드가 바뀌면 카드가 재배분되고 서버 선언도 초기화된다 → 초안도 리셋
  useEffect(() => {
    setClaimTreasure(0);
    setClaimKraken(false);
  }, [game.round]);

  // 단계 마감 카운트다운 (서버 endsAt 기준, 탭 복귀 시 즉시 재동기화)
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
  const mmss = (ms: number) => {
    const s = Math.ceil(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  const nameOf = (seat: number) =>
    players.find((p) => p.seat === seat)?.name ?? '?';

  const isRevealing = game.phase === 'revealing';
  const isRoundEnd = game.phase === 'round_end';
  const isMyTurn = isRevealing && !isSpectator && game.currentSeat === game.yourSeat;
  const canPoint = isMyTurn && !submitted;

  const canTarget = (p: KRPlayerView) =>
    canPoint && p.seat !== game.yourSeat && p.handCount > 0;

  const handleCardTap = (p: KRPlayerView, index: number) => {
    if (!canTarget(p)) return;
    setSelected((prev) =>
      prev && prev.seat === p.seat && prev.index === index
        ? null
        : { seat: p.seat, index },
    );
  };

  const handleConfirmPoint = () => {
    if (!selected || !canPoint) return;
    lockSubmit();
    onPoint(selected.seat, selected.index);
    setSelected(null);
  };

  // 선언은 내 차례가 아니어도 언제든 낼 수 있다 (거짓 허용·구속력 없음)
  const maxTreasure = yourHand.length;
  const claimBlank = Math.max(
    0,
    maxTreasure - claimTreasure - (claimKraken ? 1 : 0),
  );
  const claimOverflow = claimTreasure + (claimKraken ? 1 : 0) > maxTreasure;
  const canClaim =
    !isSpectator && isRevealing && maxTreasure > 0 && !claimOverflow;

  const handleClaim = () => {
    if (!canClaim) return;
    onClaim(claimTreasure, claimKraken ? 1 : 0);
  };

  // 공개 진척 바
  const treasureTotal = Math.max(1, found.treasureTotal);
  const treasurePct = Math.min(100, (found.treasure / treasureTotal) * 100);

  const reveal = game.lastReveal ?? null;
  // 스냅샷마다 key 를 갈아 끼워 등장 전환을 다시 돌린다
  const revealKey = reveal
    ? `${game.round}-${game.revealsLeft}-${reveal.seat}-${reveal.bySeat}-${reveal.card}`
    : 'none';

  // 배너 제목 — 누구 차례인지 (라운드 정산 중이면 라운드 종료)
  const phaseTitle = (() => {
    if (isRoundEnd) return `라운드 ${game.round} 종료`;
    if (isMyTurn) return '내 차례입니다';
    return `${nameOf(game.currentSeat)}님 차례입니다`;
  })();

  // 배너 보조 문구 — 지금 할 일 한 가지 (없으면 비운다)
  const phaseSub = (() => {
    if (isRoundEnd)
      return game.round < KR_TOTAL_ROUNDS
        ? '곧 다음 라운드를 시작합니다'
        : '마지막 라운드가 끝났습니다';
    if (isMyTurn) return '다른 사람의 카드 한 장을 고르세요';
    return '';
  })();

  return (
    <div className={`kr-board${isSpectator ? ' spectator' : ''}`}>
      <div className="kr-toasts">
        {toasts.map((toast) => {
          const text = toastText(toast.event, game);
          return text ? (
            <div key={toast.id} className="kr-toast">
              {text}
            </div>
          ) : null;
        })}
      </div>

      {/* 상단 단계 배너 — 누구 차례 + 남은 시간 */}
      <div className="kr-status-bar">
        <span className="kr-status-title">
          {phaseTitle}
          {game.endsAt > 0 && (
            <span
              className={`kr-timer ${
                isRevealing && remaining <= 10_000 ? 'urgent' : ''
              }`}
            >
              {mmss(remaining)}
            </span>
          )}
        </span>
        {phaseSub && <span className="kr-status-sub">{phaseSub}</span>}
      </div>

      {/* 공개 진척 — 보물 n/N + 라운드·남은 공개 수 */}
      <div className="kr-progress">
        <div className="kr-progress-head">
          <span className="kr-progress-label">
            보물 {found.treasure}/{found.treasureTotal}
          </span>
          <span className="kr-progress-meta">
            라운드 {game.round}/{KR_TOTAL_ROUNDS} · 남은 공개 {game.revealsLeft}
          </span>
        </div>
        <div className="kr-progress-track">
          <div className="kr-progress-fill" style={{ width: `${treasurePct}%` }} />
        </div>
      </div>

      {/* 내 역할 카드 — 본인만 (은닉 스냅샷: 관전자는 yourRole 부재).
          역할이 곧 진영이라 역할 이름을 진영 글자색으로 쓴다 */}
      {!isSpectator && role !== '' && (
        <div key={`role-${role}`} className="kr-role-card">
          <span className="kr-role-label">내 역할</span>
          <div className="kr-role-head">
            <span className={`kr-role-name ${role}`}>{KR_ROLE_LABEL[role]}</span>
          </div>
          <p className="kr-role-desc">
            {role === 'expedition'
              ? '보물을 모두 찾으면 이깁니다. 크라켄이 열리면 집니다.'
              : `크라켄이 열리거나 ${KR_TOTAL_ROUNDS}라운드가 끝날 때까지 버티면 이깁니다.`}
          </p>
          {pool && (
            <p className="kr-role-pool">
              <span className="kr-role-pool-label">역할 풀</span>
              {KR_ROLE_LABEL.expedition} {pool.expedition} ·{' '}
              {KR_ROLE_LABEL.skeleton} {pool.skeleton}
            </p>
          )}
        </div>
      )}
      {isSpectator && (
        <p className="kr-spectator-note">
          관전 중입니다. 비공개 정보는 보이지 않습니다.
        </p>
      )}

      {/* 방금 뒤집힌 카드 — 카드 얼굴 + 한 줄 */}
      {reveal && (
        <div key={revealKey} className="kr-reveal">
          <span className={`play-card kr-reveal-card ${faceClass(reveal.card)}`}>
            <span className="play-card-name">{KR_CARD_LABEL[reveal.card]}</span>
          </span>
          <span className="kr-reveal-text">
            {reveal.message ??
              `${nameOf(reveal.bySeat)}님이 ${nameOf(reveal.seat)}님의 카드를 열었습니다`}
          </span>
        </div>
      )}

      {/* 내 손패 — 나만 보는 앞면 */}
      {!isSpectator && (
        <div className="kr-my-hand">
          <div className="kr-section-head">
            <span className="kr-section-title">내 손패</span>
            <span className="kr-section-note">{yourHand.length}장</span>
          </div>
          <div className="kr-hand-row">
            {yourHand.map((card: KRCard, i) => (
              <span key={i} className={`play-card kr-hand-card ${faceClass(card)}`}>
                <span className="play-card-name">{KR_CARD_LABEL[card]}</span>
              </span>
            ))}
            {yourHand.length === 0 && (
              <span className="kr-hand-empty">남은 카드가 없습니다</span>
            )}
          </div>
        </div>
      )}

      {/* 좌석 그리드 — 미공개 카드 뒷면 버튼 × handCount */}
      <div className="kr-seats">
        {players.map((p) => {
          const isMe = p.seat === game.yourSeat;
          const offline = !p.connected && !p.bot;
          const revealed = p.revealedThisRound ?? [];
          const claim = p.claim ?? null;
          const targetable = canTarget(p);
          return (
            <div
              key={p.seat}
              className={[
                'kr-seat',
                p.seat === game.currentSeat ? 'current' : '',
                targetable ? 'targetable' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <div className="kr-seat-head">
                <span className="kr-seat-name">
                  {p.name}
                  {isMe && ' (나)'}
                </span>
                <span className="kr-seat-count">{p.handCount}장</span>
              </div>
              <div className="kr-seat-badges">
                {p.bot && <span className="ui-tag">봇</span>}
                {offline && <span className="ui-tag">끊김</span>}
              </div>

              {/* 미공개 카드 뒷면 — 내 차례에 탭하면 하단 확인 바가 뜬다 */}
              <div className="kr-back-row">
                {Array.from({ length: Math.max(0, p.handCount) }).map(
                  (_, i) => (
                    <button
                      key={i}
                      type="button"
                      className={[
                        'kr-back-card',
                        targetable ? 'selectable' : '',
                        selected &&
                        selected.seat === p.seat &&
                        selected.index === i
                          ? 'selected'
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => handleCardTap(p, i)}
                      disabled={!targetable}
                      aria-label={`${p.name}님의 ${i + 1}번째 카드`}
                    />
                  ),
                )}
                {p.handCount === 0 && (
                  <span className="kr-back-empty">카드 없음</span>
                )}
              </div>

              {/* 이번 라운드에 이 좌석에서 나온 카드 */}
              {revealed.length > 0 && (
                <div className="kr-revealed-row">
                  {revealed.map((card, i) => (
                    <span key={i} className={`play-card mini ${faceClass(card)}`}>
                      {KR_CARD_LABEL[card]}
                    </span>
                  ))}
                </div>
              )}

              {/* 선언 — 거짓일 수 있다 */}
              {claim && (
                <p className="kr-claim-line">
                  <span className="kr-claim-label">선언</span>
                  {KR_CARD_LABEL.treasure} {claim.treasure}
                  {claim.kraken ? ` · ${KR_CARD_LABEL.kraken} 있음` : ''}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* 선언 입력 — 보물 수 스테퍼 + 크라켄 토글 */}
      {!isSpectator && isRevealing && yourHand.length > 0 && (
        <div className="kr-claim-box">
          <div className="kr-section-head">
            <span className="kr-section-title">손패 선언</span>
          </div>
          <div className="kr-claim-controls">
            <div className="kr-stepper">
              <button
                type="button"
                className="kr-step-button"
                onClick={() => setClaimTreasure((v) => Math.max(0, v - 1))}
                disabled={claimTreasure <= 0}
                aria-label="보물 수 줄이기"
              >
                −
              </button>
              <span className="kr-step-value">
                {KR_CARD_LABEL.treasure} {claimTreasure}
              </span>
              <button
                type="button"
                className="kr-step-button"
                onClick={() =>
                  setClaimTreasure((v) => Math.min(maxTreasure, v + 1))
                }
                disabled={claimTreasure >= maxTreasure}
                aria-label="보물 수 늘리기"
              >
                +
              </button>
            </div>
            <button
              type="button"
              className={`kr-toggle ${claimKraken ? 'on' : ''}`}
              onClick={() => setClaimKraken((v) => !v)}
              aria-pressed={claimKraken}
            >
              {KR_CARD_LABEL.kraken} {claimKraken ? '있음' : '없음'}
            </button>
          </div>
          <p className={`kr-claim-summary ${claimOverflow ? 'over' : ''}`}>
            {claimOverflow
              ? `손패는 ${maxTreasure}장뿐입니다`
              : `${KR_CARD_LABEL.treasure} ${claimTreasure} · ${KR_CARD_LABEL.kraken} ${
                  claimKraken ? 1 : 0
                } · ${KR_CARD_LABEL.blank} ${claimBlank}`}
          </p>
          <button
            type="button"
            className="kr-claim-button"
            onClick={handleClaim}
            disabled={!canClaim}
          >
            선언
          </button>
        </div>
      )}

      {/* 하단 확인 바 — 카드 탭 후 지목 확정 */}
      {selected && canPoint && (
        <div className="kr-confirm-bar">
          <span className="kr-confirm-text">
            {nameOf(selected.seat)}님의 {selected.index + 1}번째 카드를 엽니다
          </span>
          <div className="kr-confirm-actions">
            <button
              type="button"
              className="kr-confirm-button"
              onClick={handleConfirmPoint}
            >
              지목
            </button>
            <button
              type="button"
              className="kr-cancel-button"
              onClick={() => setSelected(null)}
            >
              취소
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
