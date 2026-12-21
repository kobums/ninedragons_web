import type {
  BGGameOverPayload,
  BGGameState,
  BGPlayerView,
} from '../../types/bang';
import { BG_WINNER_LABEL, bgRoleName } from '../../types/bang';
import './BangGameOver.css';

interface BangGameOverProps {
  // 마지막 스냅샷 (phase 'game_over')
  game: BGGameState;
  // bg_game_over 페이로드 — 신호+승자 보조 (없으면 스냅샷 result 로 그린다)
  result: BGGameOverPayload | null;
  // 사설 방 코드 — 있으면 같은 방 재대결 버튼을 보여준다 (공용 로비는 ''/생략)
  roomCode?: string;
  onFindNewGame: () => void;
}

// 살아남은 사람 먼저, 그다음 좌석 순 (원탁 순서를 유지한다)
function rank(a: BGPlayerView, b: BGPlayerView): number {
  if (a.alive !== b.alive) return a.alive ? -1 : 1;
  return a.seat - b.seat;
}

// 게임 종료 — 제목 한 줄, 내 결과 한 줄, 전원 역할 공개, 버튼 둘.
export function BangGameOver({
  game,
  result,
  roomCode,
  onFindNewGame,
}: BangGameOverProps) {
  const players = [...(game.players ?? [])].sort(rank);
  const snap = game.result ?? null;
  const winner = snap?.winner ?? result?.winner ?? '';
  const winnerSeats = snap?.winnerSeats ?? result?.winnerSeats ?? [];
  const winnerNames = snap?.winnerNames ?? result?.winnerNames ?? [];

  const isWinner = (seat: number) => winnerSeats.includes(seat);
  const youWon = game.yourSeat >= 0 && isWinner(game.yourSeat);
  const isSpectator = game.yourSeat < 0;

  const title =
    BG_WINNER_LABEL[winner] ??
    (winnerNames.length > 0 ? `${winnerNames.join(', ')} 승리` : '게임 종료');

  return (
    <div className="bg-game-over">
      <div className="bg-game-over-container">
        <h1 className="bg-over-title">{title}</h1>
        {!isSpectator && winnerSeats.length > 0 && (
          <p className="bg-over-verdict">
            {youWon ? '승리했습니다' : '패배했습니다'}
          </p>
        )}

        {/* 전원 역할 공개 */}
        <ul className="bg-over-list">
          {players.map((p) => (
            <li
              key={p.seat}
              className={`bg-over-row ${p.alive ? '' : 'dead'}`}
            >
              <span className="bg-over-row-name">
                <span className="bg-over-row-name-text">
                  {p.name}
                  {p.seat === game.yourSeat && ' (나)'}
                </span>
                {p.bot && <span className="ui-tag">봇</span>}
                {isWinner(p.seat) && <span className="ui-tag">승리</span>}
                {!p.alive && <span className="ui-tag">탈락</span>}
              </span>
              <span className="bg-over-row-info">
                {p.alive && (
                  <span className="bg-over-row-hp">
                    체력 {p.hp}/{p.maxHp}
                  </span>
                )}
                <span className={`bg-over-row-role r-${p.role ?? ''}`}>
                  {bgRoleName(p.role)}
                </span>
              </span>
            </li>
          ))}
        </ul>

        <div className="bg-over-actions">
          {roomCode && (
            // 전체 리로드 + ?room 프리필 — 같은 코드로 다시 join 하면 관대한
            // 생성으로 같은 코드의 새 대기실이 열린다 (기존 흐름 재사용)
            <button
              type="button"
              className="bg-over-primary"
              onClick={() => {
                window.location.href = `${window.location.pathname}?room=${roomCode}`;
              }}
            >
              같은 방에서 재대결
            </button>
          )}
          <button
            type="button"
            className={roomCode ? 'bg-over-secondary' : 'bg-over-primary'}
            onClick={onFindNewGame}
          >
            새 게임 찾기
          </button>
        </div>
      </div>
    </div>
  );
}
