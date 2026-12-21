import { useEffect, useRef, useState } from 'react';
import type {
  CTAbilityPayload,
  CTCard,
  CTColor,
  CTEvent,
  CTGameState,
  CTGatherKind,
  CTPlayerView,
} from '../../types/citadels';
import {
  CT_CITY_GOAL,
  CT_COLORS,
  CT_DRAW_COUNT,
  CT_GATHER_GOLD,
  CT_ROLES,
  CT_ROLE_ABILITY,
  CT_ROLE_ASSASSIN,
  CT_ROLE_MAGICIAN,
  CT_ROLE_NEEDS_TARGET,
  CT_ROLE_THIEF,
  CT_ROLE_WARLORD,
  ctAssassinTargetCheck,
  ctBuildCheck,
  ctBuildLimit,
  ctColorLabel,
  ctColorTone,
  ctDestroyCardCheck,
  ctDestroySeatCheck,
  ctMagicianTargetCheck,
  ctRoleName,
  ctRoleTitle,
  ctThiefTargetCheck,
} from '../../types/citadels';
import type { CTToast } from '../../hooks/useCitadelsGameState';
import './CitadelsBoard.css';

interface CitadelsBoardProps {
  game: CTGameState;
  toasts: CTToast[];
  onPickRole: (role: number) => void;
  onGather: (kind: CTGatherKind) => void;
  onKeep: (index: number) => void;
  onBuild: (cardId: number) => void;
  onAbility: (payload: CTAbilityPayload) => void;
  onEndTurn: () => void;
}

// 지금 화면이 요구하는 행동 — 단계가 많은 게임이라 이 한 값이 화면 전체의
// 안내 문구·활성 패널·버튼 노출을 모두 결정한다.
type CTStep = 'pick' | 'keep' | 'gather' | 'build' | 'ability' | 'wait';

// ---------- 건물 색 네모 ----------
// 건물 색을 나타내는 작은 단색 네모. 색만으로 구분되지 않도록 화면에는
// 늘 한글 색 이름(귀족·종교·상업·군사·특수)을 옆에 함께 적는다.
export function CitadelsSwatch({
  color,
  size = 10,
}: {
  color: CTColor | string;
  size?: number;
}) {
  return (
    <span
      className={`ct-swatch c-${color}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${ctColorTone(color)}(${ctColorLabel(color)}) 건물`}
    />
  );
}

