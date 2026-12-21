import { useState } from 'react';
import { useRematchCountdown } from '../../hooks/useRematchCountdown';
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
  rematchOffered: boolean;
  onRematch: () => void;
}

export function ReversiGameOver({
  result,
  game,
  onPlayAgain,
  rematchOffered,
  onRematch,
}: ReversiGameOverProps) {
  const [requested, setRequested] = useState(false);
  // 서버의 재대결 창(60초)에 맞춘 남은 시간
  const { secondsLeft, expired } = useRematchCountdown();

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
            {rematchOffered && !requested && !expired && (
              <p className="rv-rematch-offer">상대가 재대결을 신청했습니다</p>
            )}
            <button
              type="button"
              className="rv-action-button"
              disabled={requested || expired}
              onClick={() => {
                setRequested(true);
                onRematch();
              }}
            >
              {expired
                ? '재대결 시간 만료'
                : requested
                  ? '상대 수락 대기 중...'
                  : rematchOffered
                    ? '재대결 수락'
                    : '재대결 신청'}
            </button>
            {!expired && (
              <p className="rv-rematch-countdown">재대결 가능 시간 {secondsLeft}초</p>
            )}
            <button type="button" className="rv-secondary-button" onClick={onPlayAgain}>
              새 게임 찾기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
