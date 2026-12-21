import type { DVGameOver as DVGameOverPayload } from '../../types/davinci';
import { DVTileRow } from './DVTileRow';
import './DVGameOver.css';

interface DVGameOverProps {
  result: DVGameOverPayload;
  yourSeat: number | null;
  // 사설 방 코드 — 있으면 같은 방 재대결 버튼을 보여준다 (공용 로비는 ''/생략)
  roomCode?: string;
  onPlayAgain: () => void;
}

export function DVGameOver({ result, yourSeat, roomCode, onPlayAgain }: DVGameOverProps) {
  const seated = yourSeat !== null && yourSeat >= 0;
  const youWon = seated && result.winnerSeat === yourSeat;

  return (
    <div className="dv-game-over">
      <div className="dv-game-over-container">
        <h1 className="dv-over-title">{result.winnerName} 승리</h1>
        {seated && (
          <p className="dv-over-verdict">{youWon ? '승리했습니다' : '패배했습니다'}</p>
        )}
        {result.reason === 'forfeit_win' && (
          <p className="dv-over-verdict">상대가 돌아오지 않아 몰수패 처리되었습니다</p>
        )}

        <div className="dv-over-board">
          {result.players.map((p) => (
            <DVTileRow
              key={p.seat}
              player={p}
              isYou={p.seat === yourSeat}
              isCurrent={false}
              isWinner={p.seat === result.winnerSeat}
            />
          ))}
        </div>

        {roomCode && (
          // 전체 리로드 + ?room 프리필 — 같은 코드로 다시 join 하면 관대한
          // 생성으로 같은 코드의 새 대기실이 열린다 (기존 흐름 재사용)
          <button
            type="button"
            className="dv-primary-button"
            onClick={() => {
              window.location.href = `${window.location.pathname}?room=${roomCode}`;
            }}
          >
            같은 방에서 재대결
          </button>
        )}
        <button
          type="button"
          className={roomCode ? 'dv-ghost-button' : 'dv-primary-button'}
          onClick={onPlayAgain}
        >
          새 게임 찾기
        </button>
      </div>
    </div>
  );
}
