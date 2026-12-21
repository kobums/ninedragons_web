import { useEffect, useState } from 'react';
import type {
  IDEvent,
  IDGameState,
  IDPlayerView,
  IDRole,
} from '../../types/insider';
import { ID_ROLE_LABEL } from '../../types/insider';
import type { IDToast } from '../../hooks/useInsiderGameState';
import './InsiderBoard.css';

interface InsiderBoardProps {
  game: IDGameState;
  toasts: IDToast[];
  // 마스터 전용 — 누군가 정답을 말했다
  onCorrect: () => void;
  // 마스터 전용 — 토론을 끝내고 투표를 연다
  onOpenVote: () => void;
  onVote: (seat: number) => void;
}

// 역할 카드의 한 줄 안내
const ROLE_DESC: Record<Exclude<IDRole, ''>, string> = {
  master: '질문에 예, 아니오로만 답하세요. 정체는 모두에게 공개됩니다.',
  insider: '테마를 알고 있습니다. 들키지 않고 정답이 나오게 유도하세요.',
  citizen: '질문으로 테마를 맞히고 인사이더를 찾으세요.',
};

// 이벤트 토스트 문구 — 서버 message 우선, 없으면 kind 로 조립
function toastText(event: IDEvent, game: IDGameState): string {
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
    case 'correct':
      return '정답이 나왔습니다. 토론을 시작하세요';
    case 'vote_begin':
      return '투표를 시작합니다';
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

export function InsiderBoard({
  game,
  toasts,
  onCorrect,
  onOpenVote,
  onVote,
}: InsiderBoardProps) {
  // 타일 탭 → 확인 흐름의 로컬 선택 상태
  const [selected, setSelected] = useState<number | null>(null);
  // 제출 직후 ~ 다음 스냅샷 사이의 연타 방지 (마스터 버튼·투표 공용).
  // 서버가 거부(id_error)해도 잠깐 뒤 풀려 재시도할 수 있다 —
  // 진짜 제출 여부는 스냅샷(voted·phase)이 결정한다.
  const [submitted, setSubmitted] = useState(false);
  const lockSubmit = () => {
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 2000);
  };

  // 단계가 바뀌면 로컬 입력 상태를 리셋한다 (스냅샷 컨텍스트 변경 방어)
  useEffect(() => {
    setSelected(null);
    setSubmitted(false);
  }, [game.phase]);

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

  const players = game.players ?? [];
  const me = players.find((p) => p.seat === game.yourSeat);
  // 관전자(yourSeat -1)는 행동 UI 전부 숨김
  const isSpectator = game.yourSeat < 0 || !me;
  const role = game.yourRole;
  const isMaster = !isSpectator && role === 'master';
  const isQuestion = game.phase === 'question';
  const isDiscussion = game.phase === 'discussion';
  const isVoting = game.phase === 'voting';
  // 개표 완료 여부 — result 가 채워지면 투표 타일 대신 개표 결과를 그린다
  const counted = isVoting && game.result != null;

  const nameOf = (seat: number) =>
    players.find((p) => p.seat === seat)?.name ?? '?';

  const canVote = isVoting && !isSpectator && !counted && !(me?.voted ?? false) && !submitted;

  const handleTileTap = (p: IDPlayerView) => {
    if (!canVote) return;
    setSelected((prev) => (prev === p.seat ? null : p.seat));
  };

  const handleConfirmVote = () => {
    if (selected === null || !canVote) return;
    lockSubmit();
    onVote(selected);
    setSelected(null);
  };

  const handleCorrect = () => {
    if (submitted) return;
    lockSubmit();
    onCorrect();
  };

  const handleOpenVote = () => {
    if (submitted) return;
    lockSubmit();
    onOpenVote();
  };

  const votedCount = players.filter((p) => p.voted).length;

  // 단계별 제목·안내
  const phaseTitle = isQuestion
    ? '질문 타임'
    : isDiscussion
      ? '토론 타임'
      : counted
        ? '개표'
        : '투표';
  const phaseSub = (() => {
    if (isQuestion) {
      if (isSpectator)
        return `${nameOf(game.masterSeat)}님에게 질문해 테마를 맞히고 있습니다`;
      if (isMaster) return '누군가 정답을 말하면 정답 나옴을 누르세요';
      return `음성으로 ${nameOf(game.masterSeat)}님에게 질문해 테마를 맞히세요`;
    }
    if (isDiscussion) {
      if (isSpectator) return '정답자가 인사이더인지 토론하고 있습니다';
      if (isMaster) return '토론이 끝나면 투표를 시작하세요';
      return '정답자가 인사이더인지 음성으로 토론하세요';
    }
    if (counted) return '';
    if (isSpectator) return '인사이더를 지목하고 있습니다';
    if (me?.voted) return '다른 사람의 투표를 기다리고 있습니다';
    return '인사이더로 의심되는 사람을 지목하세요';
  })();

  // 개표 결과 — 득표 내림차순 정렬
  const tally = counted
    ? [...players].sort((a, b) => (b.votes ?? 0) - (a.votes ?? 0))
    : [];
  const maxVotes = tally.length > 0 ? (tally[0].votes ?? 0) : 0;

  return (
    <div className={`id-board${isSpectator ? ' spectator' : ''}`}>
      <div className="id-toasts">
        {toasts.map((toast) => {
          const text = toastText(toast.event, game);
          return text ? (
            <div key={toast.id} className="id-toast">
              {text}
            </div>
          ) : null;
        })}
      </div>

      {/* 상단 단계 배너 */}
      <div className="id-phase-banner">
        <span className="id-phase-title">
          {phaseTitle}
          {game.endsAt > 0 && (
            <span className={`id-timer ${remaining < 20_000 ? 'urgent' : ''}`}>
              {mmss(remaining)}
            </span>
          )}
        </span>
        {phaseSub && <span className="id-phase-sub">{phaseSub}</span>}
      </div>

      {/* 내 역할 카드 — 첫 배정 시 key 교체로 등장 전환이 다시 돈다 */}
      {!isSpectator && role !== '' && (
        <div key={`role-${role}`} className="id-role-card">
          <span className="id-role-label">내 역할</span>
          <div className="id-role-head">
            <span
              className={`id-role-name ${role === 'insider' ? 'insider' : 'citizen'}`}
            >
              {ID_ROLE_LABEL[role]}
            </span>
          </div>
          <p className="id-role-desc">{ROLE_DESC[role]}</p>
        </div>
      )}
      {isSpectator && (
        <p className="id-spectator-note">
          관전 중입니다. 비공개 정보는 보이지 않습니다.
        </p>
      )}

      {/* 제시어 카드 — 마스터·인사이더에게만 (은닉 스냅샷: 그 외에는 word 부재) */}
      {!isSpectator && game.word && (
        <div className="id-word-card">
          <span className="id-word-label">테마</span>
          <span className="id-word">{game.word}</span>
        </div>
      )}

      {/* 마스터 전용 진행 버튼 */}
      {isMaster && isQuestion && (
        <button
          type="button"
          className="id-master-button"
          onClick={handleCorrect}
          disabled={submitted}
        >
          정답 나옴
        </button>
      )}
      {isMaster && isDiscussion && (
        <button
          type="button"
          className="id-master-button"
          onClick={handleOpenVote}
          disabled={submitted}
        >
          투표 시작
        </button>
      )}

      {/* 개표 결과 — 득표 순 */}
      {counted ? (
        <div className="id-tally">
          <span className="id-tally-title">개표 결과</span>
          {tally.map((p) => (
            <p key={p.seat} className="id-tally-row">
              <span className="id-tally-votes">{p.votes ?? 0}표</span>
              <span className="id-tally-name">
                {p.name}
                {p.seat === game.yourSeat && ' (나)'}
              </span>
              {p.seat === game.masterSeat && (
                <span className="ui-tag">마스터</span>
              )}
              {(p.votes ?? 0) === maxVotes && maxVotes > 0 && (
                <span className="ui-tag">최다 득표</span>
              )}
            </p>
          ))}
        </div>
      ) : (
        /* 플레이어 타일 그리드 — 투표 단계엔 탭해서 지목 */
        <div className="id-grid">
          {players.map((p) => {
            const canTap = canVote;
            const isMe = p.seat === game.yourSeat;
            const offline = !p.connected && !p.bot;
            return (
              <button
                key={p.seat}
                type="button"
                className={[
                  'id-tile',
                  canTap ? 'selectable' : '',
                  selected === p.seat ? 'selected' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => handleTileTap(p)}
                disabled={!canTap}
              >
                <span className="id-tile-name">
                  {p.name}
                  {isMe && ' (나)'}
                </span>
                <span className="id-tile-badges">
                  {p.seat === game.masterSeat && (
                    <span className="ui-tag">마스터</span>
                  )}
                  {p.bot && <span className="ui-tag">봇</span>}
                  {isVoting && p.voted && (
                    <span className="ui-tag">투표 완료</span>
                  )}
                  {offline && <span className="ui-tag">끊김</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* 투표 진행 현황 */}
      {isVoting && !counted && (
        <p className="id-vote-pending">
          제출 {votedCount}/{players.length}
        </p>
      )}

      {/* 하단 확인 바 — 타일 탭 후 확정 */}
      {selected !== null && canVote && (
        <div className="id-confirm-bar">
          <span className="id-confirm-text">
            {nameOf(selected)}님을 인사이더로 지목합니다
          </span>
          <div className="id-confirm-actions">
            <button
              type="button"
              className="id-confirm-button"
              onClick={handleConfirmVote}
            >
              지목
            </button>
            <button
              type="button"
              className="id-cancel-button"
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
