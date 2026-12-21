import type {
  DMGameOverPayload,
  DMGameState,
  DMPlayerView,
} from '../../types/dalmuti';
import './DalmutiGameOver.css';

interface DalmutiGameOverProps {
  // 마지막 스냅샷 (phase 'game_over' — 3핸드 누적 점수 전원 공개)
  game: DMGameState;
  // dm_game_over 페이로드 (없으면 스냅샷에서 승자를 유추).
  // message 는 제목·순위표와 겹쳐 화면에 쓰지 않는다.
  result: DMGameOverPayload | null;
  // 사설 방 코드 — 있으면 같은 방 재대결 버튼을 보여준다 (공용 로비는 ''/생략)
  roomCode?: string;
  onFindNewGame: () => void;
}

// 승자 좌석들 — 서버 페이로드 우선, 없으면 최고 총점(동점 공동)으로 유추
function deriveWinnerSeats(
  players: DMPlayerView[],
  result: DMGameOverPayload | null,
): number[] {
  if (result?.winnerSeats && result.winnerSeats.length > 0) {
    return result.winnerSeats;
  }
  if (players.length === 0) return [];
  const best = Math.max(...players.map((p) => p.points));
  return players.filter((p) => p.points === best).map((p) => p.seat);
}

// 최종 결과 화면 — 3핸드 총점 순위 (동점 공동 순위).
export function DalmutiGameOver({
  game,
  result,
  roomCode,
  onFindNewGame,
}: DalmutiGameOverProps) {
  const players = game.players ?? [];
  const winnerSeats = deriveWinnerSeats(players, result);
  const winnerNames =
    result?.winners && result.winners.length > 0
      ? result.winners
      : players.filter((p) => winnerSeats.includes(p.seat)).map((p) => p.name);
  const youWon = game.yourSeat >= 0 && winnerSeats.includes(game.yourSeat);

  // 총점 높은 순 정렬 (같으면 좌석 순) — 동점은 공동 순위
  const standings = [...players].sort(
    (a, b) => b.points - a.points || a.seat - b.seat,
  );
  const placeOf = (p: DMPlayerView) =>
    standings.findIndex((s) => s.points === p.points) + 1;

  return (
    <div className="dm-game-over">
      <div className="dm-game-over-container">
        <h1 className="dm-over-title">
          {winnerNames.length > 0 ? winnerNames.join(', ') : '?'}
          {winnerNames.length > 1 ? ' 공동 승리' : ' 승리'}
        </h1>
        {game.yourSeat >= 0 && (
          <p className="dm-over-verdict">
            {youWon ? '승리했습니다' : '패배했습니다'}
          </p>
        )}

        {/* 3핸드 총점 순위표 */}
        <ul className="dm-over-roster">
          {standings.map((p) => (
            <li key={p.seat} className="dm-over-row">
              <span className="dm-over-name">
                <span className="dm-over-rank">{placeOf(p)}위</span>
                <span className="dm-over-name-text">
                  {p.name}
                  {p.seat === game.yourSeat && ' (나)'}
                </span>
                {p.bot && <span className="ui-tag">봇</span>}
                {winnerSeats.includes(p.seat) && (
                  <span className="ui-tag">승리</span>
                )}
              </span>
              <span className="dm-over-score">{p.points}점</span>
            </li>
          ))}
        </ul>

        <div className="dm-over-actions">
          {roomCode && (
            // 전체 리로드 + ?room 프리필 — 같은 코드로 다시 join 하면 관대한
            // 생성으로 같은 코드의 새 대기실이 열린다 (기존 흐름 재사용)
            <button
              type="button"
              className="dm-primary-button"
              onClick={() => {
                window.location.href = `${window.location.pathname}?room=${roomCode}`;
              }}
            >
              같은 방에서 재대결
            </button>
          )}
          <button
            type="button"
            className={roomCode ? 'dm-ghost-button' : 'dm-primary-button'}
            onClick={onFindNewGame}
          >
            새 게임 찾기
          </button>
        </div>
      </div>
    </div>
  );
}
