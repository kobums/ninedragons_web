import { useState } from 'react';
import { useRematchCountdown } from '../../hooks/useRematchCountdown';
import type { STGameOver as STGameOverResult, STSide } from '../../types/schottentotten';
import './STGameOver.css';

interface STGameOverProps {
  result: STGameOverResult;
  yourSide: STSide | null;
  onPlayAgain: () => void;
  rematchOffered: boolean;
  onRematch: () => void;
}

const REASON_LABELS: Record<STGameOverResult['reason'], string> = {
  five_stones: '돌 5개 획득',
  three_adjacent: '이웃한 돌 3개 획득',
  stalemate: '더 둘 수 없어 돌 개수로 승부',
  forfeit: '상대 이탈',
};

export function STGameOver({
  result,
  yourSide,
  onPlayAgain,
  rematchOffered,
  onRematch,
}: STGameOverProps) {
  const [requested, setRequested] = useState(false);
  // 서버의 재대결 창(60초)에 맞춘 남은 시간
  const { secondsLeft, expired } = useRematchCountdown();

  const youWon = yourSide !== null && result.winner === yourSide;
  const isDraw = result.winner === '';
  const winnerName =
    result.winner === 'south' ? result.southName : result.northName;

  const sides: { side: STSide; name: string; count: number }[] = [
    { side: 'south', name: result.southName, count: result.southCount },
    { side: 'north', name: result.northName, count: result.northCount },
  ];
  // 내 줄을 위에 둔다
  if (yourSide === 'north') sides.reverse();

  return (
    <div className="st-game-over">
      <div className="st-over-container">
        <h1 className="st-over-title">{isDraw ? '무승부' : `${winnerName}님 승리`}</h1>
        {!isDraw && yourSide !== null && (
          <p className="st-over-result">{youWon ? '승리했습니다' : '패배했습니다'}</p>
        )}
        <p className="st-over-reason">{REASON_LABELS[result.reason]}</p>

        <ul className="st-over-scores">
          {sides.map((s) => (
            <li key={s.side} className="st-over-score-row">
              <span className="st-over-score-name">
                <span className="st-over-score-name-text">
                  {s.name}
                  {yourSide === s.side && ' (나)'}
                </span>
                {result.winner === s.side && <span className="ui-tag">승리</span>}
              </span>
              <span className="st-over-score-value">돌 {s.count}개</span>
            </li>
          ))}
        </ul>

        <div className="st-over-actions">
          {rematchOffered && !requested && !expired && (
            <p className="st-rematch-offer">상대가 재대결을 신청했습니다</p>
          )}
          <button
            type="button"
            className="st-action-button"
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
            <p className="st-rematch-countdown">재대결 가능 시간 {secondsLeft}초</p>
          )}
          <button type="button" className="st-secondary-button" onClick={onPlayAgain}>
            새 게임 찾기
          </button>
        </div>
      </div>
    </div>
  );
}
