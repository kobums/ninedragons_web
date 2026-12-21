import { useEffect, useState } from 'react';
import type { NMEvent, NMGameState } from '../../types/nimmt';
import {
  NM_ROW_COUNT,
  NM_ROW_MAX,
  NM_TRICKS,
  nmBullheads,
  nmCardTier,
  nmRowPenalty,
} from '../../types/nimmt';
import type { NMToast } from '../../hooks/useNimmtGameState';
import './NimmtBoard.css';

interface NimmtBoardProps {
  game: NMGameState;
  toasts: NMToast[];
  onPick: (card: number) => void;
  onChooseRow: (row: number) => void;
}

// 이벤트 토스트 문구 — 서버 message 우선, 없으면 kind 로 조립 (전부 한글)
function toastText(event: NMEvent, game: NMGameState): string {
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
    case 'bot_takeover':
      return `${name(event.seat)}님 자리를 봇이 이어받습니다`;
    case 'game_over':
      return '게임이 종료되었습니다';
    default:
      return '';
  }
}

// 카드 벌점 — 소머리 수만큼 점을 찍는다 (1·2·3·5·7개)
export function NMBulls({ card }: { card: number }) {
  const bulls = nmBullheads(card);
  return (
    <span
      className="nm-bulls"
      role="img"
      aria-label={`벌점 ${bulls}`}
      title={`벌점 ${bulls}`}
    >
      {Array.from({ length: bulls }).map((_, i) => (
        <span key={i} className="nm-bull-dot" />
      ))}
    </span>
  );
}

