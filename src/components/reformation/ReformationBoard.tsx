import { useEffect, useState } from 'react';
import type {
  RFActionKind,
  RFBlockRole,
  RFEvent,
  RFFaction,
  RFGameState,
  RFMenuKind,
  RFPlayerView,
  RFRole,
} from '../../types/reformation';
import {
  RF_ACTIONS,
  RF_ACTION_ORDER,
  RF_FACTIONS,
  RF_FORCED_COUP_COINS,
  RF_ROLES,
  RF_SAME_FACTION_REASON,
  rfBlockRolesFor,
  rfFactionMeta,
  rfIsAttack,
  rfRoleName,
} from '../../types/reformation';
import type { RFToast } from '../../hooks/useReformationGameState';
import './ReformationBoard.css';

interface ReformationBoardProps {
  game: RFGameState;
  toasts: RFToast[];
  // 기본 쿠 액션 7종 (rf_action)
  onAction: (kind: RFActionKind, targetSeat?: number) => void;
  // 확장 액션 — 전용 메시지
  onConvert: () => void;
  onConvertOther: (targetSeat: number) => void;
  onEmbezzle: () => void;
  // 응답 창
  onPass: () => void;
  onChallenge: () => void;
  onBlock: (role: RFBlockRole) => void;
  onLoseCard: (index: number) => void;
  onExchange: (keep: number[]) => void;
}

const PHASE_LABEL: Record<string, string> = {
  action: '액션',
  challenge_window: '도전 창',
  block_window: '저지 창',
  lose_card: '카드 제거',
  exchange: '캐릭터 교환',
  game_over: '게임 종료',
};

