import { useEffect, useMemo, useState } from 'react';
import type {
  CWCard,
  CWEvent,
  CWGameState,
  CWHint,
  CWTask,
} from '../../types/crew';
import {
  CW_DEFAULT_MAX_MISSION,
  CW_FAIL_TEXT,
  CW_HINT_DESC,
  CW_HINT_LABEL,
  CW_SUIT_LABEL,
  cwCardKey,
  cwCommunicable,
  cwHintTruthful,
  cwLegalIndexes,
  cwSameCard,
  cwSortHand,
} from '../../types/crew';
import type { CWToast } from '../../hooks/useCrewGameState';
import './CrewBoard.css';

interface CrewBoardProps {
  game: CWGameState;
  toasts: CWToast[];
  // 카드 내기 — index 는 서버 yourHand 기준 인덱스
  onPlay: (index: number) => void;
  // 통신 — 손패의 색 카드 1장을 공개하며 그 색 안에서의 위치를 선언한다
  onCommunicate: (index: number, hint: CWHint) => void;
}

const HINTS: readonly CWHint[] = ['highest', 'lowest', 'only'];

// 카드 한 장 — 면 전체가 무늬 색. 숫자는 왼쪽 위, 무늬 이름은 왼쪽 아래
function CardFace({ card }: { card: CWCard }) {
  return (
    <span className={`play-card cw-card suit-${card.suit}`}>
      <span className="play-card-index">{card.rank}</span>
      <span className="play-card-note">{CW_SUIT_LABEL[card.suit]}</span>
    </span>
  );
}

// 작은 카드 (과제 목록·지난 트릭·공개 카드) — 무늬 색 면에 무늬 이름과 숫자.
// 색만으로 무늬를 가리지 않도록 이름을 함께 적는다
function MiniCard({ card }: { card: CWCard }) {
  return (
    <span
      className={`play-card mini cw-card suit-${card.suit}`}
    >
      {CW_SUIT_LABEL[card.suit]} {card.rank}
    </span>
  );
}

