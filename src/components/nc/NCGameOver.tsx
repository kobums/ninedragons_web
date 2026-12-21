import { useState } from 'react';
import { useRematchCountdown } from '../../hooks/useRematchCountdown';
import type { TeamColor, NCRoundHistory } from '../../types/numberchange';
import './NCGameOver.css';

interface NCGameOverProps {
  winner: TeamColor | '';
  team1Score: number;
  team2Score: number;
  team1Name: string;
  team2Name: string;
  yourTeam: TeamColor | null;
  roundHistory: NCRoundHistory[];
  onPlayAgain: () => void;
  rematchOffered: boolean;
  onRematch: () => void;
}

export function NCGameOver({
  winner,
  team1Score,
  team2Score,
  team1Name,
  team2Name,
  yourTeam,
  roundHistory,
  onPlayAgain,
  rematchOffered,
  onRematch,
}: NCGameOverProps) {
  const [requested, setRequested] = useState(false);
  // 서버의 재대결 창(60초)에 맞춘 남은 시간
  const { secondsLeft, expired } = useRematchCountdown();

  const isWinner = winner === yourTeam;
  const isDraw = winner === '';

  const teams: { team: TeamColor; name: string; score: number; colorClass: string }[] = [
    { team: 'team1', name: team1Name || '블루', score: team1Score, colorClass: 'team1-color' },
    { team: 'team2', name: team2Name || '레드', score: team2Score, colorClass: 'team2-color' },
  ];
  const winnerName = winner === 'team1' ? team1Name : team2Name;

  return (
    <div className="nc-game-over">
      <div className="nc-over-container">
        <h1 className="nc-over-title">
          {isDraw
            ? '무승부'
            : winnerName
              ? `${winnerName}님 승리`
              : `${winner === 'team1' ? '블루' : '레드'} 승리`}
        </h1>
        {!isDraw && yourTeam && (
          <p className="nc-over-result">
            {isWinner ? '승리했습니다' : '패배했습니다'}
          </p>
        )}

        <ul className="nc-over-scores">
          {teams.map((t) => (
            <li key={t.team} className="nc-over-score-row">
              <span className="nc-over-score-name">
                <span className={`nc-over-score-name-text ${t.colorClass}`}>
                  {t.name}
                  {yourTeam === t.team && ' (나)'}
                </span>
                {winner === t.team && <span className="ui-tag">승리</span>}
              </span>
              <span className="nc-over-score-value">{t.score}점</span>
            </li>
          ))}
        </ul>

        {roundHistory.length > 0 && (
          <div className="nc-round-summary">
            <h3>라운드 결과</h3>
            <div className="nc-summary-list">
              {roundHistory.map((round) => (
                <div key={round.round} className="nc-summary-item">
                  <div className="nc-summary-round">R{round.round}</div>
                  <div className="nc-summary-details">
                    <div className="nc-summary-team">
                      <span className="nc-summary-name team1-color">{teams[0].name}</span>
                      <span className="nc-summary-sum">
                        {round.team1Block1} + {round.team1Block2} = {round.team1Total}
                      </span>
                      {round.team1Hidden && <span className="ui-tag">히든</span>}
                    </div>
                    <div className="nc-summary-team">
                      <span className="nc-summary-name team2-color">{teams[1].name}</span>
                      <span className="nc-summary-sum">
                        {round.team2Block1} + {round.team2Block2} = {round.team2Total}
                      </span>
                      {round.team2Hidden && <span className="ui-tag">히든</span>}
                    </div>
                  </div>
                  <div
                    className={`nc-summary-winner ${
                      round.winner === 'team1'
                        ? 'team1-color'
                        : round.winner === 'team2'
                        ? 'team2-color'
                        : 'draw'
                    }`}
                  >
                    {round.winner
                      ? `${round.winner === 'team1' ? teams[0].name : teams[1].name} 승`
                      : '무승부'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="nc-over-actions">
          {rematchOffered && !requested && !expired && (
            <p className="nc-rematch-offer">상대가 재대결을 신청했습니다</p>
          )}
          <button
            className="nc-action-button"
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
            <p className="nc-rematch-countdown">
              재대결 가능 시간 {secondsLeft}초
            </p>
          )}
          <button className="nc-secondary-button" onClick={onPlayAgain}>
            새 게임 찾기
          </button>
        </div>
      </div>
    </div>
  );
}
