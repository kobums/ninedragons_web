import type {
  RUGameOverPayload,
  RUGameState,
  RUResultRow,
} from '../../types/rummikub';
import {
  ruRackPenalty,
  ruTileKey,
} from '../../types/rummikub';
import { RummikubTile } from './RummikubBoard';
import './RummikubGameOver.css';

interface RummikubGameOverProps {
  // 마지막 스냅샷 (phase 'game_over')
  game: RUGameState;
  // ru_game_over 페이로드 — 신호+정산 보조 (없으면 스냅샷 result 로 그린다)
  result: RUGameOverPayload | null;
  // 사설 방 코드 — 있으면 같은 방 재대결 버튼을 보여준다 (공용 로비는 ''/생략)
  roomCode?: string;
  onFindNewGame: () => void;
}

export function RummikubGameOver({
  game,
  result,
  roomCode,
  onFindNewGame,
}: RummikubGameOverProps) {
  const players = game.players ?? [];
  const snap = game.result ?? null;
  const winnerSeats = snap?.winnerSeats ?? result?.winnerSeats ?? [];
  const winnerNames = snap?.winnerNames ?? result?.winnerNames ?? [];
  const message = snap?.message ?? result?.message ?? '';

  // 정산 내역은 서버 rows 를 우선 쓰고, 없으면 최종 점수로 직접 세운다
  const rows: RUResultRow[] = (() => {
    const raw = snap?.rows ?? result?.rows ?? [];
    if (raw.length > 0) return [...raw].sort((a, b) => b.score - a.score);
    return [...players]
      .sort((a, b) => b.score - a.score)
      .map((p) => ({ seat: p.seat, score: p.score }));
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

  const sets = game.sets ?? [];
  const myRack = game.yourRack ?? [];
  const myPenalty = ruRackPenalty(myRack);

  return (
    <div className="ru-game-over">
      <div className="ru-game-over-container">
        <h1 className="ru-over-title">{title}</h1>
        {!isSpectator && winnerSeats.length > 0 && (
          <p className="ru-over-verdict">
            {youWon ? '승리했습니다' : '패배했습니다'}
          </p>
        )}
        {message && <p className="ru-over-sub">{message}</p>}

        {/* 순위표 — 점수 내림차순 */}
        <ul className="ru-over-rows">
          {rows.map((row, i) => {
            const p = playerOf(row.seat);
            return (
              <li key={row.seat} className="ru-over-row">
                <span className="ru-over-place">{i + 1}위</span>
                <span className="ru-over-who">
                  <span className="ru-over-name">
                    <span className="ru-over-name-text">
                      {nameOf(row.seat)}
                      {row.seat === game.yourSeat && ' (나)'}
                    </span>
                    {p?.bot && <span className="ui-tag">봇</span>}
                    {isWinner(row.seat) && <span className="ui-tag">승리</span>}
                    {p && !p.melded && <span className="ui-tag">미등록</span>}
                  </span>
                  <span className="ru-over-detail">
                    {row.detail || (p ? `남은 타일 ${p.rackCount}개` : '')}
                  </span>
                </span>
                <span className="ru-over-score">
                  {row.score > 0 ? `+${row.score}` : row.score}점
                </span>
              </li>
            );
          })}
        </ul>

        {/* 내 받침대에 남은 타일 */}
        {!isSpectator && myRack.length > 0 && (
          <div className="ru-over-section">
            <span className="ru-over-section-title">
              내 받침대 {myRack.length}개 · {myPenalty}점
            </span>
            <div className="ru-over-tiles">
              {myRack.map((tile) => (
                <RummikubTile key={ruTileKey(tile)} tile={tile} size="sm" />
              ))}
            </div>
          </div>
        )}

        {/* 마지막 테이블 */}
        {sets.length > 0 && (
          <div className="ru-over-section">
            <span className="ru-over-section-title">
              마지막 테이블 · 세트 {sets.length}개
            </span>
            <div className="ru-over-sets">
              {sets.map((set, i) => (
                <div key={i} className="ru-over-set">
                  {(set ?? []).map((tile) => (
                    <RummikubTile key={ruTileKey(tile)} tile={tile} size="sm" />
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="ru-over-actions">
          {roomCode && (
            // 전체 리로드 + ?room 프리필 — 같은 코드로 다시 join 하면 관대한
            // 생성으로 같은 코드의 새 대기실이 열린다 (기존 흐름 재사용)
            <button
              type="button"
              className="ru-primary-button"
              onClick={() => {
                window.location.href = `${window.location.pathname}?room=${roomCode}`;
              }}
            >
              같은 방에서 재대결
            </button>
          )}
          <button
            type="button"
            className={roomCode ? 'ru-ghost-button' : 'ru-primary-button'}
            onClick={onFindNewGame}
          >
            새 게임 찾기
          </button>
        </div>
      </div>
    </div>
  );
}
