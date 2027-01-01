import type { Rematch } from '../../hooks/useRematch';
import { RematchControls } from '../RematchControls';
import type { LCGameOver as LCGameOverPayload, LCSide } from '../../types/lostcities';
import './LCGameOver.css';

interface LCGameOverProps {
  result: LCGameOverPayload;
  yourSide: LCSide | null;
  onPlayAgain: () => void;
  rematch: Rematch;
}

export function LCGameOver({
  result,
  yourSide,
  onPlayAgain,
  rematch,
}: LCGameOverProps) {
  const isTie = result.winner === '';
  const youWon = !isTie && yourSide !== null && result.winner === yourSide;
  const myScore = yourSide === 'north' ? result.northScore : result.southScore;
  const oppScore = yourSide === 'north' ? result.southScore : result.northScore;

  return (
    <div className="lc-game-over">
      <div className="lc-over-container">
        <h1 className="lc-over-title">{isTie ? '무승부' : `${result.winnerName} 승리`}</h1>
        {!isTie && yourSide !== null && (
          <p className="lc-over-verdict">{youWon ? '승리했습니다' : '패배했습니다'}</p>
        )}

        <ul className="lc-over-roster">
          <li className="lc-over-row">
            <span className="lc-over-name">
              나{youWon && <span className="ui-tag">승리</span>}
            </span>
            <span className="lc-over-score">{myScore}점</span>
          </li>
          <li className="lc-over-row">
            <span className="lc-over-name">
              상대{!isTie && !youWon && <span className="ui-tag">승리</span>}
            </span>
            <span className="lc-over-score">{oppScore}점</span>
          </li>
        </ul>

        <RematchControls
          rematch={rematch}
          offerClass="lc-rematch-offer"
          buttonClass="lc-action-button"
          countdownClass="lc-rematch-countdown"
        />
        <button type="button" className="lc-secondary-button" onClick={onPlayAgain}>
          새 게임 찾기
        </button>
      </div>
    </div>
  );
}
