import { useEffect, useState } from 'react';
import type { AVEvent, AVGameState, AVPlayerView, AVRole } from '../../types/avalon';
import { AV_ROLE_LABEL, isEvilRole } from '../../types/avalon';
import type { AVToast } from '../../hooks/useAvalonGameState';
import './AvalonBoard.css';

interface AvalonBoardProps {
  game: AVGameState;
  toasts: AVToast[];
  onPick: (seats: number[]) => void;
  onTeamVote: (approve: boolean) => void;
  onQuest: (success: boolean) => void;
  onAssassinate: (seat: number) => void;
}

// 역할 카드의 한 줄 안내
const ROLE_DESC: Record<Exclude<AVRole, ''>, string> = {
  merlin: '악의 세력을 알고 있습니다. 정체를 들키면 암살당합니다.',
  good: '원정을 성공시키세요.',
  assassin: '원정을 실패시키세요. 선이 3승 하면 멀린을 암살합니다.',
  evil: '정체를 숨기고 원정을 실패시키세요.',
};

const PHASE_LABEL: Record<string, string> = {
  team_pick: '원정대 지명',
  team_vote: '원정대 투표',
  quest: '원정 수행',
  assassin: '멀린 암살',
  game_over: '게임 종료',
};

// 이벤트 토스트 문구 — 서버 message 우선, 없으면 kind 로 조립
function toastText(event: AVEvent, game: AVGameState): string {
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
    case 'bot_takeover':
      return `${name(event.seat)}님 자리를 봇이 이어받습니다`;
    case 'game_over':
      return '게임이 종료되었습니다';
    default:
      return '';
  }
}

