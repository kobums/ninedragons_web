import type { Rematch } from '../../hooks/useRematch';
import { RematchControls } from '../RematchControls';
import type { JHGameOver as JHGameOverResult, JHRole } from '../../types/jekyllhyde';
import './JHGameOver.css';

interface JHGameOverProps {
  result: JHGameOverResult;
  yourRole: JHRole | null;
  onPlayAgain: () => void;
  rematch: Rematch;
}

const REASON_LABELS: Record<JHGameOverResult['reason'], string> = {
  corrupted: '마커가 하이드 쪽 끝에 닿았습니다',
  survived: '지킬이 세 라운드를 버텼습니다',
  forfeit: '상대 이탈',
};

export function JHGameOver({
  result,
  yourRole,
  onPlayAgain,
  rematch,
}: JHGameOverProps) {
  const youWon = yourRole !== null && result.winner === yourRole;
  const winnerName =
    result.winner === 'jekyll' ? result.jekyllName : result.hydeName;

  const roles: { role: JHRole; name: string; label: string }[] = [
    { role: 'jekyll', name: result.jekyllName, label: '지킬' },
    { role: 'hyde', name: result.hydeName, label: '하이드' },
  ];
  // 내 줄을 위에 둔다
  if (yourRole === 'hyde') roles.reverse();

  return (
    <div className="jh-game-over">
      <div className="jh-over-container">
        <h1 className="jh-over-title">{winnerName}님 승리</h1>
        {yourRole !== null && (
          <p className="jh-over-result">{youWon ? '승리했습니다' : '패배했습니다'}</p>
        )}
        <p className="jh-over-reason">{REASON_LABELS[result.reason]}</p>

        <ul className="jh-over-scores">
          {roles.map((r) => (
            <li key={r.role} className="jh-over-score-row">
              <span className="jh-over-score-name">
                <span className="jh-over-score-name-text">
                  {r.name}
                  {yourRole === r.role && ' (나)'}
                </span>
                {result.winner === r.role && <span className="ui-tag">승리</span>}
              </span>
              <span className={`jh-over-score-value jh-over-role-${r.role}`}>{r.label}</span>
            </li>
          ))}
        </ul>

        {result.roundResults.length > 0 && (
          <div className="jh-over-rounds">
            <h3>라운드 결과</h3>
            <ul className="jh-over-round-list">
              {result.roundResults.map((r) => (
                <li key={r.round} className="jh-over-round-row">
                  <span className="jh-over-round-no">{r.round}</span>
                  <span className="jh-over-round-tricks">
                    지킬 {r.jekyllTricks} · 하이드 {r.hydeTricks}
                  </span>
                  <span className="jh-over-round-moved">마커 {r.moved}칸</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="jh-over-actions">
          <RematchControls
            rematch={rematch}
            offerClass="jh-rematch-offer"
            buttonClass="jh-action-button"
            countdownClass="jh-rematch-countdown"
          />
          <button type="button" className="jh-secondary-button" onClick={onPlayAgain}>
            새 게임 찾기
          </button>
        </div>
      </div>
    </div>
  );
}
