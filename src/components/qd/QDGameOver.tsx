import type { Rematch } from '../../hooks/useRematch';
import { RematchControls } from '../RematchControls';
import type { QDGameOver as QDGameOverPayload, QDSide } from '../../types/quoridor';
import './QDGameOver.css';

interface QDGameOverProps {
  result: QDGameOverPayload;
  yourSide: QDSide | null;
  onPlayAgain: () => void;
  rematch: Rematch;
}

export function QDGameOver({
  result,
  yourSide,
  onPlayAgain,
  rematch,
}: QDGameOverProps) {
  const youWon = yourSide !== null && result.winner === yourSide;

  return (
    <div className="qd-game-over">
      <div className="qd-over-container">
        <h1 className="qd-over-title">{result.winnerName}님 승리</h1>
        {yourSide !== null && (
          <p className="qd-over-result">{youWon ? '승리했습니다' : '패배했습니다'}</p>
        )}

        <div className="qd-over-actions">
          <RematchControls
            rematch={rematch}
            offerClass="qd-rematch-offer"
            buttonClass="qd-action-button"
            countdownClass="qd-rematch-countdown"
          />
          <button type="button" className="qd-secondary-button" onClick={onPlayAgain}>
            새 게임 찾기
          </button>
        </div>
      </div>
    </div>
  );
}