// 이벤트 피드 문구 — 서버 message 우선, 없으면 kind 로 조립
function toastText(event: RFEvent, game: RFGameState): string {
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

// 진영 이름 — 바탕·테두리 없이 글자색으로만 구분한다
function RFFactionName({ faction }: { faction?: string }) {
  const meta = rfFactionMeta(faction);
  if (!meta) {
    return <span className="rf-faction unknown">진영 미정</span>;
  }
  return <span className={`rf-faction ${faction}`}>{meta.name}</span>;
}

// 내 비공개 카드 — 면 전체가 역할 색, 왼쪽 위 역할명, 왼쪽 아래 능력
function RFHandCard({
  role,
  selectable,
  selected,
  dimmed,
  onClick,
}: {
  role: RFRole;
  selectable?: boolean;
  selected?: boolean;
  dimmed?: boolean;
  onClick?: () => void;
}) {
  const meta = RF_ROLES[role];
  const body = (
    <>
      <span className="play-card-name">{meta.name}</span>
      <span className="play-card-note">
        {meta.ability.split(' · ').map((line) => (
          <span key={line}>{line}</span>
        ))}
      </span>
    </>
  );
  const classes = [
    'play-card',
    'rf-hand-card',
    `role-${role}`,
    selected ? 'selected' : '',
    dimmed ? 'dimmed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (selectable) {
    return (
      <button
        type="button"
        className={`${classes} tappable`}
        onClick={onClick}
        aria-pressed={selected}
        aria-label={`${meta.name} 카드`}
      >
        {body}
      </button>
    );
  }
  return (
    <div className={classes} aria-label={`${meta.name} 카드 (비공개)`}>
      {body}
    </div>
  );
}

// 좌석 타일의 공개 카드 (잃어서 뒤집힌 카드)
function RFMiniCard({ role }: { role: RFRole }) {
  const meta = RF_ROLES[role];
  return (
    <span className={`play-card mini rf-mini-card role-${role}`} title={meta.name}>
      {meta.name}
    </span>
  );
}

export function ReformationBoard({
  game,
  toasts,
  onAction,
  onConvert,
  onConvertOther,
  onEmbezzle,
  onPass,
  onChallenge,
  onBlock,
  onLoseCard,
  onExchange,
}: ReformationBoardProps) {
  // 서버 회귀로 nil 슬라이스/필드가 와도 죽지 않게 방어한다
  const players = game.players ?? [];
  const pending = game.pending ?? null;
  const yourRoles = game.yourRoles ?? [];
  const yourExchange = game.yourExchange ?? [];
  const treasury = game.treasury ?? 0;

  // 관전자(yourSeat -1)는 좌석·컨트롤 없이 판만 본다
  const isSpectator = game.yourSeat < 0;
  const me = players.find((p) => p.seat === game.yourSeat);
  const alive = me?.alive ?? false;
  const myFaction: RFFaction | undefined = me?.faction;

  const isAction = game.phase === 'action';
  const isChallengeWin = game.phase === 'challenge_window';
  const isBlockWin = game.phase === 'block_window';
  const isWindow = isChallengeWin || isBlockWin;
  const isLose = game.phase === 'lose_card';
  const isExchange = game.phase === 'exchange';

  const myTurn =
    !isSpectator && isAction && game.currentSeat === game.yourSeat && alive;
  const myCoins = me?.coins ?? 0;
  const mustCoup = myCoins >= RF_FORCED_COUP_COINS;

  // 제출 직후 ~ 다음 스냅샷 사이의 연타 방지. 서버가 거부(rf_error)해도
  // 잠깐 뒤 풀려 재시도할 수 있다 — 진짜 상태는 스냅샷이 결정한다.
  const [submitted, setSubmitted] = useState(false);
  const lockSubmit = () => {
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 2000);
  };

  // 대상 선택 오버레이 — 대상 필요 액션을 누르면 열린다
  const [targetKind, setTargetKind] = useState<RFMenuKind | null>(null);
  // 교환 유지 선택
  const [keepIdx, setKeepIdx] = useState<number[]>([]);

  // 단계·차례·펜딩이 바뀌면 로컬 선택 상태를 리셋한다
  useEffect(() => {
    setSubmitted(false);
    setTargetKind(null);
    setKeepIdx([]);
  }, [
    game.phase,
    game.currentSeat,
    game.loseSeat,
    pending?.kind,
    pending?.bySeat,
    pending?.targetSeat,
    pending?.blockRole,
  ]);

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
  const remainSec = Math.ceil(remaining / 1000);

  const nameOf = (seat?: number) =>
    players.find((p) => p.seat === seat)?.name ?? '?';

  // ----- 창(도전/차단) 응답 자격 -----
  const actorSeat = pending?.bySeat ?? -1;
  const targetSeat = pending?.targetSeat ?? -1;
  // 계약상 blockerSeat 는 없을 수 있다 — 차단이 걸린 창에서는 bySeat 로 유도
  const blockerSeat =
    pending?.blockerSeat ?? (pending?.blockRole ? actorSeat : -1);
  const passed = pending?.passed ?? [];
  const pendingKind =
    pending?.kind && pending.kind in RF_ACTIONS
      ? (pending.kind as RFMenuKind)
      : null;
  const pendingMeta = pendingKind ? RF_ACTIONS[pendingKind] : null;
  // 차단 역할이 붙은 도전 창 = "차단에 대한 도전"
  const isBlockClaim = isChallengeWin && !!pending?.blockRole;

  // 도전 창의 주장자 — 이 좌석은 응답하지 않고 기다린다
  const claimSeat = isBlockClaim ? blockerSeat : actorSeat;
  const canChallenge =
    isChallengeWin && !isSpectator && alive && game.yourSeat !== claimSeat;
  // 차단 창: 액터를 제외한 생존자 전원이 허용으로 응답한다
  const inBlockWindowAsResponder =
    isBlockWin && !isSpectator && alive && game.yourSeat !== actorSeat;
  const myBlockRoles: RFBlockRole[] = inBlockWindowAsResponder
    ? rfBlockRolesFor(pending?.kind, game.yourSeat === targetSeat)
    : [];
  const canRespond = canChallenge || inBlockWindowAsResponder;

  const respond = (send: () => void) => {
    if (submitted) return;
    lockSubmit();
    send();
  };

  // ----- 진영 판정 -----
  const aliveOpponents = players.filter(
    (p) => p.alive && p.seat !== game.yourSeat,
  );
  // 같은 진영은 강탈·암살·쿠 대상이 될 수 없다 (리포메이션 핵심 제약)
  const isAlly = (p: RFPlayerView) =>
    myFaction !== undefined && p.faction === myFaction;
  const attackTargets = aliveOpponents.filter((p) => !isAlly(p));
  const factionCount = (faction: RFFaction) =>
    players.filter((p) => p.alive && p.faction === faction).length;

  // ----- 액션 버튼 판정 -----
  const actionDisabledReason = (kind: RFMenuKind): string | null => {
    const meta = RF_ACTIONS[kind];
    if (mustCoup && kind !== 'coup') return '쿠데타 강제';
    if (meta.cost > myCoins) return `은화 ${meta.cost}개 필요`;
    if (meta.needsTarget && aliveOpponents.length === 0) return '대상 없음';
    if (meta.attack && attackTargets.length === 0) {
      return RF_SAME_FACTION_REASON;
    }
    return null;
  };

  const handleActionTap = (kind: RFMenuKind) => {
    if (!myTurn || submitted || actionDisabledReason(kind)) return;
    if (RF_ACTIONS[kind].needsTarget) {
      setTargetKind(kind);
      return;
    }
    lockSubmit();
    if (kind === 'convert') {
      onConvert();
      return;
    }
    if (kind === 'embezzle') {
      onEmbezzle();
      return;
    }
    onAction(kind as RFActionKind);
  };

  const handleTargetTap = (seat: number) => {
    if (!targetKind || submitted) return;
    lockSubmit();
    if (targetKind === 'convert_other') {
      onConvertOther(seat);
    } else {
      onAction(targetKind as RFActionKind, seat);
    }
    setTargetKind(null);
  };

  // ----- 카드 제거 / 교환 선택 -----
  // 계약에 loseSeat 가 없으면 pending.targetSeat 가 잃을 좌석이다
  const loseSeat = game.loseSeat ?? targetSeat;
  const mustLose =
    isLose && !isSpectator && loseSeat === game.yourSeat && yourRoles.length > 0;

  const inExchangePick = isExchange && !isSpectator && yourExchange.length > 0;
  // 유지할 장수 = 선택지 - 반납 2장 (손패 1장 상태의 교환도 안전하게)
  const keepCount = Math.max(1, yourExchange.length - 2);
  const toggleKeep = (idx: number) => {
    setKeepIdx((prev) =>
      prev.includes(idx)
        ? prev.filter((i) => i !== idx)
        : prev.length >= keepCount
          ? prev
          : [...prev, idx],
    );
  };

  // ----- 상단 상태 문구 -----
  const pendingLine = (() => {
    if (!pendingMeta) return '';
    const target = targetSeat >= 0 ? ` → ${nameOf(targetSeat)}님` : '';
    return `${nameOf(actorSeat)}님의 ${pendingMeta.label}${target}`;
  })();
  const blockLine = `${nameOf(blockerSeat)}님의 저지(${rfRoleName(pending?.blockRole)})`;

  // 제목: 액션 단계는 누구 차례인지, 그 밖에는 단계 이름
  const statusTitle = (() => {
    if (!isAction) return PHASE_LABEL[game.phase] ?? game.phase;
    if (myTurn) return '내 차례입니다';
    if (game.currentSeat >= 0) return `${nameOf(game.currentSeat)}님 차례입니다`;
    return '진행 중입니다';
  })();

  // 둘째 줄: 서버 안내 문구가 있으면 그대로, 없으면 지금 벌어진 일 한 줄
  const statusSub = (() => {
    if (pending?.message) return pending.message;
    if (isAction)
      return myTurn && mustCoup
        ? `은화 ${RF_FORCED_COUP_COINS}개 이상이면 쿠데타만 할 수 있습니다`
        : '';
    if (isChallengeWin)
      return isBlockClaim
        ? blockLine
        : pendingLine || '역할 주장에 도전할 수 있습니다';
    if (isBlockWin) return pendingLine || '저지를 선언할 수 있습니다';
    if (isLose)
      return loseSeat === game.yourSeat
        ? '잃을 카드를 선택하세요'
        : `${nameOf(loseSeat)}님이 잃을 카드를 고르는 중입니다`;
    if (isExchange)
      return inExchangePick
        ? `유지할 카드 ${keepCount}장을 선택하세요`
        : `${nameOf(actorSeat)}님이 캐릭터를 교환하는 중입니다`;
    return '';
  })();

  // 셋째 줄: 서버 문구가 없을 때만 붙는 할 일 한 줄
  const statusHint = (() => {
    if (pending?.message || !canRespond) return '';
    if (isChallengeWin) return '도전하거나 허용하세요';
    if (isBlockWin)
      return myBlockRoles.length > 0 ? '저지하거나 허용하세요' : '허용하세요';
    return '';
  })();

  const showBar = isWindow && !isSpectator && canRespond;
  const showPassiveBar = isWindow && !showBar;
  const urgent = remaining < 6_000;

  return (
    <div className={`rf-board ${showBar || showPassiveBar ? 'with-bar' : ''}`}>
      {/* 이벤트 피드 (최근 3줄) */}
      <div className="rf-feed">
        {toasts.map((toast) => {
          const text = toastText(toast.event, game);
          return text ? (
            <div key={toast.id} className="rf-feed-line">
              {text}
            </div>
          ) : null;
        })}
      </div>

      {/* ----- 상단 상태: 누구 차례 · 남은 시간 · 피난처 · 진영 세력 ----- */}
      <div className="rf-status">
        <span className="rf-status-title">
          {statusTitle}
          {game.endsAt > 0 && (
            <span className={`rf-deadline ${urgent ? 'urgent' : ''}`}>
              {remainSec}초
            </span>
          )}
        </span>
        {statusSub && <span className="rf-status-sub">{statusSub}</span>}
        {statusHint && <span className="rf-status-sub">{statusHint}</span>}
        {!statusSub && game.lastAction?.message && (
          <span className="rf-status-sub">{game.lastAction.message}</span>
        )}
        <span className="rf-status-meta">
          <span>
            피난처 <b>은화 {treasury}</b>
          </span>
          <span className="rf-faction loyalist">
            {RF_FACTIONS.loyalist.name} {factionCount('loyalist')}
          </span>
          <span className="rf-faction reformist">
            {RF_FACTIONS.reformist.name} {factionCount('reformist')}
          </span>
        </span>
      </div>

      {/* 좌석 타일 그리드 — 진영·공개 카드·카드 수·은화 */}
      <div className="rf-grid">
        {players.map((p) => {
          const isMe = p.seat === game.yourSeat;
          const isTurnSeat = p.seat === game.currentSeat && isAction;
          const lostRoles = p.lostRoles ?? [];
          const offline = !p.connected && !p.bot;
          const isActor = isWindow && p.seat === actorSeat;
          const isTarget =
            (isWindow || isLose) && targetSeat >= 0 && p.seat === targetSeat;
          const isBlocker =
            isBlockClaim && blockerSeat >= 0 && p.seat === blockerSeat;
          const isChoosing = isLose && p.seat === loseSeat;
          return (
            <div
              key={p.seat}
              className={[
                'rf-tile',
                isTurnSeat ? 'turn' : '',
                !p.alive ? 'dead' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <span className="rf-tile-head">
                <span className="rf-tile-name">
                  <span className="rf-tile-name-text">
                    {p.name}
                    {isMe && ' (나)'}
                  </span>
                  {p.bot && <span className="ui-tag">봇</span>}
                </span>
                <span className="rf-tile-coins" title="보유 은화">
                  은화 {p.coins}
                </span>
              </span>

              {/* 카드 줄 — 비공개는 뒷면 수, 잃은 카드는 공개로 */}
              <span className="rf-tile-cards">
                {Array.from({ length: Math.max(0, p.cardCount) }).map(
                  (_, i) => (
                    <span
                      key={`b${i}`}
                      className="rf-mini-card back"
                      title="비공개 카드"
                    />
                  ),
                )}
                {lostRoles.map((role, i) => (
                  <RFMiniCard key={`r${i}`} role={role} />
                ))}
              </span>

              {/* 진영(글자색) + 지금 이 좌석의 상태 */}
              <span className="rf-tile-state">
                <RFFactionName faction={p.faction} />
                {isActor && <span className="ui-tag">액션</span>}
                {isTarget && <span className="ui-tag">대상</span>}
                {isBlocker && <span className="ui-tag">저지</span>}
                {isChoosing && <span className="ui-tag">카드 선택 중</span>}
                {offline && <span className="ui-tag">끊김</span>}
                {!p.alive && <span className="ui-tag">탈락</span>}
              </span>
            </div>
          );
        })}
      </div>

      {/* 내 비공개 카드 + 내 진영 */}
      {!isSpectator && (
        <div className="rf-hand">
          <span className="rf-panel-head">
            <span className="rf-panel-title">내 카드</span>
            <span className="rf-panel-meta">
              은화 {myCoins}
              <RFFactionName faction={myFaction} />
            </span>
          </span>
          {yourRoles.length > 0 ? (
            <div className="rf-hand-row">
              {yourRoles.map((role, i) => (
                <RFHandCard key={`${role}-${i}`} role={role} />
              ))}
            </div>
          ) : (
            <p className="rf-observer-note">
              {alive ? '카드 정보를 기다리는 중입니다' : '탈락했습니다'}
            </p>
          )}
        </div>
      )}

      {/* 액션 (기본 7종 + 확장 3종) — 내 차례에만 */}
      {myTurn && (
        <div className="rf-actions">
          <span className="rf-panel-head">
            <span className="rf-panel-title">액션</span>
          </span>
          <div className="rf-actions-grid">
            {RF_ACTION_ORDER.map((kind) => {
              const meta = RF_ACTIONS[kind];
              const reason = actionDisabledReason(kind);
              const claim = meta.claim ? RF_ROLES[meta.claim] : null;
              return (
                <button
                  key={kind}
                  type="button"
                  className="rf-action-button"
                  onClick={() => handleActionTap(kind)}
                  disabled={submitted || reason !== null}
                  title={reason ?? meta.counter}
                >
                  <span className="rf-action-label">
                    {meta.label}
                    {meta.cost > 0 && (
                      <span className="rf-action-cost">은화 {meta.cost}</span>
                    )}
                  </span>
                  <span className="rf-action-sub">
                    {kind === 'embezzle'
                      ? `피난처 은화 ${treasury}개 획득`
                      : meta.effect}
                  </span>
                  {claim && (
                    <span className="rf-action-sub">{claim.name} 주장</span>
                  )}
                  {meta.claimText && (
                    <span className="rf-action-sub">{`"${meta.claimText}"`}</span>
                  )}
                  {reason && <span className="rf-action-reason">{reason}</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 관전 안내 */}
      {isSpectator && (
        <p className="rf-observer-note">
          관전 중입니다. 비공개 카드는 보이지 않습니다.
        </p>
      )}

      {/* ----- 하단 고정 응답 바 (도전/저지/허용 + 카운트다운) ----- */}
      {showBar && (
        <div className="rf-response-bar">
          <span className="rf-bar-prompt">
            {isBlockClaim ? blockLine : pendingLine || '응답을 선택하세요'}
            {passed.length > 0 && (
              <span className="rf-bar-passed"> · {passed.length}명 허용</span>
            )}
            {game.endsAt > 0 && (
              <span className={`rf-bar-timer ${urgent ? 'urgent' : ''}`}>
                {remainSec}초
              </span>
            )}
          </span>
          <div className="rf-bar-buttons">
            {canChallenge && (
              <button
                type="button"
                className="rf-choice-button danger"
                onClick={() => respond(onChallenge)}
                disabled={submitted}
              >
                도전
              </button>
            )}
            {myBlockRoles.map((role) => (
              <button
                key={role}
                type="button"
                className="rf-choice-button"
                onClick={() => respond(() => onBlock(role))}
                disabled={submitted}
              >
                저지: {RF_ROLES[role].name}
              </button>
            ))}
            <button
              type="button"
              className="rf-allow-button"
              onClick={() => respond(onPass)}
              disabled={submitted}
            >
              허용
            </button>
          </div>
        </div>
      )}

      {/* 응답 자격이 없는 쪽(주장자·탈락자·관전자)의 대기 바 */}
      {showPassiveBar && (
        <div className="rf-response-bar passive">
          <span className="rf-bar-prompt">
            다른 플레이어의 응답을 기다리는 중입니다
            {passed.length > 0 && (
              <span className="rf-bar-passed"> · {passed.length}명 허용</span>
            )}
            {game.endsAt > 0 && (
              <span className={`rf-bar-timer ${urgent ? 'urgent' : ''}`}>
                {remainSec}초
              </span>
            )}
          </span>
        </div>
      )}

      {/* ----- 대상 선택 오버레이 ----- */}
      {targetKind && (
        <div className="rf-overlay" onClick={() => setTargetKind(null)}>
          <div className="rf-overlay-panel" onClick={(e) => e.stopPropagation()}>
            <h2 className="rf-overlay-title">
              {RF_ACTIONS[targetKind].label} 대상 선택
            </h2>
            <p className="rf-overlay-sub">{RF_ACTIONS[targetKind].effect}</p>
            <div className="rf-target-list">
              {aliveOpponents.map((p) => {
                // 공격 액션에서 같은 진영은 비활성 + 사유를 그 자리에 적는다
                const blocked = rfIsAttack(targetKind) && isAlly(p);
                const flipTo =
                  p.faction === 'loyalist' ? 'reformist' : 'loyalist';
                return (
                  <button
                    key={p.seat}
                    type="button"
                    className="rf-target-button"
                    onClick={() => handleTargetTap(p.seat)}
                    disabled={submitted || blocked}
                    title={blocked ? RF_SAME_FACTION_REASON : undefined}
                  >
                    <span className="rf-target-name">
                      <span className="rf-target-name-text">{p.name}</span>
                      <RFFactionName faction={p.faction} />
                    </span>
                    <span className="rf-target-info">
                      {blocked ? (
                        <span className="rf-target-blocked">
                          {RF_SAME_FACTION_REASON}
                        </span>
                      ) : targetKind === 'convert_other' ? (
                        <span className={`rf-faction ${flipTo}`}>
                          → {RF_FACTIONS[flipTo].name}
                        </span>
                      ) : (
                        `카드 ${p.cardCount}장 · 은화 ${p.coins}`
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="rf-overlay-cancel"
              onClick={() => setTargetKind(null)}
            >
              취소
            </button>
          </div>
        </div>
      )}

      {/* ----- 카드 제거 선택 오버레이 (내 카드 중 탭) ----- */}
      {mustLose && (
        <div className="rf-overlay">
          <div className="rf-overlay-panel">
            <h2 className="rf-overlay-title">잃을 카드 선택</h2>
            <p className="rf-overlay-sub">
              {game.endsAt > 0
                ? `${remainSec}초 안에 고르지 않으면 무작위로 정해집니다`
                : '선택한 카드는 공개됩니다'}
            </p>
            <div className="rf-overlay-cards">
              {yourRoles.map((role, i) => (
                <RFHandCard
                  key={`${role}-${i}`}
                  role={role}
                  selectable
                  onClick={() => {
                    if (submitted) return;
                    lockSubmit();
                    onLoseCard(i);
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ----- 교환 선택 오버레이 (유지할 카드 선택) ----- */}
      {inExchangePick && (
        <div className="rf-overlay">
          <div className="rf-overlay-panel">
            <h2 className="rf-overlay-title">캐릭터 교환</h2>
            <p className="rf-overlay-sub">
              유지할 카드 {keepCount}장을 선택하세요
              {game.endsAt > 0 && ` · ${remainSec}초`}
            </p>
            <div className="rf-overlay-cards wrap">
              {yourExchange.map((role, i) => (
                <RFHandCard
                  key={`${role}-${i}`}
                  role={role}
                  selectable
                  selected={keepIdx.includes(i)}
                  dimmed={!keepIdx.includes(i) && keepIdx.length >= keepCount}
                  onClick={() => toggleKeep(i)}
                />
              ))}
            </div>
            <button
              type="button"
              className="rf-overlay-confirm"
              onClick={() => {
                if (submitted || keepIdx.length !== keepCount) return;
                lockSubmit();
                onExchange([...keepIdx].sort((a, b) => a - b));
              }}
              disabled={submitted || keepIdx.length !== keepCount}
            >
              확정
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
