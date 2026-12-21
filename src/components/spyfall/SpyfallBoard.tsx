import { useEffect, useState } from 'react';
import type { SPEvent, SPGameState } from '../../types/spyfall';
import type { SPToast } from '../../hooks/useSpyfallGameState';
import './SpyfallBoard.css';

interface SpyfallBoardProps {
  game: SPGameState;
  toasts: SPToast[];
  onGuess: (location: string) => void;
  onVote: (target: number) => void;
}

// 이벤트 토스트 문구 — 서버 message 우선, 없으면 kind 로 조립
function toastText(event: SPEvent, game: SPGameState): string {
  if (event.message) return event.message;
  const name = (seat?: number) =>
    // 퇴장 이벤트는 스냅샷에서 좌석이 이미 빠진 뒤라 이벤트의 name 이 우선
    game.players.find((p) => p.seat === seat)?.name ?? event.name ?? '?';

  switch (event.kind) {
    case 'joined':
      return `${name(event.seat)}님이 입장했습니다`;
    case 'left':
      return `${name(event.seat)}님이 나갔습니다`;
    case 'started':
      return '게임이 시작되었습니다';
    case 'guess':
      return '스파이가 정답을 추리했습니다';
    case 'vote_begin':
      return '스파이 투표를 시작합니다';
    case 'bot_takeover':
      return `${name(event.seat)}님 자리를 봇이 이어받습니다`;
    case 'game_over':
      return '게임이 종료되었습니다';
    // react 등 토스트로 쓰지 않는 이벤트 — 훅에서 걸러지지만 타입상 방어
    default:
      return '';
  }
}

