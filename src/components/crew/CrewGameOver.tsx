import type { CWGameOverPayload, CWGameState } from '../../types/crew';
import {
  CW_DEFAULT_MAX_MISSION,
  CW_FAIL_TEXT,
  CW_SUIT_LABEL,
  cwCardKey,
} from '../../types/crew';
import './CrewGameOver.css';

interface CrewGameOverProps {
  // 마지막 스냅샷 (phase 'game_over')
  game: CWGameState;
  // cw_game_over 페이로드 — 신호+결과 보조 (없으면 스냅샷 result 로 그린다)
  result: CWGameOverPayload | null;
  // 사설 방 코드 — 있으면 같은 방 재도전 버튼을 보여준다 (공용 로비는 ''/생략)
  roomCode?: string;
  onFindNewGame: () => void;
}

// 협력 게임이라 승패는 전원 공동이다 — 몇 단계까지 갔는지가 기록.
export function CrewGameOver({
  game,
  result,
  roomCode,
  onFindNewGame,
}: CrewGameOverProps) {
  const players = game.players ?? [];
  const tasks = game.tasks ?? [];
  const snap = game.result ?? null;
  const maxMission = game.maxMission || CW_DEFAULT_MAX_MISSION;

  const cleared = snap?.cleared ?? result?.cleared ?? false;
  const failedReason = snap?.failedReason ?? result?.failedReason ?? '';
  // 실패라면 그 단계에서 멈춘 것이므로 직전 단계까지가 클리어 기록
  const reachedMission = snap?.mission ?? result?.mission ?? game.mission;
  const clearedCount = cleared
    ? maxMission
    : Math.max(0, Math.min(maxMission, reachedMission - 1));

  const title = cleared ? '임무 완수' : '임무 실패';
  const message =
    snap?.message ??
    result?.message ??
    (cleared
      ? `${maxMission}단계를 모두 완수했습니다`
      : failedReason !== ''
        ? CW_FAIL_TEXT[failedReason]
        : '임무를 완수하지 못했습니다');

  return (
    <div className="cw-scope cw-game-over">
      <div className="cw-game-over-container">
        <h1 className="cw-over-title">{title}</h1>
        <p className="cw-over-message">{message}</p>
        {/* 기록 — 완수한 임무 단계 수 */}
        {!cleared && (
          <p className="cw-over-score">
            {maxMission}단계 중 {clearedCount}단계 완수
          </p>
        )}

        {/* 참가자 — 마지막 라운드에 맡았던 과제 카드와 성적 */}
        <ul className="cw-over-roster">
          {players.map((p) => {
            const mine = tasks.filter((t) => t.seat === p.seat);
            const mineDone = mine.filter((t) => t.done).length;
            return (
              <li key={p.seat} className="cw-over-row">
                <span className="cw-over-name">
                  <span className="cw-over-name-text">
                    {p.name}
                    {p.seat === game.yourSeat && ' (나)'}
                  </span>
                  {p.bot && <span className="ui-tag">봇</span>}
                  {p.seat === game.commanderSeat && (
                    <span className="ui-tag">사령관</span>
                  )}
                </span>
                <span className="cw-over-tasks">
                  {mine.map((task) => (
                    <span
                      key={cwCardKey(task)}
                      className={`play-card mini cw-card suit-${task.suit} ${
                        task.done ? '' : 'dimmed'
                      }`}
                      title={`${CW_SUIT_LABEL[task.suit]} ${task.rank} ${
                        task.done ? '완수' : '미완수'
                      }`}
                    >
                      {CW_SUIT_LABEL[task.suit]} {task.rank}
                    </span>
                  ))}
                  <span className="cw-over-count">
                    {mine.length === 0
                      ? '과제 없음'
                      : `과제 ${mineDone}/${mine.length}`}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>

        <div className="cw-over-actions">
          {roomCode && (
            // 전체 리로드 + ?room 프리필 — 같은 코드로 다시 join 하면 관대한
            // 생성으로 같은 코드의 새 대기실이 열린다 (기존 흐름 재사용)
            <button
              type="button"
              className="cw-primary-button"
              onClick={() => {
                window.location.href = `${window.location.pathname}?room=${roomCode}`;
              }}
            >
              같은 방에서 재도전
            </button>
          )}
          <button
            type="button"
            className={roomCode ? 'cw-ghost-button' : 'cw-primary-button'}
            onClick={onFindNewGame}
          >
            새 게임 찾기
          </button>
        </div>
      </div>
    </div>
  );
}
