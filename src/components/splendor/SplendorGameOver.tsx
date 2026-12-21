import type {
  SLGameOverPayload,
  SLGameState,
  SLPlayerView,
} from '../../types/splendor';
import { slTotalCards } from '../../types/splendor';
import './SplendorGameOver.css';

interface SplendorGameOverProps {
  // 마지막 스냅샷 (phase 'game_over')
  game: SLGameState;
  // sl_game_over 페이로드 — 신호+승자 보조 (없으면 스냅샷 result 로 그린다)
  result: SLGameOverPayload | null;
  // 사설 방 코드 — 있으면 같은 방 재대결 버튼을 보여준다 (공용 로비는 ''/생략)
  roomCode?: string;
  onFindNewGame: () => void;
}

// 명성 점수 내림차순 → 동점이면 개발 카드 수가 적은 쪽이 앞 (공식 타이브레이크)
function rank(a: SLPlayerView, b: SLPlayerView): number {
  if (b.points !== a.points) return b.points - a.points;
  return slTotalCards(a.cards) - slTotalCards(b.cards);
}

// 종료 화면 — 제목 한 줄, 내 결과 한 줄, 순위표, 버튼 둘.
export function SplendorGameOver({
  game,
  result,
  roomCode,
  onFindNewGame,
}: SplendorGameOverProps) {
  const players = [...(game.players ?? [])].sort(rank);
  const snap = game.result ?? null;
  const winnerSeats = snap?.winnerSeats ?? result?.winnerSeats ?? [];
  const winnerNames = snap?.winnerNames ?? result?.winnerNames ?? [];

  const isWinner = (seat: number) => winnerSeats.includes(seat);
  const youWon = game.yourSeat >= 0 && isWinner(game.yourSeat);
  const isSpectator = game.yourSeat < 0;

  const title =
    winnerNames.length > 1
      ? `${winnerNames.join(', ')} 공동 승리`
      : winnerNames.length === 1
        ? `${winnerNames[0]} 승리`
        : '게임 종료';

  return (
    <div className="sl-game-over">
      <div className="sl-game-over-container">
        <h1 className="sl-over-title">{title}</h1>
        {!isSpectator && winnerSeats.length > 0 && (
          <p className="sl-over-verdict">
            {youWon ? '승리했습니다' : '패배했습니다'}
          </p>
        )}

        {/* 명성 점수 순위 — 동점은 개발 카드 수가 적은 쪽이 앞선다 */}
        <ul className="sl-over-roster">
          {players.map((p, i) => (
            <li key={p.seat} className="sl-over-row">
              <span className="sl-over-name">
                <span className="sl-over-rank">{i + 1}위</span>
                <span className="sl-over-name-text">
                  {p.name}
                  {p.seat === game.yourSeat && ' (나)'}
                </span>
                {p.bot && <span className="ui-tag">봇</span>}
                {isWinner(p.seat) && <span className="ui-tag">승리</span>}
              </span>
              <span className="sl-over-info">
                <span className="sl-over-detail">
                  카드 {slTotalCards(p.cards)} · 귀족 {(p.nobles ?? []).length}
                </span>
                <span className="sl-over-score">{p.points}점</span>
              </span>
            </li>
          ))}
        </ul>

        <div className="sl-over-actions">
          {roomCode && (
            // 전체 리로드 + ?room 프리필 — 같은 코드로 다시 join 하면 관대한
            // 생성으로 같은 코드의 새 대기실이 열린다 (기존 흐름 재사용)
            <button
              type="button"
              className="sl-over-primary"
              onClick={() => {
                window.location.href = `${window.location.pathname}?room=${roomCode}`;
              }}
            >
              같은 방에서 재대결
            </button>
          )}
          <button
            type="button"
            className={roomCode ? 'sl-over-secondary' : 'sl-over-primary'}
            onClick={onFindNewGame}
          >
            새 게임 찾기
          </button>
        </div>
      </div>
    </div>
  );
}