// 이벤트 토스트 문구 — 서버 message 우선, 없으면 kind 로 조립
function toastText(event: CWEvent, game: CWGameState): string {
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
      return '게임을 시작했습니다';
    case 'round_start':
      return `임무 ${game.mission}단계를 시작합니다`;
    case 'round_end':
      return '이번 라운드의 과제를 모두 완수했습니다';
    case 'communicate':
      return `${name(event.seat)}님이 카드를 공개했습니다`;
    case 'task_done':
      return '과제 하나를 완수했습니다';
    case 'trick_won':
      return `${name(event.seat)}님이 트릭을 가져갔습니다`;
    case 'auto_play':
      return '시간이 지나 카드를 자동으로 냈습니다';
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

export function CrewBoard({
  game,
  toasts,
  onPlay,
  onCommunicate,
}: CrewBoardProps) {
  // 낼 카드 선택 (서버 yourHand 인덱스)
  const [selected, setSelected] = useState<number | null>(null);
  // 통신 모드 — 켜면 손패 탭이 "공개할 카드 고르기"로 바뀐다
  const [commOpen, setCommOpen] = useState(false);
  const [commIndex, setCommIndex] = useState<number | null>(null);
  const [commHint, setCommHint] = useState<CWHint | null>(null);
  // 제출 직후 ~ 다음 스냅샷 사이의 연타 방지 (내기·통신 공용).
  // 서버가 거부(cw_error)해도 잠깐 뒤 풀려 재시도할 수 있다 —
  // 진짜 진행 여부는 스냅샷(currentSeat·trick)이 결정한다.
  const [submitted, setSubmitted] = useState(false);
  const lockSubmit = () => {
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 2000);
  };

  const players = game.players ?? [];
  const trick = game.trick ?? [];
  const tasks = game.tasks ?? [];
  const yourHand = game.yourHand ?? [];
  const me = players.find((p) => p.seat === game.yourSeat);
  // 관전자(yourSeat -1)는 손패·내기·통신 UI 전부 숨김
  const isSpectator = game.yourSeat < 0 || !me;
  const maxMission = game.maxMission || CW_DEFAULT_MAX_MISSION;

  // 스냅샷 컨텍스트(임무·차례·트릭 길이·단계)가 바뀌면 로컬 선택과 연타 잠금을
  // 리셋한다 — 남아 있던 선택이 다음 상황에 잘못 확정되지 않게.
  useEffect(() => {
    setSelected(null);
    setCommIndex(null);
    setCommHint(null);
    setSubmitted(false);
  }, [game.mission, game.currentSeat, trick.length, game.phase]);

  const tokenLeft = me?.tokenLeft ?? 0;
  const trickEmpty = trick.length === 0;
  // 통신은 토큰이 남아 있고 트릭이 비어 있을 때만 (트릭 시작 시점에만)
  const commAvailable =
    !isSpectator && game.phase === 'playing' && tokenLeft > 0 && trickEmpty;

  // 쓸 수 없게 된 순간 통신 모드를 닫는다 — 열린 채로 남아 손패 탭이
  // "내기"로 돌아가지 못하는 상태를 막는다
  useEffect(() => {
    if (!commAvailable) {
      setCommOpen(false);
      setCommIndex(null);
      setCommHint(null);
    }
  }, [commAvailable]);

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
  const clock = (ms: number) => {
    const s = Math.ceil(ms / 1000);
    if (s < 60) return `${s}초`;
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  const nameOf = (seat: number) =>
    players.find((p) => p.seat === seat)?.name ?? '?';

  const isPlaying = game.phase === 'playing';
  const isRoundEnd = game.phase === 'round_end';
  const isMyTurn = isPlaying && !isSpectator && game.currentSeat === game.yourSeat;

  // 따라내기 의무 — 낼 수 없는 카드는 흐리게 (서버가 최종 판정)
  const legal = useMemo(
    () => cwLegalIndexes(yourHand, game.leadSuit),
    // 손패 구성이 같으면 재계산할 필요가 없다
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [yourHand.map(cwCardKey).join('|'), game.leadSuit],
  );
  const sortedHand = useMemo(
    () => cwSortHand(yourHand),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [yourHand.map(cwCardKey).join('|')],
  );

  const canPlay = isMyTurn && !submitted && !commOpen;
  const canCommunicate = commAvailable && !submitted;

  const handleHandTap = (index: number) => {
    if (commOpen) {
      if (!canCommunicate || !cwCommunicable(yourHand, index)) return;
      setCommIndex((prev) => (prev === index ? null : index));
      setCommHint(null);
      return;
    }
    if (!canPlay || !legal.has(index)) return;
    setSelected((prev) => (prev === index ? null : index));
  };

  const handleConfirmPlay = () => {
    if (selected === null || !canPlay) return;
    lockSubmit();
    onPlay(selected);
    setSelected(null);
  };

  const handleReveal = () => {
    if (commIndex === null || commHint === null || !canCommunicate) return;
    if (!cwHintTruthful(yourHand, commIndex, commHint)) return;
    lockSubmit();
    onCommunicate(commIndex, commHint);
    setCommOpen(false);
    setCommIndex(null);
    setCommHint(null);
  };

  // ---------- 임무 ----------
  const doneCount = tasks.filter((t) => t.done).length;
  // 이번 트릭에 나와 있는 과제 카드 = 지금 이 순간 승패가 갈리는 카드
  const liveTaskKeys = new Set(
    trick
      .map((t) => cwCardKey(t.card))
      .filter((key) => tasks.some((task) => cwCardKey(task) === key)),
  );
  const isLive = (task: CWTask) => liveTaskKeys.has(cwCardKey(task));
  const remainingOf = (seat: number) =>
    tasks.filter((t) => t.seat === seat && !t.done).length;

  // 실패는 곧바로 게임 종료지만, round_end 스냅샷에 실패가 실려 와도 죽지 않게
  const failedReason = game.result?.failedReason ?? '';
  const roundFailed = game.result != null && !game.result.cleared && failedReason !== '';

  const headline = (() => {
    if (isRoundEnd)
      return roundFailed
        ? `임무 ${game.mission}단계 실패`
        : `임무 ${game.mission}단계 완수`;
    if (isMyTurn) return '내 차례입니다';
    return `${nameOf(game.currentSeat)}님 차례입니다`;
  })();

  // 지금 할 일 한 가지 — 없으면 빈 문자열 (줄을 그리지 않는다)
  const subline = (() => {
    // roundFailed 가 참이면 failedReason 은 이미 '' 이 아니다
    if (isRoundEnd && roundFailed)
      return game.result?.message ?? CW_FAIL_TEXT[failedReason];
    if (isRoundEnd)
      return game.mission < maxMission
        ? `잠시 후 ${game.mission + 1}단계가 시작됩니다`
        : '마지막 단계까지 완수했습니다';
    if (isSpectator) return '관전 중입니다. 손패는 보이지 않습니다.';
    if (isMyTurn) {
      // 리드 색이 손에 있으면 그 색만 낼 수 있다 (cwLegalIndexes 와 같은 규칙)
      const lead = game.leadSuit;
      return lead !== '' && yourHand.some((c) => c.suit === lead)
        ? `${CW_SUIT_LABEL[lead]} 카드를 내야 합니다`
        : '아무 카드나 낼 수 있습니다';
    }
    return '';
  })();

  return (
    <div className="cw-scope cw-board">
      <div className="cw-toasts">
        {toasts.map((toast) => (
          <div key={toast.id} className="cw-toast">
            {toastText(toast.event, game)}
          </div>
        ))}
      </div>

      {/* 상단 — 누구 차례 · 남은 시간, 그 아래 임무 단계와 사령관 */}
      <div className="cw-status-bar">
        <div className="cw-status-row">
          <span className="cw-status-title">{headline}</span>
          {game.endsAt > 0 && (
            <span className="cw-timer">{clock(remaining)}</span>
          )}
        </div>
        {subline && <span className="cw-status-sub">{subline}</span>}
        <span className="cw-status-meta">
          임무 {game.mission}/{maxMission}단계 · 사령관{' '}
          {nameOf(game.commanderSeat)}
        </span>
      </div>

      {/* 과제 패널 — 누가 어떤 카드를 따내야 하는가 */}
      <div className="cw-missions">
        <div className="cw-section-head">
          <span className="cw-section-title">과제</span>
          <span className="cw-section-note">
            {doneCount}/{tasks.length}
          </span>
        </div>

        {tasks.length === 0 ? (
          <p className="cw-empty-note">과제가 없습니다</p>
        ) : (
          <ul className="cw-mission-list">
            {tasks.map((task) => {
              const mine = !isSpectator && task.seat === game.yourSeat;
              const live = !task.done && isLive(task);
              return (
                <li
                  key={`${cwCardKey(task)}-${task.seat}`}
                  className={`cw-mission-item ${task.done ? 'done' : ''}`}
                >
                  <MiniCard card={task} />
                  <span className="cw-mission-owner">
                    {nameOf(task.seat)}
                    {mine && ' (나)'}
                  </span>
                  {task.done ? (
                    <span className="ui-tag">완료</span>
                  ) : live ? (
                    <span className="ui-tag">진행 중</span>
                  ) : (
                    <span className="cw-mission-state">미완료</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* 중앙 트릭 */}
      <div className="cw-trick-panel">
        <div className="cw-section-head">
          <span className="cw-section-title">이번 트릭</span>
          {game.leadSuit !== '' && (
            <span className="cw-section-note">
              리드{' '}
              <span className={`cw-lead suit-${game.leadSuit}`}>
                {CW_SUIT_LABEL[game.leadSuit]}
              </span>
            </span>
          )}
        </div>

        <div className="cw-trick-row">
          {trick.length === 0 && (
            <span className="cw-empty-note">
              {nameOf(game.currentSeat)}님이 첫 카드를 냅니다
            </span>
          )}
          {trick.map((t, i) => {
            const isTask = tasks.some((task) => cwSameCard(task, t.card));
            return (
              <div
                key={`${t.seat}-${cwCardKey(t.card)}-${i}`}
                className="cw-trick-slot"
              >
                <CardFace card={t.card} />
                <span className="cw-trick-name">{nameOf(t.seat)}</span>
                {isTask && <span className="ui-tag">과제</span>}
              </div>
            );
          })}
        </div>

        {game.lastTrick && (
          <div className="cw-last-trick">
            <span className="cw-last-trick-label">
              지난 트릭 · {nameOf(game.lastTrick.winnerSeat)} 획득
            </span>
            <span className="cw-last-trick-cards">
              {(game.lastTrick.cards ?? []).map((t, i) => (
                <MiniCard
                  key={`${t.seat}-${cwCardKey(t.card)}-${i}`}
                  card={t.card}
                />
              ))}
            </span>
          </div>
        )}
      </div>

      {/* 좌석 스트립 — 남은 장수 · 통신 토큰 · 남은 과제 · 공개 카드 */}
      <div className="cw-seats">
        {players.map((p) => {
          const isMe = !isSpectator && p.seat === game.yourSeat;
          const offline = !p.connected && !p.bot;
          const revealed = p.revealed ?? null;
          const left = remainingOf(p.seat);
          return (
            <div
              key={p.seat}
              className={[
                'cw-seat',
                p.seat === game.currentSeat ? 'active' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <div className="cw-seat-head">
                <span className="cw-seat-name">
                  {p.name}
                  {isMe && ' (나)'}
                </span>
                {p.bot && <span className="ui-tag">봇</span>}
                {p.seat === game.commanderSeat && (
                  <span className="ui-tag">사령관</span>
                )}
                {offline && <span className="ui-tag">끊김</span>}
              </div>

              <span className="cw-seat-meta">
                {p.handCount}장 · {p.tokenLeft > 0 ? '통신 가능' : '통신 완료'}{' '}
                · {left === 0 ? '과제 없음' : `과제 ${left}개`}
              </span>

              {revealed && (
                <span className="cw-reveal" title={CW_HINT_DESC[revealed.hint]}>
                  <MiniCard card={revealed.card} />
                  <span className="cw-reveal-hint">
                    {CW_HINT_LABEL[revealed.hint]}
                  </span>
                </span>
              )}
            </div>
          );
        })}
      </div>

      {!isSpectator && (
        <>
          {/* 통신 바 — 토큰이 남아 있고 트릭이 비어 있을 때만 */}
          {isPlaying && tokenLeft > 0 && (
            <div className="cw-comm-bar">
              <div className="cw-section-head">
                <span className="cw-section-title">통신</span>
                <span className="cw-section-note">
                  {trickEmpty
                    ? '라운드에 한 번'
                    : '다음 트릭이 시작될 때 쓸 수 있습니다'}
                </span>
              </div>

              {!commOpen ? (
                <button
                  type="button"
                  className="cw-option-button"
                  onClick={() => setCommOpen(true)}
                  disabled={!canCommunicate}
                >
                  카드 공개
                </button>
              ) : (
                <>
                  <p className="cw-comm-step">
                    {commIndex === null
                      ? '손패에서 공개할 카드를 고르세요'
                      : '이 카드의 위치를 고르세요'}
                  </p>

                  {/* 스냅샷이 손패를 바꾼 직후의 한 프레임을 방어한다 */}
                  {commIndex !== null && yourHand[commIndex] && (
                    <div className="cw-comm-picked">
                      <MiniCard card={yourHand[commIndex]} />
                      <span className="cw-comm-picked-text">
                        {CW_SUIT_LABEL[yourHand[commIndex].suit]}{' '}
                        {yourHand[commIndex].rank}
                      </span>
                    </div>
                  )}

                  <div className="cw-hint-row">
                    {HINTS.map((hint) => {
                      const ok =
                        commIndex !== null &&
                        cwHintTruthful(yourHand, commIndex, hint);
                      return (
                        <button
                          key={hint}
                          type="button"
                          className={`cw-option-button ${
                            commHint === hint ? 'on' : ''
                          }`}
                          onClick={() => setCommHint(hint)}
                          disabled={!ok}
                          title={
                            commIndex === null
                              ? '먼저 카드를 고르세요'
                              : ok
                                ? CW_HINT_DESC[hint]
                                : '이 카드로는 거짓이 되는 선언입니다'
                          }
                        >
                          {CW_HINT_LABEL[hint]}
                        </button>
                      );
                    })}
                  </div>

                  <div className="cw-comm-actions">
                    <button
                      type="button"
                      className="cw-primary-button"
                      onClick={handleReveal}
                      disabled={
                        commIndex === null ||
                        commHint === null ||
                        !canCommunicate
                      }
                    >
                      공개
                    </button>
                    <button
                      type="button"
                      className="cw-option-button"
                      onClick={() => {
                        setCommOpen(false);
                        setCommIndex(null);
                        setCommHint(null);
                      }}
                    >
                      취소
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* 내 손패 — 색별 정렬, 낼 수 없는 카드는 흐림 */}
          <div className="cw-my-hand">
            <div className="cw-section-head">
              <span className="cw-section-title">내 손패</span>
              <span className="cw-section-note">{yourHand.length}장</span>
            </div>
            <div className="cw-hand-row">
              {sortedHand.map(({ card, index }, i) => {
                const prev = i > 0 ? sortedHand[i - 1].card : null;
                const suitBreak = prev !== null && prev.suit !== card.suit;
                const isTask = tasks.some((t) => cwSameCard(t, card));
                const mineTask = tasks.some(
                  (t) => cwSameCard(t, card) && t.seat === game.yourSeat,
                );
                const dim = commOpen
                  ? !cwCommunicable(yourHand, index)
                  : isMyTurn && !legal.has(index);
                const active = commOpen
                  ? commIndex === index
                  : selected === index;
                const clickable = commOpen
                  ? cwCommunicable(yourHand, index)
                  : canPlay && legal.has(index);
                return (
                  <button
                    key={`${cwCardKey(card)}-${index}`}
                    type="button"
                    className={[
                      'play-card',
                      'cw-card',
                      'cw-hand-card',
                      `suit-${card.suit}`,
                      suitBreak ? 'suit-break' : '',
                      dim ? 'dimmed' : '',
                      active ? 'selected' : '',
                      clickable ? 'clickable' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => handleHandTap(index)}
                    disabled={!clickable}
                    aria-pressed={active}
                    aria-label={`${CW_SUIT_LABEL[card.suit]} ${card.rank}${
                      isTask ? ' (과제 카드)' : ''
                    }`}
                  >
                    <span className="play-card-index">{card.rank}</span>
                    <span className="play-card-note">
                      {CW_SUIT_LABEL[card.suit]}
                    </span>
                    {isTask && (
                      <span className="cw-hand-task-dot">
                        {mineTask ? '★' : '•'}
                      </span>
                    )}
                  </button>
                );
              })}
              {yourHand.length === 0 && (
                <span className="cw-empty-note">손패가 없습니다</span>
              )}
            </div>
            {/* 손에 과제 카드가 있을 때만 표시 뜻을 적는다 */}
            {yourHand.some((c) => tasks.some((t) => cwSameCard(t, c))) && (
              <p className="cw-hand-legend">★ 내 과제, • 다른 사람의 과제</p>
            )}
          </div>
        </>
      )}

      {/* 하단 확정 바 — 카드 탭 후 내기 확정 */}
      {selected !== null && canPlay && yourHand[selected] && (
        <div className="cw-confirm-bar">
          <span className="cw-confirm-text">
            <MiniCard card={yourHand[selected]} />
            {`${CW_SUIT_LABEL[yourHand[selected].suit]} ${
              yourHand[selected].rank
            }`}
          </span>
          <div className="cw-confirm-actions">
            <button
              type="button"
              className="cw-confirm-button"
              onClick={handleConfirmPlay}
            >
              내기
            </button>
            <button
              type="button"
              className="cw-option-button"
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