export function NimmtBoard({ game, toasts, onPick, onChooseRow }: NimmtBoardProps) {
  const players = game.players ?? [];
  const rows = game.rows ?? [];
  const picks = game.picks ?? [];
  const isSpectator = game.yourSeat < 0;
  const me = players.find((p) => p.seat === game.yourSeat);
  // 내 손패 — 오름차순 정렬 (관전자·타인은 빈 배열)
  const hand = [...(game.yourHand ?? [])].sort((a, b) => a - b);

  const isPicking = game.phase === 'picking';
  const isRevealing = game.phase === 'revealing';
  const isChoosing = game.phase === 'choosing_row';
  const iAmChooser = isChoosing && game.chooserSeat === game.yourSeat;

  // 탭 선택 카드 (확인 바로 제출) — 트릭·단계가 바뀌면 초기화
  const [selectedCard, setSelectedCard] = useState<number | null>(null);
  // 제출 직후 ~ 다음 스냅샷 사이의 연타 방지.
  // 서버가 거부(nm_error)해도 단계·트릭이 바뀌면 풀려 재시도할 수 있다.
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    setSelectedCard(null);
    setSubmitted(false);
  }, [game.trick, game.phase, game.chooserSeat]);

  const canPick = isPicking && !isSpectator && !me?.picked && !submitted;
  const canChooseRow = iAmChooser && !submitted;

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

  const handleSubmitPick = () => {
    if (!canPick || selectedCard === null) return;
    setSubmitted(true);
    onPick(selectedCard);
  };

  const handleRowTap = (row: number) => {
    if (!canChooseRow) return;
    setSubmitted(true);
    onChooseRow(row);
  };

  // 일괄 공개 — 낮은 카드부터 배치되므로 오름차순으로 순차 하이라이트
  const sortedPicks = [...picks].sort((a, b) => a.card - b.card);

  // 상단 배너 보조 문구
  const bannerSub = isPicking
    ? isSpectator
      ? '모두 카드를 고르고 있습니다'
      : me?.picked || submitted
        ? '다른 플레이어를 기다리고 있습니다'
        : '낼 카드 1장을 고르세요'
    : isRevealing
      ? '낮은 카드부터 차례로 놓입니다'
      : isChoosing
        ? iAmChooser
          ? '가져갈 행을 고르세요'
          : `${nameOf(game.chooserSeat)}님이 가져갈 행을 고르고 있습니다`
        : '';

  // 직전 배치 안내 문구
  const placement = game.lastPlacement ?? null;
  const placementText = placement
    ? placement.ate
      ? `${nameOf(placement.seat)}님이 ${placement.row + 1}행을 가져갔습니다`
      : `${nameOf(placement.seat)}님이 ${placement.card}번 카드를 ${
          placement.row + 1
        }행에 놓았습니다`
    : '';

  return (
    <div className="nm-board">
      <div className="nm-toasts">
        {toasts.map((toast) => {
          const text = toastText(toast.event, game);
          return text ? (
            <div key={toast.id} className="nm-toast">
              {text}
            </div>
          ) : null;
        })}
      </div>

      {/* 상단 단계 배너 */}
      <div className="nm-phase-banner">
        <span className="nm-phase-title">
          라운드 {Math.min(Math.max(game.trick, 1), NM_TRICKS)}/{NM_TRICKS}
          {game.endsAt > 0 && (
            <span className="nm-deadline">{mmss(remaining)}</span>
          )}
        </span>
        {bannerSub && <span className="nm-phase-sub">{bannerSub}</span>}
      </div>

      {/* 4개 행 — 카드 열 + 벌점 합. choosing_row 에서 내가 chooser 면 탭 */}
      <div className="nm-rows">
        {Array.from({ length: NM_ROW_COUNT }).map((_, rowIdx) => {
          const rowCards = rows[rowIdx] ?? [];
          const full = rowCards.length >= NM_ROW_MAX;
          const rowClass = ['nm-row', canChooseRow ? 'choosable' : '']
            .filter(Boolean)
            .join(' ');
          const rowInner = (
            <>
              <span className="nm-row-label">{rowIdx + 1}행</span>
              <span className="nm-row-cards">
                {rowCards.map((card, i) => (
                  <span
                    key={card}
                    className={[
                      'nm-card',
                      `tier-${nmCardTier(card)}`,
                      placement !== null &&
                      placement.row === rowIdx &&
                      placement.card === card &&
                      !isPicking
                        ? 'just-placed'
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    style={{ zIndex: i + 1 }}
                  >
                    <span className="nm-card-value">{card}</span>
                    <NMBulls card={card} />
                  </span>
                ))}
                {rowCards.length === 0 && (
                  <span className="nm-row-empty">비어 있습니다</span>
                )}
              </span>
              <span className="nm-row-sum">
                {full && <span className="nm-row-warn">5장</span>}
                <span className="nm-penalty">
                  벌점 <b>{nmRowPenalty(rowCards)}</b>
                </span>
              </span>
            </>
          );
          return canChooseRow ? (
            <button
              key={rowIdx}
              type="button"
              className={rowClass}
              onClick={() => handleRowTap(rowIdx)}
            >
              {rowInner}
            </button>
          ) : (
            <div key={rowIdx} className={rowClass}>
              {rowInner}
            </div>
          );
        })}
      </div>
      {placementText && !isPicking && (
        <p className="nm-placement">{placementText}</p>
      )}

      {/* 일괄 공개 연출 — 낮은 카드부터 순차 하이라이트 */}
      {(isRevealing || isChoosing) && sortedPicks.length > 0 && (
        <div className="nm-reveal">
          <span className="nm-reveal-title">공개된 카드</span>
          <div className="nm-reveal-list">
            {sortedPicks.map((pick, i) => (
              <div
                key={pick.seat}
                className={`nm-reveal-item ${
                  pick.seat === game.yourSeat ? 'me' : ''
                }`}
                style={{ animationDelay: `${i * 0.45}s` }}
              >
                <span className={`nm-card reveal tier-${nmCardTier(pick.card)}`}>
                  <span className="nm-card-value">{pick.card}</span>
                  <NMBulls card={pick.card} />
                </span>
                <span className="nm-reveal-name">
                  {nameOf(pick.seat)}
                  {pick.seat === game.yourSeat && ' (나)'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 플레이어 스트립 — 제출 현황(picking) + 벌점 합 */}
      <div className="nm-players">
        {players.map((p) => {
          const isMe = p.seat === game.yourSeat;
          const offline = !p.connected && !p.bot;
          const isChooserSeat = isChoosing && p.seat === game.chooserSeat;
          return (
            <div
              key={p.seat}
              className={[
                'nm-player',
                isMe ? 'me' : '',
                isChooserSeat ? 'chooser' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <span className="nm-player-name">
                <span className="nm-player-name-text">
                  {p.name}
                  {isMe && ' (나)'}
                </span>
                {p.bot && <span className="ui-tag">봇</span>}
                {offline && <span className="ui-tag">끊김</span>}
              </span>
              <span className="nm-player-meta">
                {isPicking && (
                  <span className={`nm-pick-status ${p.picked ? 'done' : ''}`}>
                    {p.picked ? '제출' : '고르는 중'}
                  </span>
                )}
                {isChooserSeat && (
                  <span className="nm-pick-status">행 고르는 중</span>
                )}
                <span className="nm-penalty">
                  벌점 <b>{p.penalty}</b>
                </span>
              </span>
            </div>
          );
        })}
      </div>

      {/* 내 손패 — 미니 실물 카드 오름차순, 탭 선택 → 확인 바 제출 */}
      {!isSpectator && hand.length > 0 && (
        <div className="nm-hand-wrap">
          <span className="nm-hand-label">내 손패 {hand.length}장</span>
          <div className="nm-hand">
            {hand.map((card) => (
              <button
                key={card}
                type="button"
                className={[
                  'nm-hand-card',
                  `tier-${nmCardTier(card)}`,
                  selectedCard === card ? 'selected' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                disabled={!canPick}
                onClick={() =>
                  setSelectedCard((prev) => (prev === card ? null : card))
                }
              >
                <span className="nm-card-value">{card}</span>
                <NMBulls card={card} />
              </button>
            ))}
          </div>
          {canPick && selectedCard !== null && (
            <div className="nm-submit-bar">
              <span className="nm-submit-text">
                {selectedCard}번 카드 · 벌점 {nmBullheads(selectedCard)}
              </span>
              <button
                type="button"
                className="nm-submit-button"
                onClick={handleSubmitPick}
              >
                제출
              </button>
            </div>
          )}
        </div>
      )}
      {isSpectator && (
        <p className="nm-spectator-note">
          관전 중입니다. 손패는 보이지 않습니다.
        </p>
      )}
    </div>
  );
}
