import type { Rematch } from '../../hooks/useRematch';
import { RematchControls } from '../RematchControls';
import type { GSGameOver as GSGameOverPayload, GSSide } from '../../types/geister';
import './GSGameOver.css';

const REASON_LABEL: Record<GSGameOverPayload['reason'], string> = {
  escape: '좋은 유령 탈출',
  captured_all_good: '좋은 유령을 모두 잡음',
  fed_all_evil: '나쁜 유령을 모두 먹임',
};

interface GSGameOverProps {
  result: GSGameOverPayload;
  yourSide: GSSide | null;
  onPlayAgain: () => void;
  rematch: Rematch;
}

export function GSGameOver({
  result,
  yourSide,
  onPlayAgain,
  rematch,
}: GSGameOverProps) {
  const youWon = yourSide !== null && result.winner === yourSide;

  return (
    <div className="gs-game-over">
      <div className="gs-over-container">
        <h1 className="gs-over-title">{result.winnerName}님 승리</h1>
        {yourSide !== null && (
          <p className="gs-over-result">{youWon ? '승리했습니다' : '패배했습니다'}</p>
        )}
        <p className="gs-over-reason">{REASON_LABEL[result.reason]}</p>

        {/* 양쪽 유령의 정체 공개 — 파랑은 좋은 유령, 빨강은 나쁜 유령 */}
        <div className="gs-over-summary">
          {(['south', 'north'] as GSSide[]).map((side) => (
            <div key={side} className="gs-over-side">
              <span className="gs-over-side-label">
                {side === yourSide ? '나' : '상대'}
              </span>
              <div className="gs-over-ghosts">
                {result.ghosts
                  .filter((g) => g.side === side)
                  .map((g) => (
                    <span
                      key={g.id}
                      className={[
                        'gs-over-ghost',
                        g.good ? 'good' : 'evil',
                        g.captured ? 'captured' : '',
                        g.escaped ? 'escaped' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    />
                  ))}
              </div>
            </div>
          ))}
        </div>

        <div className="gs-over-actions">
          <RematchControls
            rematch={rematch}
            offerClass="gs-rematch-offer"
            buttonClass="gs-action-button"
            countdownClass="gs-rematch-countdown"
          />
          <button type="button" className="gs-secondary-button" onClick={onPlayAgain}>
            새 게임 찾기
          </button>
        </div>
      </div>
    </div>
  );
}
