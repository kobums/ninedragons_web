import { useState } from 'react';
import { useRematchCountdown } from '../../hooks/useRematchCountdown';
import type { CSGameOver as CSGameOverPayload, CSSide } from '../../types/cantstop';
import './CSGameOver.css';

interface CSGameOverProps {
  result: CSGameOverPayload;
  yourSide: CSSide | null;
  onPlayAgain: () => void;
  rematchOffered: boolean;
  onRematch: () => void;
}

export function CSGameOver({
  result,
  yourSide,
  onPlayAgain,
  rematchOffered,
  onRematch,
}: CSGameOverProps) {
  const [requested, setRequested] = useState(false);
  // 서버의 재대결 창(60초)에 맞춘 남은 시간
  const { secondsLeft, expired } = useRematchCountdown();

  const youWon = yourSide !== null && result.winner === yourSide;

  return (
    <div className="cs-game-over">
      <div className="cs-over-container">
        <h1 className="cs-over-title">{result.winnerName} 승리</h1>
        {yourSide !== null && (
          <p className="cs-over-verdict">{youWon ? '승리했습니다' : '패배했습니다'}</p>
        )}
        <p className="cs-over-detail">완등한 컬럼 {result.claimedCols.join(', ')}</p>

        {rematchOffered && !requested && !expired && (
          <p className="cs-rematch-offer">상대가 재대결을 신청했습니다</p>
        )}
        <button
          type="button"
          className="cs-action-button"
          disabled={requested || expired}
          onClick={() => {
            setRequested(true);
            onRematch();
          }}
        >
          {expired
            ? '재대결 시간 만료'
            : requested
              ? '수락을 기다리는 중'
              : rematchOffered
                ? '재대결 수락'
                : '재대결 신청'}
        </button>
        {!expired && (
          <p className="cs-rematch-countdown">재대결 가능 시간 {secondsLeft}초</p>
        )}
        <button type="button" className="cs-secondary-button" onClick={onPlayAgain}>
          새 게임 찾기
        </button>
      </div>
    </div>
  );
}
