import type { CSEvent, CSGameState } from '../../types/cantstop';
import { CS_COLS, csColLen } from '../../types/cantstop';
import './CSBoard.css';

// 주사위 눈 → 3×3 그리드에서 도트가 켜지는 칸 인덱스 (0~8)
const PIP_LAYOUT: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

// 주사위 한 개 — 눈은 CSS 도트로 그린다
function CSDie({ value }: { value: number }) {
  const pips = PIP_LAYOUT[value] ?? [];
  return (
    <span className="cs-die" role="img" aria-label={`주사위 ${value}`}>
      <span className="cs-die-face" aria-hidden="true">
        {Array.from({ length: 9 }).map((_, i) => (
          <span key={i} className={`cs-pip-cell${pips.includes(i) ? ' on' : ''}`} />
        ))}
      </span>
    </span>
  );
}

interface CSBoardProps {
  game: CSGameState;
  lastEvent: CSEvent | null;
  onRoll: () => void;
  onChoose: (sums: number[]) => void;
  onStop: () => void;
}

export function CSBoard({ game, lastEvent, onRoll, onChoose, onStop }: CSBoardProps) {
  const me = game.yourSide;
  const myTurn = game.phase === 'play' && game.currentSide === me;
  const opponentName = me === 'south' ? game.northName : game.southName;

  const myProgress = me === 'south' ? game.southProgress : game.northProgress;
  const oppProgress = me === 'south' ? game.northProgress : game.southProgress;

  const myClaims = Object.values(game.claimed).filter((s) => s === me).length;
  const oppClaims = Object.values(game.claimed).filter((s) => s !== me).length;

  const choosing = myTurn && (game.options?.length ?? 0) > 0;

  const statusText = (() => {
    if (lastEvent?.kind === 'bust')
      return lastEvent.side === me
        ? '버스트했습니다. 이번 턴의 전진을 잃었습니다'
        : '상대가 버스트했습니다';
    if (lastEvent?.kind === 'claim')
      return lastEvent.side === me
        ? `${lastEvent.col} 컬럼을 완등했습니다`
        : `상대가 ${lastEvent.col} 컬럼을 완등했습니다`;
    if (!myTurn) return `${opponentName}님 차례`;
    if (choosing) return '오를 컬럼 조합을 고르세요';
    if (game.canStop) return '굴리거나 멈추세요';
    return '내 차례입니다';
  })();

  return (
    <div className="cs-board-page">
      <div className="cs-score-bar">
        <span className="cs-score-side">
          <span className="cs-score-dot mine" aria-hidden="true" />
          <span className="cs-score-name">나</span>
          <span className="cs-score-count">완등 {myClaims}/3</span>
        </span>
        <span className="cs-score-side">
          <span className="cs-score-dot opp" aria-hidden="true" />
          <span className="cs-score-name">{opponentName}</span>
          <span className="cs-score-count">완등 {oppClaims}/3</span>
        </span>
      </div>

      <div className="cs-mountain">
        {CS_COLS.map((col) => {
          const len = csColLen(col);
          const claimedBy = game.claimed[String(col)];
          const myPos = myProgress[String(col)] ?? 0;
          const oppPos = oppProgress[String(col)] ?? 0;
          const tempPos = game.temp[String(col)];
          const tempMine = game.currentSide === me;

          return (
            <div
              key={col}
              className={[
                'cs-col',
                claimedBy ? (claimedBy === me ? 'claimed-mine' : 'claimed-opp') : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <div className="cs-col-steps">
                {Array.from({ length: len }).map((_, i) => {
                  const step = len - i; // 위에서 아래로 그리므로 위가 꼭대기
                  return (
                    <div key={step} className={`cs-step${step === len ? ' top' : ''}`}>
                      {tempPos === step && (
                        <span className={`cs-marker temp${tempMine ? ' mine' : ' opp'}`} />
                      )}
                      {myPos === step && <span className="cs-marker banked mine" />}
                      {oppPos === step && <span className="cs-marker banked opp" />}
                    </div>
                  );
                })}
              </div>
              <div className="cs-col-label">{col}</div>
            </div>
          );
        })}
      </div>

      {game.dice && (
        <div className="cs-dice">
          {game.dice.map((d, i) => (
            <CSDie key={i} value={d} />
          ))}
        </div>
      )}

      {choosing && (
        <div className="cs-options">
          {(game.options ?? []).map((opt) => (
            <button
              key={opt.sums.join('-')}
              type="button"
              className="cs-option-button"
              onClick={() => onChoose(opt.sums)}
            >
              {opt.sums.join(' + ')}
            </button>
          ))}
        </div>
      )}

      {myTurn && !choosing && (
        <div className="cs-actions">
          <button type="button" className="cs-action-button" onClick={onRoll}>
            굴리기
          </button>
          {game.canStop && (
            <button type="button" className="cs-action-button stop" onClick={onStop}>
              멈추기
            </button>
          )}
        </div>
      )}

      <div className="cs-status">{statusText}</div>
    </div>
  );
}