export function AvalonBoard({
  game,
  toasts,
  onPick,
  onTeamVote,
  onQuest,
  onAssassinate,
}: AvalonBoardProps) {
  // 리더의 원정대 로컬 선택 (확정 전까지 서버에 안 나간다)
  const [pickSelected, setPickSelected] = useState<number[]>([]);
  // 원정 카드 로컬 선택 (탭 → 확인 흐름)
  const [questCard, setQuestCard] = useState<'success' | 'fail' | null>(null);
  // 암살 대상 로컬 선택
  const [assassinSelected, setAssassinSelected] = useState<number | null>(null);
  // 제출 직후 ~ 다음 스냅샷 사이의 연타 방지.
  // 서버가 거부(av_error)해도 잠깐 뒤 풀려 재시도할 수 있다 —
  // 진짜 제출 여부는 스냅샷(votedTeam·questDone·phase)이 결정한다.
  const [submitted, setSubmitted] = useState(false);
  const lockSubmit = () => {
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 2000);
  };

  // 단계·라운드·리더가 바뀌면 로컬 입력 상태를 리셋한다
  useEffect(() => {
    setPickSelected([]);
    setQuestCard(null);
    setAssassinSelected(null);
    setSubmitted(false);
  }, [game.phase, game.round, game.rejectCount, game.leaderSeat]);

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

  const me = game.players.find((p) => p.seat === game.yourSeat);
  const role = game.yourRole;
  const amEvil = isEvilRole(role);
  const evilSet = new Set(game.evilSeats ?? []);
  const isLeader = game.leaderSeat === game.yourSeat;
  const isPick = game.phase === 'team_pick';
  const isVote = game.phase === 'team_vote';
  const isQuest = game.phase === 'quest';
  const isAssassin = game.phase === 'assassin';

  // 서버가 빈 목록을 null 로 보내는 회귀가 있어도 죽지 않게 방어한다
  const questSizes = game.questSizes ?? [];
  const results = game.results ?? [];
  const requiredSize = questSizes[game.round - 1] ?? 0;
  const teamSet = new Set(game.team ?? []);
  const teamVotes = game.teamVotes ?? [];
  const playerCount = game.players.length;
  // 7인 이상의 4라운드만 실패 2장이어야 원정 실패
  const twoFailRound = playerCount >= 7 ? 4 : 0;

  const nameOf = (seat: number) =>
    game.players.find((p) => p.seat === seat)?.name ?? '?';

  const myVoted = me?.votedTeam ?? false;
  const myQuestDone = me?.questDone ?? false;
  const amOnTeam = me?.onTeam ?? false;
  const votedCount = game.players.filter((p) => p.votedTeam).length;
  const questDoneCount = game.players.filter((p) => p.questDone).length;

  // 관전자(yourSeat -1)는 행동 잠금 — 서버도 에러 처리하지만 UI 부터 막는다
  const isSpectator = game.yourSeat < 0;
  const canPick = isPick && isLeader && !submitted;
  const canVote = !isSpectator && isVote && !myVoted && !submitted;
  const canQuest = isQuest && amOnTeam && !myQuestDone && !submitted;

  // 리더의 타일 탭 — 정원까지 선택, 이미 뽑은 타일은 다시 탭해 해제
  const togglePick = (seat: number) => {
    setPickSelected((prev) =>
      prev.includes(seat)
        ? prev.filter((s) => s !== seat)
        : prev.length < requiredSize
          ? [...prev, seat]
          : prev,
    );
  };

  const selectable = (p: AVPlayerView): boolean => {
    if (!canPick) return false;
    // 정원이 찼으면 해제만 가능
    return pickSelected.includes(p.seat) || pickSelected.length < requiredSize;
  };

  const handleConfirmPick = () => {
    if (pickSelected.length !== requiredSize) return;
    lockSubmit();
    onPick(pickSelected);
  };

  const handleVote = (approve: boolean) => {
    if (!canVote) return;
    lockSubmit();
    onTeamVote(approve);
  };

  const handleConfirmQuest = () => {
    if (!canQuest || questCard === null) return;
    lockSubmit();
    onQuest(questCard === 'success');
    setQuestCard(null);
  };

  const handleConfirmAssassinate = () => {
    if (assassinSelected === null || submitted) return;
    lockSubmit();
    onAssassinate(assassinSelected);
  };

  // 직전 원정 결과 배너의 성공/실패 판정 — 결과 배열이 근거,
  // 없으면 실패 장수로 보수적으로 유추한다
  const lastOutcome =
    results.length > 0
      ? results[results.length - 1]
      : game.lastQuest && game.lastQuest.fails > 0
        ? 'evil'
        : 'good';

  // 상단 배너 보조 문구
  const bannerSub = (() => {
    if (isPick) {
      if (isLeader)
        return `원정대 ${requiredSize}명을 지명하세요 · ${pickSelected.length}/${requiredSize}`;
      return `${nameOf(game.leaderSeat)}님이 원정대를 지명하고 있습니다`;
    }
    if (isVote) {
      if (isSpectator) return '원정대 투표 중입니다';
      if (myVoted) return '다른 사람의 투표를 기다리고 있습니다';
      return '원정대에 찬성하거나 반대하세요';
    }
    if (isQuest) {
      if (amOnTeam) {
        if (myQuestDone) return '다른 원정대원을 기다리고 있습니다';
        return '원정 카드를 제출하세요';
      }
      return '원정대가 원정을 수행하고 있습니다';
    }
    if (isAssassin) {
      if (role === 'assassin') return '멀린을 지목하세요';
      return '암살자가 멀린을 찾고 있습니다';
    }
    return '';
  })();

  return (
    <div className={`av-board${isSpectator ? ' spectator' : ''}`}>
      <div className="av-toasts">
        {toasts.map((toast) => {
          const text = toastText(toast.event, game);
          return text ? (
            <div key={toast.id} className="av-toast">
              {text}
            </div>
          ) : null;
        })}
      </div>

      {/* 상단 단계 배너 */}
      <div className="av-phase-banner">
        <span className="av-phase-title">
          라운드 {game.round}/5 · {PHASE_LABEL[game.phase] ?? game.phase}
          {game.endsAt > 0 && (
            <span className={`av-deadline ${remaining < 20_000 ? 'urgent' : ''}`}>
              {mmss(remaining)}
            </span>
          )}
        </span>
        {bannerSub && <span className="av-phase-sub">{bannerSub}</span>}
      </div>

      {/* 원정 트랙 — 원 5개 + 부결 트래커 */}
      <div className="av-track-wrap">
        <div className="av-quest-track">
          {questSizes.map((size, i) => {
            const result = results[i];
            const current = !result && i + 1 === game.round;
            return (
              <div key={i} className="av-quest-slot">
                <div
                  className={[
                    'av-quest-circle',
                    result === 'good' ? 'good' : '',
                    result === 'evil' ? 'evil' : '',
                    current ? 'current' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {result === 'good' ? '✓' : result === 'evil' ? '✕' : size}
                </div>
                {twoFailRound === i + 1 && (
                  <span className="av-two-fail-mark">실패 2장</span>
                )}
              </div>
            );
          })}
        </div>
        <div className="av-reject-track">
          <span className="av-reject-label">부결 {game.rejectCount}/5</span>
          {Array.from({ length: 5 }).map((_, i) => (
            <span
              key={i}
              className={[
                'av-reject-cell',
                i < game.rejectCount ? 'filled' : '',
                i === 4 ? 'last' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            />
          ))}
        </div>
        {/* 직전 원정 결과 — 새 결과마다 key 교체로 등장 전환이 다시 돈다 */}
        {game.lastQuest && (
          <p key={`quest-result-${results.length}`} className="av-last-quest">
            지난 원정{' '}
            <span className={`av-faction ${lastOutcome}`}>
              {lastOutcome === 'good' ? '성공' : '실패'}
            </span>
            <span className="av-last-quest-count">
              실패 카드 {game.lastQuest.fails}/{game.lastQuest.size}장
            </span>
          </p>
        )}
      </div>

      {/* 내 역할 카드 — 첫 배정 시 key 교체로 등장 연출이 다시 돈다 */}
      {role !== '' && (
        <div key={`role-${role}`} className="av-role-card">
          <span className="av-role-label">내 역할</span>
          <div className="av-role-head">
            <span className="av-role-name">{AV_ROLE_LABEL[role]}</span>
            <span className={`av-faction ${amEvil ? 'evil' : 'good'}`}>
              {amEvil ? '악' : '선'}
            </span>
          </div>
          <p className="av-role-desc">{ROLE_DESC[role]}</p>
          {evilSet.size > 0 && (role === 'merlin' || amEvil) && (
            <p className="av-role-mates">
              <span className="av-role-mates-label">
                {role === 'merlin' ? '악의 세력' : '동료'}
              </span>
              {[...evilSet]
                .filter((seat) => seat !== game.yourSeat)
                .map((seat) => nameOf(seat))
                .join(', ')}
            </p>
          )}
        </div>
      )}

      {/* 플레이어 타일 그리드 */}
      <div className="av-grid">
        {game.players.map((p) => {
          const canTap = selectable(p);
          const isMe = p.seat === game.yourSeat;
          const offline = !p.connected && !p.bot;
          const picked = canPick
            ? pickSelected.includes(p.seat)
            : teamSet.has(p.seat) || p.onTeam;
          const evilMark = evilSet.has(p.seat) && !isMe;
          return (
            <button
              key={p.seat}
              type="button"
              className={[
                'av-tile',
                canTap ? 'selectable' : '',
                picked ? 'picked' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => canTap && togglePick(p.seat)}
              disabled={!canTap}
            >
              <span className="av-tile-name">
                {p.name}
                {isMe && ' (나)'}
              </span>
              <span className="av-tile-badges">
                {p.seat === game.leaderSeat && (
                  <span className="ui-tag">대표</span>
                )}
                {p.bot && <span className="ui-tag">봇</span>}
                {evilMark && (
                  <span className="av-faction evil">
                    {amEvil ? '동료' : '악'}
                  </span>
                )}
                {picked && <span className="ui-tag">원정대</span>}
                {isVote && p.votedTeam && (
                  <span className="ui-tag">투표 완료</span>
                )}
                {isQuest && p.questDone && (
                  <span className="ui-tag">제출 완료</span>
                )}
                {offline && <span className="ui-tag">끊김</span>}
              </span>
            </button>
          );
        })}
      </div>

      {/* team_vote — 제안 팀 + 찬반 큰 버튼 + 제출 현황 */}
      {isVote && (
        <div className="av-vote-panel">
          <p className="av-vote-team-line">
            <span className="av-vote-team-label">
              {nameOf(game.leaderSeat)}님의 제안
            </span>
            {(game.team ?? []).map((s) => nameOf(s)).join(', ')}
          </p>
          {canVote ? (
            <div className="av-vote-buttons">
              <button
                type="button"
                className="av-vote-button approve"
                onClick={() => handleVote(true)}
              >
                찬성
              </button>
              <button
                type="button"
                className="av-vote-button reject"
                onClick={() => handleVote(false)}
              >
                반대
              </button>
            </div>
          ) : (
            // 관전자는 투표 대상이 아니다 — '제출 완료' 오표기를 막는다
            !isSpectator && <p className="av-vote-done">투표했습니다</p>
          )}
          <p className="av-vote-progress">
            제출 {votedCount}/{playerCount}
          </p>
        </div>
      )}

      {/* 직전 원정대 투표 일괄 공개 목록 (해소 후 스냅샷에 실려온다) */}
      {teamVotes.length > 0 && (
        <div className="av-vote-list">
          <span className="av-vote-list-title">지난 투표 결과</span>
          {[true, false].map((approve) => {
            const voters = teamVotes.filter((v) => v.approve === approve);
            return (
              <p key={String(approve)} className="av-vote-row">
                <span className="av-vote-row-label">
                  {approve ? '찬성' : '반대'} {voters.length}
                </span>
                {voters.map((v) => nameOf(v.voter)).join(', ')}
              </p>
            );
          })}
        </div>
      )}

      {/* quest — 원정대원만 성공/실패 카드 */}
      {isQuest && amOnTeam && (
        <div className="av-quest-panel">
          {canQuest ? (
            <>
              <div className="av-quest-cards">
                <button
                  type="button"
                  className={`av-quest-card success ${questCard === 'success' ? 'selected' : ''}`}
                  onClick={() =>
                    setQuestCard((prev) => (prev === 'success' ? null : 'success'))
                  }
                >
                  성공
                </button>
                <button
                  type="button"
                  className={`av-quest-card fail ${questCard === 'fail' ? 'selected' : ''}`}
                  onClick={() =>
                    setQuestCard((prev) => (prev === 'fail' ? null : 'fail'))
                  }
                  disabled={!amEvil}
                >
                  실패
                </button>
              </div>
              {!amEvil && (
                <p className="av-quest-hint">
                  선의 세력은 성공 카드만 낼 수 있습니다
                </p>
              )}
            </>
          ) : (
            <p className="av-vote-done">제출했습니다</p>
          )}
          <p className="av-vote-progress">
            제출 {questDoneCount}/{game.team?.length ?? requiredSize}
          </p>
        </div>
      )}
      {isQuest && !amOnTeam && (
        <p className="av-vote-progress">
          제출 {questDoneCount}/{game.team?.length ?? requiredSize}
        </p>
      )}

      {/* 하단 확인 바 — 원정대 확정 */}
      {canPick && pickSelected.length === requiredSize && (
        <div className="av-confirm-bar">
          <span className="av-confirm-text">
            {pickSelected.map((s) => nameOf(s)).join(', ')}
          </span>
          <div className="av-confirm-actions">
            <button
              type="button"
              className="av-confirm-button"
              onClick={handleConfirmPick}
            >
              확정
            </button>
            <button
              type="button"
              className="av-cancel-button"
              onClick={() => setPickSelected([])}
            >
              다시
            </button>
          </div>
        </div>
      )}

      {/* 하단 확인 바 — 원정 카드 제출 */}
      {canQuest && questCard !== null && (
        <div className="av-confirm-bar">
          <span className="av-confirm-text">
            {questCard === 'success' ? '성공' : '실패'} 카드를 제출합니다
          </span>
          <div className="av-confirm-actions">
            <button
              type="button"
              className="av-confirm-button"
              onClick={handleConfirmQuest}
            >
              제출
            </button>
            <button
              type="button"
              className="av-cancel-button"
              onClick={() => setQuestCard(null)}
            >
              취소
            </button>
          </div>
        </div>
      )}

      {/* 암살 오버레이 */}
      {isAssassin && (
        <div className="av-assassin-overlay">
          <div className="av-assassin-card">
            {role === 'assassin' ? (
              <>
                <h2 className="av-assassin-title">멀린 암살</h2>
                <p className="av-assassin-sub">
                  멀린을 지목하세요
                  {game.endsAt > 0 && (
                    <span className="av-deadline">{mmss(remaining)}</span>
                  )}
                </p>
                <div className="av-assassin-grid">
                  {game.players
                    .filter((p) => !evilSet.has(p.seat) && p.seat !== game.yourSeat)
                    .map((p) => (
                      <button
                        key={p.seat}
                        type="button"
                        className={`av-assassin-tile ${assassinSelected === p.seat ? 'selected' : ''}`}
                        onClick={() =>
                          setAssassinSelected((prev) =>
                            prev === p.seat ? null : p.seat,
                          )
                        }
                      >
                        {p.name}
                      </button>
                    ))}
                </div>
                {assassinSelected !== null && (
                  <button
                    type="button"
                    className="av-confirm-button wide"
                    onClick={handleConfirmAssassinate}
                    disabled={submitted}
                  >
                    {nameOf(assassinSelected)}님 암살
                  </button>
                )}
              </>
            ) : (
              <>
                <h2 className="av-assassin-title">멀린 암살</h2>
                <p className="av-assassin-sub">
                  암살자가 멀린을 찾고 있습니다
                  {game.endsAt > 0 && (
                    <span className="av-deadline">{mmss(remaining)}</span>
                  )}
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