// 남은 시간 mm:ss (음수 방지)
function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function SpyfallBoard({
  game,
  toasts,
  onGuess,
  onVote,
}: SpyfallBoardProps) {
  // 서버 endsAt(unixMillis) 기준 로컬 1초 카운트다운
  const [now, setNow] = useState(() => Date.now());
  // 스파이의 추리 후보 (탭 → 확인 흐름)
  const [guessPick, setGuessPick] = useState<string | null>(null);
  // 투표 지목 후보
  const [votePick, setVotePick] = useState<number | null>(null);
  // 비스파이 개인 소거 메모 — 로컬 전용, 서버에 보내지 않는다
  const [struck, setStruck] = useState<ReadonlySet<string>>(new Set());
  // 제출 직후 ~ 다음 스냅샷 사이의 연타 방지.
  // 서버가 거부(sp_error)해도 잠깐 뒤 풀려 재시도할 수 있다 —
  // 진짜 제출 여부는 스냅샷(voted·votes·result)이 결정한다.
  const [submitted, setSubmitted] = useState(false);
  const lockSubmit = () => {
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 2000);
  };

  const isPlaying = game.phase === 'playing';
  const isVoting = game.phase === 'voting';

  useEffect(() => {
    if ((!isPlaying && !isVoting) || game.endsAt <= 0) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    const sync = () => setNow(Date.now());
    // 백그라운드 탭 복귀 직후 낡은 시간이 보이지 않게 즉시 재동기화
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [isPlaying, isVoting, game.endsAt]);

  // 단계가 바뀌면 로컬 입력 상태를 리셋한다 (소거 메모는 유지)
  useEffect(() => {
    setGuessPick(null);
    setVotePick(null);
    setSubmitted(false);
  }, [game.phase]);

  const remaining = game.endsAt > 0 ? game.endsAt - now : 0;
  const urgent = isPlaying && game.endsAt > 0 && remaining < 60_000;

  const locations = game.locations ?? [];
  const votes = game.votes ?? [];
  const me = game.players.find((p) => p.seat === game.yourSeat);
  const myVoted =
    (me?.voted ?? false) || votes.some((v) => v.voter === game.yourSeat);

  const nameOf = (seat: number) =>
    game.players.find((p) => p.seat === seat)?.name ?? '?';

  // 관전자(yourSeat -1)는 행동 잠금 — 서버도 에러 처리하지만 UI 부터 막는다
  const isSpectator = game.yourSeat < 0;
  const canGuess = !isSpectator && isPlaying && game.isSpy && !submitted;
  // 집계 전에는 서버가 덮어쓰기를 허용한다 — 투표 후에도 다시 지목해 변경 가능
  const canVote = !isSpectator && isVoting && !submitted;

  // 장소 타일 탭 — 스파이는 추리 후보 선택, 그 외에는 개인 소거 토글
  const handleLocationTap = (loc: string) => {
    if (canGuess) {
      setGuessPick((prev) => (prev === loc ? null : loc));
      return;
    }
    setStruck((prev) => {
      const next = new Set(prev);
      if (next.has(loc)) next.delete(loc);
      else next.add(loc);
      return next;
    });
  };

  const handleTileTap = (seat: number) => {
    if (!canVote || seat === game.yourSeat) return;
    setVotePick((prev) => (prev === seat ? null : seat));
  };

  const handleConfirmGuess = () => {
    if (guessPick === null || !canGuess) return;
    lockSubmit();
    onGuess(guessPick);
    setGuessPick(null);
  };

  const handleConfirmVote = () => {
    if (votePick === null || !canVote) return;
    lockSubmit();
    onVote(votePick);
    setVotePick(null);
  };

  // 좌석별 득표 수 (공개 투표)
  const voteCount = (seat: number) =>
    votes.filter((v) => v.target === seat).length;

  const votedCount = game.players.filter((p) => p.voted).length;

  const category = game.category || '장소';

  const bannerSub = (() => {
    if (isPlaying) {
      if (game.endsAt > 0 && remaining <= 0) return '곧 투표가 시작됩니다';
      if (isSpectator) return '토론이 진행 중입니다';
      return game.isSpy
        ? '대화에서 정답을 알아내세요'
        : '정답을 들키지 않게 질문하세요';
    }
    if (isVoting) {
      if (isSpectator) return '스파이 투표 중입니다';
      if (myVoted) return '마감 전까지 다시 지목할 수 있습니다';
      return '스파이로 의심되는 사람을 지목하세요';
    }
    return '';
  })();

  // 배너의 남은 시간 — 토론은 1분, 투표는 20초 아래로 내려가면 글자색만 바뀐다
  const showTimer = (isPlaying || isVoting) && game.endsAt > 0;
  const timerUrgent = isPlaying ? urgent : remaining < 20_000;

  return (
    <div className={`sp-board${isSpectator ? ' spectator' : ''}`}>
      <div className="sp-toasts">
        {toasts.map((toast) => {
          const text = toastText(toast.event, game);
          return text ? (
            <div key={toast.id} className="sp-toast">
              {text}
            </div>
          ) : null;
        })}
      </div>

      {/* 상단 단계 배너 — 제목 옆에 남은 시간 */}
      <div className="sp-phase-banner">
        <span className="sp-phase-title">
          {isPlaying ? '토론' : '스파이 투표'}
          {showTimer && (
            <span className={`sp-timer-digits ${timerUrgent ? 'urgent' : ''}`}>
              {formatRemaining(remaining)}
            </span>
          )}
        </span>
        {bannerSub && <span className="sp-phase-sub">{bannerSub}</span>}
      </div>

      {/* 내 역할 카드 — key 교체로 등장 전환이 다시 돈다.
          관전자는 역할 카드가 없다 (isSpy false·location '' 로 와서 오해 소지). */}
      {isSpectator ? (
        <p className="sp-spectator-note">
          관전 중입니다. 비공개 정보는 보이지 않습니다.
        </p>
      ) : (
        <div
          key={`identity-${game.isSpy ? 'spy' : game.location}`}
          className="sp-identity-card"
        >
          <span className="sp-identity-caption">내 역할</span>
          {game.isSpy ? (
            <>
              <div className="sp-identity-head">
                <span className="sp-identity-name spy">스파이</span>
              </div>
              <p className="sp-identity-desc">
                {isPlaying
                  ? '정답을 모릅니다. 목록에서 골라 맞히면 승리합니다.'
                  : '정답을 모릅니다.'}
              </p>
            </>
          ) : (
            <>
              <div className="sp-identity-head">
                <span className="sp-identity-name">{game.location}</span>
                <span className="sp-faction citizen">일반인</span>
              </div>
              <p className="sp-identity-desc">스파이만 이 정답을 모릅니다.</p>
            </>
          )}
        </div>
      )}

      {/* 단어 목록 24개 */}
      <div className="sp-locations">
        <div className="sp-section-head">
          <span className="sp-section-title">{category} 목록</span>
          <span className="sp-section-hint">
            {canGuess ? '추리할 정답을 고르세요' : '누르면 줄을 긋습니다'}
          </span>
        </div>
        <div className="sp-location-grid">
          {locations.map((loc) => {
            const mine = !game.isSpy && loc === game.location;
            const picked = guessPick === loc;
            const isStruck = !picked && struck.has(loc);
            return (
              <button
                key={loc}
                type="button"
                className={[
                  'sp-location',
                  mine ? 'mine' : '',
                  picked ? 'picked' : '',
                  isStruck ? 'struck' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => handleLocationTap(loc)}
              >
                {loc}
              </button>
            );
          })}
        </div>
      </div>

      {/* 플레이어 타일 — voting 에서 탭 지목 */}
      <div className="sp-players">
        <div className="sp-section-head">
          <span className="sp-section-title">참가자</span>
          {isVoting && (
            <span className="sp-section-hint">
              투표 {votedCount}/{game.players.length}
            </span>
          )}
        </div>
        <div className="sp-player-grid">
          {game.players.map((p) => {
            const isMe = p.seat === game.yourSeat;
            const canTap = canVote && !isMe;
            const offline = !p.connected && !p.bot;
            const nVotes = isVoting ? voteCount(p.seat) : 0;
            return (
              <button
                key={p.seat}
                type="button"
                className={[
                  'sp-tile',
                  canTap ? 'selectable' : '',
                  votePick === p.seat ? 'selected' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => handleTileTap(p.seat)}
                disabled={!canTap}
              >
                <span className="sp-tile-name">
                  {p.name}
                  {isMe && ' (나)'}
                </span>
                <span className="sp-tile-badges">
                  {p.bot && <span className="ui-tag">봇</span>}
                  {isVoting && p.voted && (
                    <span className="ui-tag">투표 완료</span>
                  )}
                  {nVotes > 0 && <span className="ui-tag">{nVotes}표</span>}
                  {offline && <span className="ui-tag">끊김</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 공개 투표 현황 — 누가 누구를 지목했는지 */}
      {isVoting && votes.length > 0 && (
        <div className="sp-vote-list">
          <span className="sp-vote-list-title">투표 현황</span>
          {votes.map((v) => (
            <p key={v.voter} className="sp-vote-row">
              <span className="sp-vote-row-label">{nameOf(v.voter)}</span>→{' '}
              {nameOf(v.target)}
            </p>
          ))}
        </div>
      )}

      {/* 하단 확인 바 — 추리 확정 */}
      {canGuess && guessPick !== null && (
        <div className="sp-confirm-bar">
          <span className="sp-confirm-text">
            {guessPick}
            <span className="sp-confirm-sub">틀리면 패배합니다</span>
          </span>
          <div className="sp-confirm-actions">
            <button
              type="button"
              className="sp-confirm-button"
              onClick={handleConfirmGuess}
            >
              추리
            </button>
            <button
              type="button"
              className="sp-cancel-button"
              onClick={() => setGuessPick(null)}
            >
              취소
            </button>
          </div>
        </div>
      )}

      {/* 하단 확인 바 — 투표 확정 */}
      {canVote && votePick !== null && (
        <div className="sp-confirm-bar">
          <span className="sp-confirm-text">
            {nameOf(votePick)}님을 스파이로 지목합니다
          </span>
          <div className="sp-confirm-actions">
            <button
              type="button"
              className="sp-confirm-button"
              onClick={handleConfirmVote}
            >
              지목
            </button>
            <button
              type="button"
              className="sp-cancel-button"
              onClick={() => setVotePick(null)}
            >
              취소
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
