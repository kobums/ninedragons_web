import React, { useState } from 'react';
import { useRematchCountdown } from '../hooks/useRematchCountdown';
import type { PlayerColor, RoundHistory } from '../types/game';
import './GameOver.css';

interface GameOverProps {
  winner: PlayerColor | '';
  blueWins: number;
  redWins: number;
  blueName: string;
  redName: string;
  yourColor: PlayerColor | null;
  roundHistory: RoundHistory[];
  onPlayAgain: () => void;
  rematchOffered: boolean;
  onRematch: () => void;
}

export const GameOver: React.FC<GameOverProps> = ({
  winner,
  blueWins,
  redWins,
  blueName,
  redName,
  yourColor,
  roundHistory,
  onPlayAgain,
  rematchOffered,
  onRematch,
}) => {
  const [requested, setRequested] = useState(false);
  // 서버의 재대결 창(60초)에 맞춘 남은 시간
  const { secondsLeft, expired } = useRematchCountdown();

  const isWinner = winner === yourColor;
  const isDraw = winner === '';

  const sides: { color: PlayerColor; name: string; wins: number }[] = [
    { color: 'blue', name: blueName || '파랑', wins: blueWins },
    { color: 'red', name: redName || '빨강', wins: redWins },
  ];
  const winnerName = winner === 'blue' ? blueName : redName;

  // 낸 타일 — 손패 타일과 같은 그림(홀수 흰 면, 짝수 검은 면)
  const renderTile = (color: PlayerColor, tile?: number) => (
    <div
      className={`history-tile ${color} ${
        !tile ? 'empty' : tile % 2 === 1 ? 'odd' : 'even'
      }`}
    >
      {tile ? tile : ''}
    </div>
  );

  const renderRoundHistory = () => {
    return Array.from({ length: 9 }, (_, index) => {
      const roundNum = index + 1;
      const roundData = roundHistory.find((r) => r.round === roundNum);

      return (
        <div key={roundNum} className="history-round">
          <div className="history-round-number">R{roundNum}</div>
          <div className="history-tiles">
            {renderTile('blue', roundData?.blueTile)}
            {renderTile('red', roundData?.redTile)}
          </div>
          {roundData?.winner && (
            <div className={`history-result ${roundData.winner}`}>
              {roundData.winner === 'blue' ? sides[0].name : sides[1].name} 승
            </div>
          )}
          {roundData && !roundData.winner && roundData.blueTile && roundData.redTile && (
            <div className="history-result draw">무승부</div>
          )}
        </div>
      );
    });
  };

  return (
    <div className="game-over-overlay">
      <div className="game-over-modal">
        <h1 className="game-over-title">
          {isDraw ? '무승부' : winnerName ? `${winnerName}님 승리` : `${winner === 'blue' ? '파랑' : '빨강'} 승리`}
        </h1>
        {!isDraw && yourColor && (
          <p className="game-over-result">
            {isWinner ? '승리했습니다' : '패배했습니다'}
          </p>
        )}

        <ul className="final-score">
          {sides.map((side) => (
            <li key={side.color} className={`final-score-item ${side.color}`}>
              <span className="final-score-name">
                <span className="final-score-name-text">
                  {side.name}
                  {yourColor === side.color && ' (나)'}
                </span>
                {winner === side.color && <span className="ui-tag">승리</span>}
              </span>
              <span className="final-score-value">{side.wins}승</span>
            </li>
          ))}
        </ul>

        <div className="round-history-section">
          <h3 className="history-title">라운드 결과</h3>
          <div className="round-history-grid">
            {renderRoundHistory()}
          </div>
        </div>

        <div className="game-over-actions">
          {rematchOffered && !requested && !expired && (
            <p className="rematch-offer">상대가 재대결을 신청했습니다</p>
          )}
          <button
            className="play-again-btn"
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
            <p className="rematch-countdown">재대결 가능 시간 {secondsLeft}초</p>
          )}
          <button className="secondary-btn" onClick={onPlayAgain}>
            게임 선택으로
          </button>
        </div>
      </div>
    </div>
  );
};
