import type { Rematch } from '../../hooks/useRematch';
import { RematchControls } from '../RematchControls';
import type {
  ReversiGameOver as ReversiGameOverPayload,
  ReversiGameState,
} from '../../types/reversi';
import { ReversiGrid } from './ReversiBoard';
import './ReversiGameOver.css';

// 돌 수로 갈린 판(count·draw)은 점수 줄이 곧 이유라 따로 적지 않는다
const REASON_LABEL: Partial<Record<ReversiGameOverPayload['reason'], string>> = {
  forfeit: '상대 이탈',
};

interface ReversiGameOverProps {
  result: ReversiGameOverPayload;
  // 마지막 국면. 끝난 판을 그대로 보여 준다
  game: ReversiGameState | null;
  onPlayAgain: () => void;
  rematch: Rematch;
}

export function ReversiGameOver({
  result,
  game,
  onPlayAgain,
  rematch,
}: ReversiGameOverProps) {
  const isDraw = result.winner === '';
  const youWon = !isDraw && game !== null && result.winner === game.yourColor;
  const reasonLabel = REASON_LABEL[result.reason];

  return (
    <div className="rv-game-over">
      <div className="rv-over-layout">
        {game && <ReversiGrid board={game.board} lastMove={game.lastMove} />}

        <div className="rv-over-container">
          <h1 className="rv-over-title">
            {isDraw ? '무승부' : `${result.winnerName}님 승리`}
          </h1>
          {!isDraw && game !== null && (
            <p className="rv-over-result">{youWon ? '승리했습니다' : '패배했습니다'}</p>
          )}
          <p className="rv-over-score">
            흑 {result.blackCount} 대 백 {result.whiteCount}
          </p>
          {reasonLabel && <p className="rv-over-reason">{reasonLabel}</p>}

          <div className="rv-over-actions">
            <RematchControls
              rematch={rematch}
              offerClass="rv-rematch-offer"
              buttonClass="rv-action-button"
              countdownClass="rv-rematch-countdown"
            />
            <button type="button" className="rv-secondary-button" onClick={onPlayAgain}>
              새 게임 찾기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
