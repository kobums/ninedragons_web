import type {
  CTGameOverPayload,
  CTGameState,
  CTPlayerView,
  CTResultRow,
} from '../../types/citadels';
import {
  CT_BONUS_COMPLETE,
  CT_BONUS_FIRST,
  CT_BONUS_RAINBOW,
  CT_CITY_GOAL,
  ctBuiltValue,
  ctHasAllColors,
} from '../../types/citadels';
import './CitadelsGameOver.css';

interface CitadelsGameOverProps {
  // 마지막 스냅샷 (phase 'game_over')
  game: CTGameState;
  // ct_game_over 페이로드 — 신호+승자 보조 (없으면 스냅샷 result 로 그린다)
  result: CTGameOverPayload | null;
  // 사설 방 코드 — 있으면 같은 방 재대결 버튼을 보여준다 (공용 로비는 ''/생략)
  roomCode?: string;
  onFindNewGame: () => void;
}

// 승점 내림차순 → 동점이면 건물 수가 많은 쪽이 앞 (공식 타이브레이크)
function rank(a: CTPlayerView, b: CTPlayerView): number {
  if (b.score !== a.score) return b.score - a.score;
  return (b.built ?? []).length - (a.built ?? []).length;
}

export function CitadelsGameOver({
  game,
  result,
  roomCode,
  onFindNewGame,
}: CitadelsGameOverProps) {
  const players = [...(game.players ?? [])].sort(rank);
  const snap = game.result ?? null;
  const winnerSeats = snap?.winnerSeats ?? result?.winnerSeats ?? [];
  const winnerNames = snap?.winnerNames ?? result?.winnerNames ?? [];
  const rows: CTResultRow[] = snap?.rows ?? result?.rows ?? [];

  const isWinner = (seat: number) => winnerSeats.includes(seat);
  const youWon = game.yourSeat >= 0 && isWinner(game.yourSeat);
  const isSpectator = game.yourSeat < 0;

  // 서버가 보낸 점수 내역 문구 — 없으면 화면에서 조립한다
  const detailOf = (p: CTPlayerView): string => {
    const row = rows.find((r) => r.seat === p.seat);
    if (row?.detail) return row.detail;
    const parts = [`건물값 ${ctBuiltValue(p.built)}`];
    if (ctHasAllColors(p.built)) parts.push(`다섯 색 +${CT_BONUS_RAINBOW}`);
    if ((p.built ?? []).length >= CT_CITY_GOAL) {
      parts.push(
        isWinner(p.seat)
          ? `먼저 완성 +${CT_BONUS_FIRST}`
          : `완성 +${CT_BONUS_COMPLETE}`,
      );
    }
    return parts.join(' · ');
  };

  const scoreOf = (p: CTPlayerView): number =>
    rows.find((r) => r.seat === p.seat)?.score ?? p.score;

  const title =
    winnerNames.length > 0 ? `${winnerNames.join(', ')} 승리` : '게임 종료';

  return (
    <div className="ct-game-over">
      <div className="ct-game-over-container">
        <h1 className="ct-over-title">{title}</h1>
        {!isSpectator && winnerSeats.length > 0 && (
          <p className="ct-over-verdict">
            {youWon ? '승리했습니다' : '패배했습니다'}
          </p>
        )}

        {/* 승점 순위 — 동점은 건물 수가 많은 쪽이 앞선다 */}
        <ol className="ct-over-list">
          {players.map((p, i) => (
            <li key={p.seat} className="ct-over-row">
              <span className="ct-over-place">{i + 1}</span>
              <span className="ct-over-main">
                <span className="ct-over-name">
                  <span className="ct-over-name-text">
                    {p.name}
                    {p.seat === game.yourSeat && ' (나)'}
                  </span>
                  {p.bot && <span className="ui-tag">봇</span>}
                  {isWinner(p.seat) && <span className="ui-tag">승리</span>}
                </span>
                {/* 점수 내역 — 건물값 합에 보너스가 어떻게 붙었는지 */}
                <span className="ct-over-detail">{detailOf(p)}</span>
              </span>
              <span className="ct-over-score">{scoreOf(p)}점</span>
            </li>
          ))}
        </ol>

        <div className="ct-over-actions">
          {roomCode && (
            // 전체 리로드 + ?room 프리필 — 같은 코드로 다시 join 하면 관대한
            // 생성으로 같은 코드의 새 대기실이 열린다 (기존 흐름 재사용)
            <button
              type="button"
              className="ct-primary-button"
              onClick={() => {
                window.location.href = `${window.location.pathname}?room=${roomCode}`;
              }}
            >
              같은 방에서 재대결
            </button>
          )}
          <button
            type="button"
            className={roomCode ? 'ct-ghost-button' : 'ct-primary-button'}
            onClick={onFindNewGame}
          >
            새 게임 찾기
          </button>
        </div>
      </div>
    </div>
  );
}
