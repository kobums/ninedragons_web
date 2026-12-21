import type {
  SUGameOverPayload,
  SUGameState,
  SUResultRow,
} from '../../types/startups';
import { suMoney } from '../../types/startups';
import './StartupsGameOver.css';

interface StartupsGameOverProps {
  // 마지막 스냅샷 (phase 'game_over')
  game: SUGameState;
  // su_game_over 페이로드 — 신호+정산 보조 (없으면 스냅샷 result 로 그린다)
  result: SUGameOverPayload | null;
  // 사설 방 코드 — 있으면 같은 방 재대결 버튼을 보여준다 (공용 로비는 ''/생략)
  roomCode?: string;
  onFindNewGame: () => void;
}

export function StartupsGameOver({
  game,
  result,
  roomCode,
  onFindNewGame,
}: StartupsGameOverProps) {
  const players = game.players ?? [];
  const snap = game.result ?? null;
  const winnerSeats = snap?.winnerSeats ?? result?.winnerSeats ?? [];
  const winnerNames = snap?.winnerNames ?? result?.winnerNames ?? [];

  // 정산 내역은 서버 rows 를 우선 쓰고, 없으면 최종 돈으로 직접 세운다
  const rows: SUResultRow[] = (() => {
    const raw = snap?.rows ?? result?.rows ?? [];
    if (raw.length > 0) return [...raw].sort((a, b) => b.money - a.money);
    return [...players]
      .sort((a, b) => b.money - a.money)
      .map((p) => ({ seat: p.seat, money: p.money }));
  })();

  const nameOf = (seat: number) =>
    players.find((p) => p.seat === seat)?.name ?? `${seat + 1}번`;
  const playerOf = (seat: number) => players.find((p) => p.seat === seat);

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
    <div className="su-game-over">
      <div className="su-game-over-container">
        <h1 className="su-over-title">{title}</h1>
        {!isSpectator && winnerSeats.length > 0 && (
          <p className="su-over-verdict">
            {youWon ? '승리했습니다' : '패배했습니다'}
          </p>
        )}

        {/* 순위표 — 최종 돈 내림차순, 서버가 준 정산 문장을 아래에 붙인다 */}
        <ul className="su-over-rows">
          {rows.map((row) => {
            const p = playerOf(row.seat);
            return (
              <li key={row.seat} className="su-over-row">
                <span className="su-over-main">
                  <span className="su-over-name">
                    <span className="su-over-name-text">
                      {nameOf(row.seat)}
                      {row.seat === game.yourSeat && ' (나)'}
                    </span>
                    {p?.bot && <span className="ui-tag">봇</span>}
                    {isWinner(row.seat) && <span className="ui-tag">승리</span>}
                  </span>
                  <span className="su-over-money">{suMoney(row.money)}</span>
                </span>
                {row.detail && (
                  <span className="su-over-detail">{row.detail}</span>
                )}
              </li>
            );
          })}
        </ul>

        <div className="su-over-actions">
          {roomCode && (
            // 전체 리로드 + ?room 프리필 — 같은 코드로 다시 join 하면 관대한
            // 생성으로 같은 코드의 새 대기실이 열린다 (기존 흐름 재사용)
            <button
              type="button"
              className="su-primary-button"
              onClick={() => {
                window.location.href = `${window.location.pathname}?room=${roomCode}`;
              }}
            >
              같은 방에서 재대결
            </button>
          )}
          <button
            type="button"
            className={roomCode ? 'su-ghost-button' : 'su-primary-button'}
            onClick={onFindNewGame}
          >
            새 게임 찾기
          </button>
        </div>
      </div>
    </div>
  );
}
