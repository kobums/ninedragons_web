import type { Rematch } from '../../hooks/useRematch';
import { RematchControls } from '../RematchControls';
import type { OTGameOver as OTGameOverPayload, OTSide } from '../../types/onitama';
import './OTGameOver.css';

const REASON_LABEL: Record<OTGameOverPayload['reason'], string> = {
  capture_master: '마스터 포획',
  reach_temple: '사원 도달',
};

interface OTGameOverProps {
  result: OTGameOverPayload;
  yourSide: OTSide | null;
  onPlayAgain: () => void;
  rematch: Rematch;
}

export function OTGameOver({
  result,
  yourSide,
  onPlayAgain,
  rematch,
}: OTGameOverProps) {
  const youWon = yourSide !== null && result.winner === yourSide;

  return (
    <div className="ot-game-over">
      <div className="ot-over-container">
        <h1 className="ot-over-title">{result.winnerName}님 승리</h1>
        {yourSide !== null && (
          <p className="ot-over-result">{youWon ? '승리했습니다' : '패배했습니다'}</p>
        )}
        <p className="ot-over-reason">{REASON_LABEL[result.reason]}</p>

        <div className="ot-over-actions">
          <RematchControls
            rematch={rematch}
            offerClass="ot-rematch-offer"
            buttonClass="ot-action-button"
            countdownClass="ot-rematch-countdown"
          />
          <button type="button" className="ot-secondary-button" onClick={onPlayAgain}>
            새 게임 찾기
          </button>
        </div>
      </div>
    </div>
  );
}
