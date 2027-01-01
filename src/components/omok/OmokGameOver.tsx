import type { Rematch } from '../../hooks/useRematch';
import { RematchControls } from '../RematchControls';
import type { OmokGameOver as OmokGameOverPayload, OmokGameState } from '../../types/omok';
import { OmokGrid } from './OmokBoard';
import './OmokGameOver.css';

const REASON_LABEL: Record<OmokGameOverPayload['reason'], string> = {
  five: '오목 완성',
  draw: '판이 가득 찼습니다',
  forfeit: '상대 이탈',
};

interface OmokGameOverProps {
  result: OmokGameOverPayload;
  // 마지막 국면 — 승리 5목을 보드째 보여준다
  game: OmokGameState | null;
  onPlayAgain: () => void;
  rematch: Rematch;
}

export function OmokGameOver({
  result,
  game,
  onPlayAgain,
  rematch,
}: OmokGameOverProps) {
  const isDraw = result.winner === '';
  const youWon = !isDraw && game !== null && result.winner === game.yourColor;

  return (
    <div className="omok-game-over">
      <div className="omok-over-layout">
        {game && (
          <OmokGrid
            board={game.board}
            lastMove={game.lastMove}
            winLine={result.line}
            canPlay={false}
          />
        )}

        <div className="omok-over-container">
          <h1 className="omok-over-title">
            {isDraw ? '무승부' : `${result.winnerName}님 승리`}
          </h1>
          {!isDraw && game !== null && (
            <p className="omok-over-result">{youWon ? '승리했습니다' : '패배했습니다'}</p>
          )}
          <p className="omok-over-reason">{REASON_LABEL[result.reason]}</p>

          <div className="omok-over-actions">
            <RematchControls
              rematch={rematch}
              offerClass="omok-rematch-offer"
              buttonClass="omok-action-button"
              countdownClass="omok-rematch-countdown"
            />
            <button type="button" className="omok-secondary-button" onClick={onPlayAgain}>
              새 게임 찾기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
