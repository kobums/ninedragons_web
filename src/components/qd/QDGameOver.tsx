import { useState } from 'react';
import { useRematchCountdown } from '../../hooks/useRematchCountdown';
import type { QDGameOver as QDGameOverPayload, QDSide } from '../../types/quoridor';
import './QDGameOver.css';

interface QDGameOverProps {
  result: QDGameOverPayload;
  yourSide: QDSide | null;
  onPlayAgain: () => void;
  rematchOffered: boolean;
  onRematch: () => void;
}

export function QDGameOver({
  result,
  yourSide,
  onPlayAgain,
  rematchOffered,
  onRematch,
}: QDGameOverProps) {
  const [requested, setRequested] = useState(false);
  // 서버의 재대결 창(60초)에 맞춘 남은 시간
  const { secondsLeft, expired } = useRematchCountdown();

  const youWon = yourSide !== null && result.winner === yourSide;

  return (
    <div className="qd-game-over">
      <div className="qd-over-container">
        <h1 className="qd-over-title">{result.winnerName}님 승리</h1>
        {yourSide !== null && (
          <p className="qd-over-result">{youWon ? '승리했습니다' : '패배했습니다'}</p>
        )}

        <div className="qd-over-actions">
          {rematchOffered && !requested && !expired && (
            <p className="qd-rematch-offer">상대가 재대결을 신청했습니다</p>
          )}
          <button
            type="button"
            className="qd-action-button"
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
            <p className="qd-rematch-countdown">재대결 가능 시간 {secondsLeft}초</p>
          )}
          <button type="button" className="qd-secondary-button" onClick={onPlayAgain}>
            새 게임 찾기
          </button>
        </div>
      </div>
    </div>
  );
}
