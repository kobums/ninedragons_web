import { useState } from 'react';
import { useRematchCountdown } from '../../hooks/useRematchCountdown';
import type { LCGameOver as LCGameOverPayload, LCSide } from '../../types/lostcities';
import './LCGameOver.css';

interface LCGameOverProps {
  result: LCGameOverPayload;
  yourSide: LCSide | null;
  onPlayAgain: () => void;
  rematchOffered: boolean;
  onRematch: () => void;
}

export function LCGameOver({
  result,
  yourSide,
  onPlayAgain,
  rematchOffered,
  onRematch,
}: LCGameOverProps) {
  const [requested, setRequested] = useState(false);
  // 서버의 재대결 창(60초)에 맞춘 남은 시간
  const { secondsLeft, expired } = useRematchCountdown();

  const isTie = result.winner === '';
  const youWon = !isTie && yourSide !== null && result.winner === yourSide;
  const myScore = yourSide === 'north' ? result.northScore : result.southScore;
  const oppScore = yourSide === 'north' ? result.southScore : result.northScore;

  return (
    <div className="lc-game-over">
      <div className="lc-over-container">
        <h1 className="lc-over-title">{isTie ? '무승부' : `${result.winnerName} 승리`}</h1>
        {!isTie && yourSide !== null && (
          <p className="lc-over-verdict">{youWon ? '승리했습니다' : '패배했습니다'}</p>
        )}

        <ul className="lc-over-roster">
          <li className="lc-over-row">
            <span className="lc-over-name">
              나{youWon && <span className="ui-tag">승리</span>}
            </span>
            <span className="lc-over-score">{myScore}점</span>
          </li>
          <li className="lc-over-row">
            <span className="lc-over-name">
              상대{!isTie && !youWon && <span className="ui-tag">승리</span>}
            </span>
            <span className="lc-over-score">{oppScore}점</span>
          </li>
        </ul>

        {rematchOffered && !requested && !expired && (
          <p className="lc-rematch-offer">상대가 재대결을 신청했습니다</p>
        )}
        <button
          type="button"
          className="lc-action-button"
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
          <p className="lc-rematch-countdown">재대결 가능 시간 {secondsLeft}초</p>
        )}
        <button type="button" className="lc-secondary-button" onClick={onPlayAgain}>
          새 게임 찾기
        </button>
      </div>
    </div>
  );
}
