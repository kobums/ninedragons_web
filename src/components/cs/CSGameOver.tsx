import type { Rematch } from '../../hooks/useRematch';
import { RematchControls } from '../RematchControls';
import type { CSGameOver as CSGameOverPayload, CSSide } from '../../types/cantstop';
import './CSGameOver.css';

interface CSGameOverProps {
  result: CSGameOverPayload;
  yourSide: CSSide | null;
  onPlayAgain: () => void;
  rematch: Rematch;
}

export function CSGameOver({
  result,
  yourSide,
  onPlayAgain,
  rematch,
}: CSGameOverProps) {
  const youWon = yourSide !== null && result.winner === yourSide;

  return (
    <div className="cs-game-over">
      <div className="cs-over-container">
        <h1 className="cs-over-title">{result.winnerName} 승리</h1>
        {yourSide !== null && (
          <p className="cs-over-verdict">{youWon ? '승리했습니다' : '패배했습니다'}</p>
        )}
        <p className="cs-over-detail">완등한 컬럼 {result.claimedCols.join(', ')}</p>

        <RematchControls
          rematch={rematch}
          offerClass="cs-rematch-offer"
          buttonClass="cs-action-button"
          countdownClass="cs-rematch-countdown"
        />
        <button type="button" className="cs-secondary-button" onClick={onPlayAgain}>
          새 게임 찾기
        </button>
      </div>
    </div>
  );
}
