import type {
  BZGameOverPayload,
  BZGameState,
  BZResultRow,
} from '../../types/bohnanza';
import './BohnanzaGameOver.css';

interface BohnanzaGameOverProps {
  // 마지막 스냅샷 (phase 'game_over')
  game: BZGameState;
  // bz_game_over 페이로드 — 신호+정산 보조 (없으면 스냅샷 result 로 그린다)
  result: BZGameOverPayload | null;
  // 사설 방 코드 — 있으면 같은 방 재대결 버튼을 보여준다 (공용 로비는 ''/생략)
  roomCode?: string;
  onFindNewGame: () => void;
}

export function BohnanzaGameOver({
  game,
  result,
  roomCode,
  onFindNewGame,
}: BohnanzaGameOverProps) {
  const players = game.players ?? [];
  const snap = game.result ?? null;
  const winnerSeats = snap?.winnerSeats ?? result?.winnerSeats ?? [];
  const winnerNames = snap?.winnerNames ?? result?.winnerNames ?? [];

  // 정산 내역은 서버 rows 를 우선 쓰고, 없으면 최종 금화로 직접 세운다.
  // 정렬 규칙은 승리 규칙과 같다 — 금화 내림차순, 동점이면 손에 든 카드가 많은 쪽.
  const rows: BZResultRow[] = (() => {
    const raw = snap?.rows ?? result?.rows ?? [];
    const list =
      raw.length > 0
        ? [...raw]
        : players.map((p) => ({
            seat: p.seat,
            coins: p.coins,
            handCount: p.handCount,
          }));
    return list.sort(
      (a, b) => b.coins - a.coins || (b.handCount ?? 0) - (a.handCount ?? 0),
    );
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

  // 금화 동점자가 있으면 승부를 가른 손패 장수를 함께 적는다
  const topCoins = rows[0]?.coins ?? 0;
  const tied = rows.filter((r) => r.coins === topCoins).length > 1;

  return (
    <div className="bz-game-over">
      <div className="bz-game-over-container">
        <h1 className="bz-over-title">{title}</h1>
        {!isSpectator && winnerSeats.length > 0 && (
          <p className="bz-over-verdict">
            {youWon ? '승리했습니다' : '패배했습니다'}
          </p>
        )}

        {/* 순위표 — 금화 내림차순, 동점이면 손에 든 카드가 많은 쪽이 위 */}
        <ol className="bz-over-ranks">
          {rows.map((row, i) => {
            const p = playerOf(row.seat);
            return (
              <li key={row.seat} className="bz-over-row">
                <span className="bz-over-place">{i + 1}위</span>
                <span className="bz-over-name">
                  <span className="bz-over-name-text">
                    {nameOf(row.seat)}
                    {row.seat === game.yourSeat && ' (나)'}
                  </span>
                  {p?.bot && <span className="ui-tag">봇</span>}
                  {isWinner(row.seat) && <span className="ui-tag">승리</span>}
                </span>
                <span className="bz-over-score">
                  {tied && (
                    <span className="bz-over-hand">
                      손패 {row.handCount ?? 0}장
                    </span>
                  )}
                  <span className="bz-over-coins">금화 {row.coins}</span>
                </span>
              </li>
            );
          })}
        </ol>

        {tied && (
          <p className="bz-over-tiebreak">
            금화가 같으면 손패가 많은 쪽이 이깁니다
          </p>
        )}

        <div className="bz-over-actions">
          {roomCode && (
            // 전체 리로드 + ?room 프리필 — 같은 코드로 다시 join 하면 관대한
            // 생성으로 같은 코드의 새 대기실이 열린다 (기존 흐름 재사용)
            <button
              type="button"
              className="bz-primary-button"
              onClick={() => {
                window.location.href = `${window.location.pathname}?room=${roomCode}`;
              }}
            >
              같은 방에서 재대결
            </button>
          )}
          <button
            type="button"
            className={roomCode ? 'bz-ghost-button' : 'bz-primary-button'}
            onClick={onFindNewGame}
          >
            새 게임 찾기
          </button>
        </div>
      </div>
    </div>
  );
}