// 이벤트 토스트 문구 — 서버 message 우선, 없으면 kind 로 조립
function toastText(event: CTEvent, game: CTGameState): string {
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
    case 'round':
      return `${game.round}라운드 직업을 고릅니다`;
    case 'call':
      return `${ctRoleTitle(game.callingRole)} 호출`;
    case 'skip':
      return `${ctRoleName(game.callingRole)} 차례는 암살당해 건너뜁니다`;
    case 'gather':
      return `${name(event.seat)}님이 자원을 받았습니다`;
    case 'build':
      return `${name(event.seat)}님이 건물을 지었습니다`;
    case 'kill':
      return '암살자가 직업 하나를 지목했습니다';
    case 'rob':
      return '도둑이 직업 하나를 지목했습니다';
    case 'swap':
      return '마술사가 손패를 바꿨습니다';
    case 'destroy':
      return `${name(event.seat)}님의 건물이 파괴되었습니다`;
    case 'crown':
      return `${name(event.seat)}님이 왕관을 가져갑니다`;
    case 'last_round':
      return '마지막 라운드입니다';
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

interface BuildingTileProps {
  card: CTCard;
  // 카드 아래 한 줄 — 못 고르는 이유(ok=false)나 비용 안내(ok=true). 없으면 생략.
  reason?: string;
  ok: boolean;
  selected?: boolean;
  actionable?: boolean;
  onTap?: () => void;
}

// 건물 카드 1장 — 면 전체가 건물 색. 왼쪽 위 값·이름, 왼쪽 아래 색 이름.
// 못 고르는 이유는 카드 얼굴이 아니라 카드 아래에 적는다.
function CitadelsBuildingTile({
  card,
  reason = '',
  ok,
  selected = false,
  actionable = false,
  onTap,
}: BuildingTileProps) {
  const tappable = actionable && !!onTap;
  const className = [
    'play-card',
    'ct-building',
    `c-${card.color}`,
    selected ? 'selected' : '',
    // 고를 수 없는 카드는 흐리게, 이유 한 줄만 또렷하게 남긴다
    tappable && !ok ? 'dimmed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const body = (
    <>
      <span className="ct-building-top">
        <span className="play-card-index" title="건설 비용 = 승점">
          {card.cost}
        </span>
        <span className="play-card-name">{card.name}</span>
      </span>
      <span className="play-card-note">{ctColorLabel(card.color)}</span>
    </>
  );

  return (
    <div className="ct-building-slot">
      {tappable ? (
        <button
          type="button"
          className={className}
          onClick={onTap}
          disabled={!ok}
          aria-pressed={selected}
          aria-label={[
            card.name,
            ctColorLabel(card.color),
            `값 ${card.cost}`,
            reason,
          ]
            .filter(Boolean)
            .join(', ')}
        >
          {body}
        </button>
      ) : (
        <div className={className}>{body}</div>
      )}
      {reason && (
        <span className={`ct-building-reason ${ok ? 'ok' : 'lack'}`}>
          {/* 카드 폭이 좁아 가운뎃점으로 이은 항목은 줄로 나눈다 */}
          {reason.split(' · ').map((line) => (
            <span key={line}>{line}</span>
          ))}
        </span>
      )}
    </div>
  );
}

export function CitadelsBoard({
  game,
  toasts,
  onPickRole,
  onGather,
  onKeep,
  onBuild,
  onAbility,
  onEndTurn,
}: CitadelsBoardProps) {
  // ---------- 로컬 선택 ----------
  // 능력 대상 선택 (암살자·도둑 = 직업, 마술사·장군 = 좌석, 장군 = 건물)
  const [targetRole, setTargetRole] = useState<number | null>(null);
  const [targetSeat, setTargetSeat] = useState<number | null>(null);
  const [targetCard, setTargetCard] = useState<number | null>(null);
  // 마술사 — 'swap'(손패 통째 교환) / 'discard'(버리고 새로 뽑기)
  const [magicMode, setMagicMode] = useState<'swap' | 'discard'>('swap');
  const [discardSel, setDiscardSel] = useState<number[]>([]);
  // 제출 직후 ~ 다음 스냅샷 사이의 연타 방지.
  // 서버가 거부(ct_error)해도 잠깐 뒤 풀려 재시도할 수 있다 —
  // 진짜 진행 여부는 스냅샷(phase·currentSeat)이 결정한다.
  const [submitted, setSubmitted] = useState(false);
  // 자원을 이미 받았는지 (스냅샷에 별도 플래그가 없어 로컬로 추적한다)
  const [gathered, setGathered] = useState(false);

  const players = game.players ?? [];
  const me = players.find((p) => p.seat === game.yourSeat);
  // 관전자(yourSeat -1)는 행동 UI 전부 숨김
  const isSpectator = game.yourSeat < 0 || !me;

  const myHand = game.yourHand ?? [];
  const myDraw = game.yourDraw ?? [];
  const myBuilt = me?.built ?? [];
  const myGold = me?.gold ?? 0;
  const myRole = game.yourRole ?? 0;
  const pickPool = game.pickPool ?? [];
  const faceUpRemoved = game.faceUpRemoved ?? [];

  // 스냅샷 컨텍스트(phase/round/callingRole/currentSeat)가 바뀌면 로컬 선택과
  // 연타 잠금을 리셋한다 — 남아 있던 선택이 다음 상황에 잘못 확정되지 않게.
  const ctxKey = `${game.phase}|${game.round}|${game.callingRole}|${game.currentSeat}`;
  useEffect(() => {
    setTargetRole(null);
    setTargetSeat(null);
    setTargetCard(null);
    setMagicMode('swap');
    setDiscardSel([]);
    setSubmitted(false);
  }, [ctxKey]);

  // 자원 여부는 차례 단위로만 리셋한다 (turn → keep_card → turn 왕복에서
  // 초기화되면 "금화를 이미 받았는지" 안내가 틀어진다).
  const turnKey = `${game.round}|${game.callingRole}|${game.currentSeat}`;
  useEffect(() => {
    setGathered(false);
  }, [turnKey]);

  // 카드 2장을 뽑아 1장 남기는 단계에 들어왔다면 자원은 이미 받은 것이다
  useEffect(() => {
    if (game.phase === 'keep_card') setGathered(true);
  }, [game.phase]);

  // 내 상태가 실제로 바뀌면(=서버가 내 행동을 처리했으면) 즉시 잠금 해제.
  // 건축가처럼 한 차례에 여러 번 보내야 하는 직업이 2초씩 묶이지 않게 한다.
  const mySig = `${game.phase}|${myGold}|${myBuilt.length}|${myHand.length}|${myDraw.length}`;
  useEffect(() => {
    setSubmitted(false);
  }, [mySig]);

  const lockSubmit = () => {
    setSubmitted(true);
    // 스냅샷이 오지 않아도 2초 뒤에는 풀어 재시도할 수 있게 한다
    setTimeout(() => setSubmitted(false), 2000);
  };

  // 이번 차례에 몇 채를 지었는지 — 도시 카드 수의 증분으로 센다
  const builtBase = useRef<{ key: string; base: number }>({
    key: '',
    base: 0,
  });
  if (builtBase.current.key !== turnKey) {
    builtBase.current = { key: turnKey, base: myBuilt.length };
  }
  const builtThisTurn = Math.max(0, myBuilt.length - builtBase.current.base);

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
  const clock = (ms: number) => {
    const s = Math.ceil(ms / 1000);
    if (s < 60) return `${s}초`;
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  const nameOf = (seat: number) =>
    players.find((p) => p.seat === seat)?.name ?? '?';

  // ---------- 지금 뭘 해야 하는가 ----------
  const isMine = !isSpectator && game.currentSeat === game.yourSeat;
  const buildLimit = ctBuildLimit(myRole);
  const buildsLeft = Math.max(0, buildLimit - builtThisTurn);

  const step: CTStep = (() => {
    if (!isMine) return 'wait';
    switch (game.phase) {
      case 'pick_roles':
        return 'pick';
      case 'keep_card':
        return 'keep';
      case 'turn':
        return gathered ? 'build' : 'gather';
      case 'ability':
        return 'ability';
      default:
        return 'wait';
    }
  })();

  const canAct = isMine && !submitted;

  // 화면 맨 위의 "지금 할 일" 한 문장
  const headline = (() => {
    switch (step) {
      case 'pick':
        return '직업 카드를 한 장 고르세요';
      case 'keep':
        return '남길 건물 카드 1장을 고르세요';
      case 'gather':
        return `금화 ${CT_GATHER_GOLD}를 받거나 건물 카드를 뽑으세요`;
      case 'build':
        return buildsLeft > 0 ? '지을 건물을 고르세요' : '차례를 끝내세요';
      case 'ability':
        return `${ctRoleName(myRole)} 능력을 쓰세요`;
      default:
        break;
    }
    if (game.phase === 'pick_roles') {
      return `${nameOf(game.currentSeat)}님이 직업을 고르는 중입니다`;
    }
    return `${nameOf(game.currentSeat)}님의 차례입니다`;
  })();

  // 남의 차례에만 붙는 한 줄 — 내 직업 또는 관전 안내
  const subline = (() => {
    if (step !== 'wait') return '';
    if (isSpectator) return '관전 중입니다';
    return myRole > 0 ? `내 직업은 ${ctRoleName(myRole)}입니다` : '';
  })();

  // ---------- 행동 핸들러 ----------
  const handlePickRole = (role: number) => {
    if (!canAct || step !== 'pick') return;
    lockSubmit();
    onPickRole(role);
  };

  const handleGather = (kind: CTGatherKind) => {
    if (!canAct || step !== 'gather') return;
    lockSubmit();
    setGathered(true);
    onGather(kind);
  };

  const handleKeep = (index: number) => {
    if (!canAct || step !== 'keep') return;
    lockSubmit();
    onKeep(index);
  };

  const handleBuild = (card: CTCard) => {
    if (!canAct || step !== 'build') return;
    const check = ctBuildCheck(card, myGold, myBuilt, buildsLeft);
    if (!check.ok) return;
    lockSubmit();
    onBuild(card.id);
  };

  const handleAbility = (payload: CTAbilityPayload) => {
    if (!canAct || step !== 'ability') return;
    lockSubmit();
    onAbility(payload);
  };

  const handleEndTurn = () => {
    if (!canAct) return;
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

  // ---------- 능력 대상 판정 ----------
  // 암살당한 직업은 도둑이 노릴 수 없다 — 공개된 좌석에서 역으로 찾는다
  const killedRole = players.find((p) => p.killed && p.roleRevealed > 0)
    ?.roleRevealed ?? 0;

  const roleTargetCheck = (role: number) => {
    if (faceUpRemoved.includes(role)) {
      return { ok: false, reason: '이번 라운드에서 제외된 직업입니다' };
    }
    if (myRole === CT_ROLE_ASSASSIN) return ctAssassinTargetCheck(role);
    if (myRole === CT_ROLE_THIEF) return ctThiefTargetCheck(role, killedRole);
    return { ok: false, reason: '지목할 수 없습니다' };
  };

  const warlordTargetSeatCheck = (p: CTPlayerView) =>
    ctDestroySeatCheck(p, game.yourSeat);

  const targetPlayer =
    targetSeat === null ? null : players.find((p) => p.seat === targetSeat) ?? null;

  // 라운드 진행 요약 — 직업 8종의 호출 상태
  const roleState = (role: number) => {
    if (faceUpRemoved.includes(role)) return 'removed';
    if (game.callingRole === role) return 'calling';
    if (game.callingRole > role) return 'done';
    return 'upcoming';
  };
  const holderOf = (role: number) =>
    players.find((p) => p.roleRevealed === role) ?? null;

  // 내 차례의 세 단계 가운데 어디인가 (자원 → 건설 → 능력)
  const turnStage =
    step === 'gather' || step === 'keep'
      ? 0
      : step === 'build'
        ? 1
        : step === 'ability'
          ? 2
          : -1;

  return (
    <div className="ct-board">
      <div className="ct-toasts">
        {toasts.map((toast) => (
          <div key={toast.id} className="ct-toast">
            {toastText(toast.event, game)}
          </div>
        ))}
      </div>

      {/* 상단 — 라운드 · 왕관 · 남은 시간, 그 아래 지금 할 일 한 문장 */}
      <div className="ct-status">
        <div className="ct-status-meta">
          <span>
            {game.round}라운드 · 왕관 {nameOf(game.crownSeat)}
          </span>
          {game.lastRound && <span className="ui-tag">마지막 라운드</span>}
          {game.endsAt > 0 && (
            <span className="ct-timer">{clock(remaining)}</span>
          )}
        </div>
        <h2 className="ct-headline">{headline}</h2>
        {subline && <p className="ct-headline-sub">{subline}</p>}

        {/* 내 차례의 세 단계 진행 표시 */}
        {turnStage >= 0 && (
          <ol className="ct-steps" aria-label="차례 진행 단계">
            {['자원', '건설', '능력'].map((label, i) => (
              <li
                key={label}
                className={`ct-step ${
                  i === turnStage ? 'active' : i < turnStage ? 'done' : 'todo'
                }`}
                aria-current={i === turnStage ? 'step' : undefined}
              >
                {label}
              </li>
            ))}
          </ol>
        )}

        {!isSpectator && me && (me.killed || me.robbed) && (
          <p className="ct-alert">
            {me.killed && '암살당했습니다. 이번 라운드 차례를 건너뜁니다. '}
            {me.robbed && '도둑에게 금화를 빼앗겼습니다.'}
          </p>
        )}

        {game.lastAction && (
          <p className="ct-last-action">{game.lastAction.message}</p>
        )}
      </div>

      {/* 직업 호출 순서 1~8 — 어디까지 불렸는지 한눈에 */}
      <section className="ct-section">
        <div className="ct-section-head">
          <span className="ct-section-title">직업 호출 순서</span>
        </div>
        <div className="ct-role-track">
          {CT_ROLES.map((role) => {
            const st = roleState(role);
            const holder = holderOf(role);
            const isMineRole = myRole === role;
            return (
              <div
                key={role}
                className={`ct-role-slot ${st} ${isMineRole ? 'mine' : ''}`}
                title={CT_ROLE_ABILITY[role]}
              >
                <span className="ct-role-slot-num">{role}</span>
                <span className="ct-role-slot-name">{ctRoleName(role)}</span>
                <span className="ct-role-slot-holder">
                  {st === 'removed'
                    ? '제외'
                    : holder
                      ? `${holder.name}${holder.killed ? ' · 암살' : ''}`
                      : isMineRole
                        ? '나'
                        : '\u00A0'}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* ---------- 직업 선택 단계 ---------- */}
      {step === 'pick' && (
        <section className="ct-section">
          <div className="ct-section-head">
            <span className="ct-section-title">직업 선택</span>
            <span className="ct-section-note">남은 {pickPool.length}장</span>
          </div>
          <div className="ct-pick-grid">
            {pickPool.map((role) => (
              <button
                key={role}
                type="button"
                className={`play-card paper ct-pick-card ${canAct ? '' : 'dimmed'}`}
                onClick={() => handlePickRole(role)}
                disabled={!canAct}
                aria-label={`${ctRoleTitle(role)}. ${CT_ROLE_ABILITY[role]}`}
              >
                <span className="ct-pick-top">
                  <span className="play-card-index">{role}</span>
                  <span className="play-card-name">{ctRoleName(role)}</span>
                </span>
                <span className="play-card-note">
                  {(CT_ROLE_ABILITY[role] ?? '').split('. ').map((line) => (
                    <span key={line}>{line}</span>
                  ))}
                </span>
              </button>
            ))}
            {pickPool.length === 0 && (
              <span className="ct-row-empty">고를 직업이 없습니다</span>
            )}
          </div>
        </section>
      )}

      {/* ---------- 뽑은 2장 중 1장 남기기 ---------- */}
      {step === 'keep' && (
        <section className="ct-section">
          <div className="ct-section-head">
            <span className="ct-section-title">뽑은 건물 카드</span>
          </div>
          <div className="ct-card-grid">
            {myDraw.map((card, index) => (
              <CitadelsBuildingTile
                key={`${card.id}-${index}`}
                card={card}
                ok={canAct}
                actionable
                onTap={() => handleKeep(index)}
              />
            ))}
            {myDraw.length === 0 && (
              <span className="ct-row-empty">뽑은 카드가 없습니다</span>
            )}
          </div>
        </section>
      )}

      {/* ---------- 자원 ---------- */}
      {step === 'gather' && (
        <section className="ct-section">
          <div className="ct-section-head">
            <span className="ct-section-title">자원 받기</span>
          </div>
          <div className="ct-gather-row">
            <button
              type="button"
              className="ct-gather-button"
              onClick={() => handleGather('gold')}
              disabled={!canAct}
            >
              <span className="ct-gather-title">금화 {CT_GATHER_GOLD} 받기</span>
              <span className="ct-gather-desc">
                금화 {myGold} → {myGold + CT_GATHER_GOLD}
              </span>
            </button>
            <button
              type="button"
              className="ct-gather-button"
              onClick={() => handleGather('cards')}
              disabled={!canAct}
            >
              <span className="ct-gather-title">
                건물 카드 {CT_DRAW_COUNT}장 뽑기
              </span>
              <span className="ct-gather-desc">1장만 남깁니다</span>
            </button>
          </div>
        </section>
      )}

      {/* ---------- 내 손패 (건설) ---------- */}
      {!isSpectator && (
        <section className="ct-section">
          <div className="ct-section-head">
            <span className="ct-section-title">
              내 손패 {myHand.length}장
            </span>
            <span className="ct-section-note">
              {step === 'build' && buildsLeft > 0
                ? `금화 ${myGold} · ${buildsLeft}채 더 지을 수 있습니다`
                : `금화 ${myGold}`}
            </span>
          </div>
          <div className="ct-card-grid">
            {myHand.map((card) => {
              const check = ctBuildCheck(card, myGold, myBuilt, buildsLeft);
              // 건설 단계에서는 못 짓는 이유를, 그 밖에는 중복 여부만 적는다
              const reason =
                step === 'build'
                  ? check.ok
                    ? ''
                    : check.reason
                  : check.duplicate
                    ? '이미 지은 건물입니다'
                    : '';
              return (
                <CitadelsBuildingTile
                  key={card.id}
                  card={card}
                  ok={step === 'build' ? check.ok && canAct : !check.duplicate}
                  actionable={step === 'build'}
                  reason={reason}
                  onTap={() => handleBuild(card)}
                />
              );
            })}
            {myHand.length === 0 && (
              <span className="ct-row-empty">손패가 없습니다</span>
            )}
          </div>
        </section>
      )}

      {/* ---------- 직업 능력 대상 선택 ---------- */}
      {step === 'ability' && (
        <section className="ct-section ct-ability">
          <div className="ct-section-head">
            <span className="ct-section-title">{ctRoleName(myRole)} 능력</span>
          </div>
          <p className="ct-ability-desc">{CT_ROLE_ABILITY[myRole]}</p>

          {/* 암살자·도둑 — 직업 지목 */}
          {(myRole === CT_ROLE_ASSASSIN || myRole === CT_ROLE_THIEF) && (
            <>
              <div className="ct-target-grid">
                {CT_ROLES.map((role) => {
                  const check = roleTargetCheck(role);
                  const selected = targetRole === role;
                  return (
                    <button
                      key={role}
                      type="button"
                      className={`ct-target ${check.ok ? 'ok' : 'blocked'} ${selected ? 'selected' : ''}`}
                      onClick={() => check.ok && setTargetRole(role)}
                      disabled={!check.ok || !canAct}
                      aria-pressed={selected}
                      aria-label={`${ctRoleTitle(role)}. ${check.reason}`}
                    >
                      <span className="ct-target-title">
                        <span className="ct-target-num">{role}</span>
                        {ctRoleName(role)}
                      </span>
                      {!check.ok && (
                        <span className="ct-target-reason">{check.reason}</span>
                      )}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                className="ct-primary-button"
                onClick={() =>
                  targetRole !== null && handleAbility({ targetRole })
                }
                disabled={targetRole === null || !canAct}
              >
                {myRole === CT_ROLE_ASSASSIN
                  ? targetRole === null
                    ? '암살'
                    : `${ctRoleName(targetRole)} 암살`
                  : targetRole === null
                    ? '금화 뺏기'
                    : `${ctRoleName(targetRole)} 금화 뺏기`}
              </button>
            </>
          )}

          {/* 마술사 — 손패 교환 / 버리고 새로 뽑기 */}
          {myRole === CT_ROLE_MAGICIAN && (
            <>
              <div className="ct-mode-switch" role="group" aria-label="능력 방식">
                <button
                  type="button"
                  className={`ct-mode ${magicMode === 'swap' ? 'active' : ''}`}
                  aria-pressed={magicMode === 'swap'}
                  onClick={() => setMagicMode('swap')}
                >
                  손패 바꾸기
                </button>
                <button
                  type="button"
                  className={`ct-mode ${magicMode === 'discard' ? 'active' : ''}`}
                  aria-pressed={magicMode === 'discard'}
                  onClick={() => setMagicMode('discard')}
                >
                  버리고 새로 뽑기
                </button>
              </div>

              {magicMode === 'swap' ? (
                <>
                  <div className="ct-target-grid">
                    {players.map((p) => {
                      const check = ctMagicianTargetCheck(p, game.yourSeat);
                      const selected = targetSeat === p.seat;
                      return (
                        <button
                          key={p.seat}
                          type="button"
                          className={`ct-target ${check.ok ? 'ok' : 'blocked'} ${selected ? 'selected' : ''}`}
                          onClick={() => check.ok && setTargetSeat(p.seat)}
                          disabled={!check.ok || !canAct}
                          aria-pressed={selected}
                          aria-label={`${p.name}. ${check.reason}`}
                        >
                          <span className="ct-target-title">
                            {p.name}
                            {p.bot && <span className="ui-tag">봇</span>}
                          </span>
                          <span className="ct-target-reason">
                            {check.ok ? `손패 ${p.handCount}장` : check.reason}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    className="ct-primary-button"
                    onClick={() =>
                      targetSeat !== null && handleAbility({ targetSeat })
                    }
                    disabled={targetSeat === null || !canAct}
                  >
                    {targetSeat === null
                      ? '손패 바꾸기'
                      : `${nameOf(targetSeat)}님과 손패 바꾸기`}
                  </button>
                </>
              ) : (
                <>
                  <div className="ct-card-grid">
                    {myHand.map((card, index) => (
                      <CitadelsBuildingTile
                        key={card.id}
                        card={card}
                        ok
                        actionable
                        selected={discardSel.includes(index)}
                        reason={discardSel.includes(index) ? '버립니다' : ''}
                        onTap={() => toggleDiscard(index)}
                      />
                    ))}
                    {myHand.length === 0 && (
                      <span className="ct-row-empty">버릴 손패가 없습니다</span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="ct-primary-button"
                    onClick={() => handleAbility({ discard: discardSel })}
                    disabled={discardSel.length === 0 || !canAct}
                  >
                    {discardSel.length === 0
                      ? '버리고 새로 뽑기'
                      : `${discardSel.length}장 버리고 새로 뽑기`}
                  </button>
                </>
              )}
            </>
          )}

          {/* 장군 — 좌석 → 건물 순서로 고른다 */}
          {myRole === CT_ROLE_WARLORD && (
            <>
              <p className="ct-ability-step">파괴할 도시</p>
              <div className="ct-target-grid">
                {players.map((p) => {
                  const check = warlordTargetSeatCheck(p);
                  const selected = targetSeat === p.seat;
                  return (
                    <button
                      key={p.seat}
                      type="button"
                      className={`ct-target ${check.ok ? 'ok' : 'blocked'} ${selected ? 'selected' : ''}`}
                      onClick={() => {
                        if (!check.ok) return;
                        setTargetSeat(p.seat);
                        setTargetCard(null);
                      }}
                      disabled={!check.ok || !canAct}
                      aria-pressed={selected}
                      aria-label={`${p.name}. ${check.reason}`}
                    >
                      <span className="ct-target-title">
                        {p.name}
                        {p.bot && <span className="ui-tag">봇</span>}
                      </span>
                      <span className="ct-target-reason">
                        {check.ok
                          ? `건물 ${(p.built ?? []).length}채`
                          : check.reason}
                      </span>
                    </button>
                  );
                })}
              </div>

              {targetPlayer && (
                <>
                  <p className="ct-ability-step">
                    {targetPlayer.name}님의 건물
                  </p>
                  <div className="ct-card-grid">
                    {(targetPlayer.built ?? []).map((card) => {
                      const check = ctDestroyCardCheck(card, myGold);
                      return (
                        <CitadelsBuildingTile
                          key={card.id}
                          card={card}
                          ok={check.ok && canAct}
                          actionable
                          selected={targetCard === card.id}
                          reason={check.reason}
                          onTap={() => setTargetCard(card.id)}
                        />
                      );
                    })}
                    {(targetPlayer.built ?? []).length === 0 && (
                      <span className="ct-row-empty">지은 건물이 없습니다</span>
                    )}
                  </div>
                </>
              )}

              <button
                type="button"
                className="ct-primary-button"
                onClick={() =>
                  targetSeat !== null &&
                  targetCard !== null &&
                  handleAbility({ targetSeat, cardId: targetCard })
                }
                disabled={
                  targetSeat === null || targetCard === null || !canAct
                }
              >
                파괴
              </button>
            </>
          )}

          {/* 왕·주교·상인·건축가 — 대상이 없는 능력 */}
          {!CT_ROLE_NEEDS_TARGET[myRole] && (
            <button
              type="button"
              className="ct-primary-button"
              onClick={() => handleAbility({})}
              disabled={!canAct}
            >
              능력 사용
            </button>
          )}

          <button
            type="button"
            className="ct-ghost-button"
            onClick={handleEndTurn}
            disabled={!canAct}
          >
            쓰지 않고 끝내기
          </button>
        </section>
      )}

      {/* ---------- 내 도시 ---------- */}
      {!isSpectator && me && (
        <section className="ct-section">
          <div className="ct-section-head">
            <span className="ct-section-title">
              내 도시 {myBuilt.length}/{CT_CITY_GOAL}채
            </span>
            <span className="ct-section-note">승점 {me.score}</span>
          </div>

          {/* 다섯 색을 모두 갖추면 보너스 — 색마다 몇 채인지 늘 보여준다 */}
          <div className="ct-color-progress">
            {CT_COLORS.map((c) => {
              const count = myBuilt.filter((b) => b.color === c).length;
              return (
                <span
                  key={c}
                  className={`ct-color-progress-item ${count > 0 ? 'have' : 'missing'}`}
                >
                  <CitadelsSwatch color={c} />
                  {ctColorLabel(c)} {count}
                </span>
              );
            })}
          </div>

          <div className="ct-card-grid">
            {myBuilt.map((card) => (
              <CitadelsBuildingTile key={card.id} card={card} ok />
            ))}
            {myBuilt.length === 0 && (
              <span className="ct-row-empty">지은 건물이 없습니다</span>
            )}
          </div>
        </section>
      )}

      {/* ---------- 참가자와 각자의 도시 (축소) ---------- */}
      <section className="ct-section">
        <div className="ct-section-head">
          <span className="ct-section-title">참가자</span>
        </div>
        <div className="ct-players">
          {players.map((p) => (
            <div
              key={p.seat}
              className={[
                'ct-player',
                p.seat === game.currentSeat ? 'active' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <div className="ct-player-head">
                <span className="ct-player-name">
                  <span className="ct-player-name-text">
                    {p.name}
                    {p.seat === game.yourSeat && ' (나)'}
                  </span>
                  {p.bot && <span className="ui-tag">봇</span>}
                  {p.seat === game.crownSeat && (
                    <span className="ui-tag">왕관</span>
                  )}
                  {!p.connected && !p.bot && (
                    <span className="ui-tag">끊김</span>
                  )}
                  {p.killed && <span className="ui-tag">암살</span>}
                  {p.robbed && <span className="ui-tag">도둑맞음</span>}
                </span>
                <span className="ct-player-score">{p.score}점</span>
              </div>
              <div className="ct-player-stats">
                <span className={p.roleRevealed > 0 ? 'role' : undefined}>
                  {p.roleRevealed > 0
                    ? ctRoleName(p.roleRevealed)
                    : '직업 비공개'}
                </span>
                <span>금화 {p.gold}</span>
                <span>손패 {p.handCount}장</span>
                <span>
                  건물 {(p.built ?? []).length}/{CT_CITY_GOAL}
                </span>
              </div>
              {(p.built ?? []).length > 0 && (
                <div className="ct-player-city">
                  {(p.built ?? []).map((card) => (
                    <span
                      key={card.id}
                      className={`play-card mini ct-mini-building c-${card.color}`}
                      title={`${card.name}, ${ctColorLabel(card.color)}, 값 ${card.cost}`}
                    >
                      {card.name}
                      <span className="ct-mini-cost">{card.cost}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ---------- 하단 행동 바 ---------- */}
      {!isSpectator && isMine && (step === 'build' || step === 'gather') && (
        <div className="ct-action-bar">
          <div className="ct-action-inner">
            <span className="ct-action-text">
              {step === 'gather'
                ? '먼저 자원을 받으세요'
                : buildsLeft > 0
                  ? `${buildsLeft}채 더 지을 수 있습니다`
                  : '건설을 마쳤습니다'}
            </span>
            <button
              type="button"
              className="ct-primary-button"
              onClick={handleEndTurn}
              disabled={!canAct || step === 'gather'}
            >
              차례 끝내기
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
