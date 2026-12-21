import { useState } from 'react';
import { useRematchCountdown } from '../../hooks/useRematchCountdown';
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
  rematchOffered: boolean;
  onRematch: () => void;
}

export function SamokGameOver({
  result,
  game,
  onPlayAgain,
  rematchOffered,
  onRematch,
}: SamokGameOverProps) {
  const [requested, setRequested] = useState(false);
  // 서버의 재대결 창(60초)에 맞춘 남은 시간
  const { secondsLeft, expired } = useRematchCountdown();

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
            {rematchOffered && !requested && !expired && (
              <p className="sm-rematch-offer">상대가 재대결을 신청했습니다</p>
            )}
            <button
              type="button"
              className="sm-action-button"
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
            {!expired && <p className="sm-rematch-countdown">재대결 가능 시간 {secondsLeft}초</p>}
            <button type="button" className="sm-secondary-button" onClick={onPlayAgain}>
              새 게임 찾기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
