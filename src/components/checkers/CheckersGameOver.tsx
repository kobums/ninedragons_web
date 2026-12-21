import { useState } from 'react';
import { useRematchCountdown } from '../../hooks/useRematchCountdown';
import type {
  CheckersGameOver as CheckersGameOverPayload,
  CheckersGameState,
} from '../../types/checkers';
import { CheckersGrid } from './CheckersBoard';
import './CheckersGameOver.css';

// 스냅샷 없이 종료만 받은 경우에 쓰는 무승부 기준 수 (서버의 drawAt 과 같은 값)
const DEFAULT_DRAW_AT = 80;

// 사유는 보는 사람 기준으로 쓴다. 누가 이겼는지는 제목이 말한다
const reasonText = (
  reason: CheckersGameOverPayload['reason'],
  youWon: boolean,
  drawAt: number,
): string => {
  switch (reason) {
    case 'capture_all':
      return youWon ? '상대 말을 모두 잡았습니다' : '말이 모두 잡혔습니다';
    case 'no_moves':
      return youWon ? '상대가 둘 수 있는 수가 없습니다' : '둘 수 있는 수가 없습니다';
    case 'draw':
      return `잡기도 말의 이동도 없이 ${drawAt}수가 지났습니다`;
    case 'forfeit':
      return '상대 이탈';
  }
};

interface CheckersGameOverProps {
  result: CheckersGameOverPayload;
  // 마지막 국면. 내 색을 아래로 둔 판째 보여 준다
  game: CheckersGameState | null;
  onPlayAgain: () => void;
  rematchOffered: boolean;
  onRematch: () => void;
}

export function CheckersGameOver({
  result,
  game,
  onPlayAgain,
  rematchOffered,
  onRematch,
}: CheckersGameOverProps) {
  const [requested, setRequested] = useState(false);
  // 서버의 재대결 창(60초)에 맞춘 남은 시간
  const { secondsLeft, expired } = useRematchCountdown();

  const isDraw = result.winner === '';
  const youWon = !isDraw && game !== null && result.winner === game.yourColor;

  return (
    <div className="ck-game-over">
      <div className="ck-over-layout">
        {game && <CheckersGrid board={game.board} view={game.yourColor} lastMove={game.lastMove} />}

        <div className="ck-over-container">
          <h1 className="ck-over-title">{isDraw ? '무승부' : `${result.winnerName}님 승리`}</h1>
          {!isDraw && game !== null && (
            <p className="ck-over-result">{youWon ? '승리했습니다' : '패배했습니다'}</p>
          )}
          <p className="ck-over-reason">
            {reasonText(result.reason, youWon, game?.drawAt ?? DEFAULT_DRAW_AT)}
          </p>
          <p className="ck-over-counts">
            <span>흑 말 {result.blackCount}</span>
            <span>백 말 {result.whiteCount}</span>
          </p>

          <div className="ck-over-actions">
            {rematchOffered && !requested && !expired && (
              <p className="ck-rematch-offer">상대가 재대결을 신청했습니다</p>
            )}
            <button
              type="button"
              className="ck-action-button"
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
              <p className="ck-rematch-countdown">재대결 가능 시간 {secondsLeft}초</p>
            )}
            <button type="button" className="ck-secondary-button" onClick={onPlayAgain}>
              새 게임 찾기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
