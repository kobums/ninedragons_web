import type { MIGameOverPayload, MIGameState } from '../../types/mind';
import './MindGameOver.css';

interface MindGameOverProps {
  // 마지막 스냅샷 (phase 'game_over')
  game: MIGameState;
  // mi_game_over 페이로드 — 신호+결과 보조 (없으면 스냅샷 result 로 그린다)
  result: MIGameOverPayload | null;
  // 사설 방 코드 — 있으면 같은 방 재대결 버튼을 보여준다 (공용 로비는 ''/생략)
  roomCode?: string;
  onFindNewGame: () => void;
}

// 협력 게임이라 승패는 전원 공동이다 — 몇 라운드까지 갔는지가 기록.
export function MindGameOver({
  game,
  result,
  roomCode,
  onFindNewGame,
}: MindGameOverProps) {
  const players = game.players ?? [];
  const snap = game.result ?? null;

  const cleared = snap?.cleared ?? result?.cleared ?? false;
  const maxRound = game.maxRound > 0 ? game.maxRound : game.round;
  const reachedRound = snap?.round ?? result?.round ?? game.round;
  // 실패라면 그 라운드에서 멈춘 것이므로 직전 라운드까지가 클리어 기록
  const clearedCount = cleared
    ? maxRound
    : Math.max(0, Math.min(maxRound, reachedRound - 1));

  // 끝난 까닭(제한 시간·생명 소진)은 서버 문구에만 있다
  const message = snap?.message ?? result?.message ?? '';

  return (
    <div className="mi-game-over">
      <div className="mi-game-over-container">
        <h1 className="mi-over-title">
          {cleared ? '승리했습니다' : '패배했습니다'}
        </h1>
        {message && <p className="mi-over-message">{message}</p>}

        {/* 기록 — 클리어한 라운드 수와 남은 자원 */}
        <div className="mi-over-score">
          <span className="mi-over-score-value">
            {clearedCount}
            <span className="mi-over-score-max"> / {maxRound}</span>
          </span>
          <span className="mi-over-score-label">클리어한 라운드</span>
          <span className="mi-over-meters">
            생명 {game.lives} · 수리검 {game.stars}
          </span>
        </div>

        {/* 함께한 사람들 — 협력 게임이라 순위가 없다 */}
        <ul className="mi-over-roster">
          {players.map((p) => (
            <li key={p.seat} className="mi-over-row">
              <span className="mi-over-name">
                <span className="mi-over-name-text">
                  {p.name}
                  {p.seat === game.yourSeat && ' (나)'}
                </span>
                {p.bot && <span className="ui-tag">봇</span>}
              </span>
              <span className="mi-over-left">
                {p.handCount === 0 ? '전부 냄' : `${p.handCount}장 남음`}
              </span>
            </li>
          ))}
        </ul>

        <div className="mi-over-actions">
          {roomCode && (
            // 전체 리로드 + ?room 프리필 — 같은 코드로 다시 join 하면 관대한
            // 생성으로 같은 코드의 새 대기실이 열린다 (기존 흐름 재사용)
            <button
              type="button"
              className="mi-primary-button"
              onClick={() => {
                window.location.href = `${window.location.pathname}?room=${roomCode}`;
              }}
            >
              같은 방에서 재도전
            </button>
          )}
          <button
            type="button"
            className={roomCode ? 'mi-ghost-button' : 'mi-primary-button'}
            onClick={onFindNewGame}
          >
            새 게임 찾기
          </button>
        </div>
      </div>
    </div>
  );
}
