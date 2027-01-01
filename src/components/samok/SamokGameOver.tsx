import type { Rematch } from '../../hooks/useRematch';
import { RematchControls } from '../RematchControls';
import type { SamokGameOver as SamokGameOverPayload, SamokGameState } from '../../types/samok';
import { SamokGrid } from './SamokBoard';
import './SamokGameOver.css';

const REASON_LABEL: Record<SamokGameOverPayload['reason'], string> = {
  four: '사목 완성',
  draw: '판이 가득 찼습니다',
  forfeit: '상대 이탈',
};

interface SamokGameOverProps {
  result: SamokGameOverPayload;
  // 마지막 판. 이긴 줄을 판째 보여 준다
  game: SamokGameState | null;
  onPlayAgain: () => void;
  rematch: Rematch;
}

export function SamokGameOver({
  result,
  game,
  onPlayAgain,
  rematch,
}: SamokGameOverProps) {
  const isDraw = result.winner === '';
  const youWon = !isDraw && game !== null && result.winner === game.yourColor;

  return (
    <div className="sm-game-over">
      <div className="sm-over-layout">
        {game && <SamokGrid board={game.board} lastMove={game.lastMove} winLine={result.line} />}

        <div className="sm-over-container">
          <h1 className="sm-over-title">{isDraw ? '무승부' : `${result.winnerName}님 승리`}</h1>
          {!isDraw && game !== null && (
            <p className="sm-over-result">{youWon ? '승리했습니다' : '패배했습니다'}</p>
          )}
          <p className="sm-over-reason">{REASON_LABEL[result.reason]}</p>

          <div className="sm-over-actions">
            <RematchControls
              rematch={rematch}
              offerClass="sm-rematch-offer"
              buttonClass="sm-action-button"
              countdownClass="sm-rematch-countdown"
            />
            <button type="button" className="sm-secondary-button" onClick={onPlayAgain}>
              새 게임 찾기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
