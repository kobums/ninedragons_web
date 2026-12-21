import type { SFGameState, SFWinner } from '../../types/skyfall';
import { SF_ROLE_LABEL } from '../../types/skyfall';
import './SkyfallGameOver.css';

interface SkyfallGameOverProps {
  // 마지막 스냅샷 (phase 'game_over' — 전원 역할 공개 상태)
  game: SFGameState;
  winner: SFWinner;
  // 사설 방 코드 — 있으면 같은 방 재대결 버튼을 보여준다 (공용 로비는 ''/생략)
  roomCode?: string;
  onFindNewGame: () => void;
}

// 단판 승부 결과 오버레이 — 사설 방이면 같은 방 재대결, 아니면 "새 게임 찾기"만.
export function SkyfallGameOver({
  game,
  winner,
  roomCode,
  onFindNewGame,
}: SkyfallGameOverProps) {
  const myRole = game.yourRole;
  const myFaction = myRole === 'mafia' ? 'mafia' : 'citizen';
  const youWon = myRole !== '' && winner !== '' && myFaction === winner;

  const title =
    winner === 'mafia'
      ? '마피아 승리'
      : winner === 'citizen'
        ? '시민 승리'
        : '게임 종료';

  return (
    <div className="sf-game-over">
      <div className="sf-game-over-container">
        <h1 className="sf-over-title">{title}</h1>
        <p className="sf-over-reason">{game.dayNo}일차 종료</p>
        {myRole !== '' && (
          <p className="sf-over-verdict">
            {youWon ? '승리했습니다' : '패배했습니다'}
          </p>
        )}

        <ul className="sf-over-roster">
          {game.players.map((p) => (
            <li key={p.seat} className="sf-over-row">
              <span className="sf-over-name">
                <span className="sf-over-name-text">
                  {p.name}
                  {p.seat === game.yourSeat && ' (나)'}
                </span>
                {p.bot && <span className="ui-tag">봇</span>}
                {!p.alive && <span className="ui-tag">탈락</span>}
              </span>
              {p.role !== '' && (
                <span
                  className={`sf-over-role ${
                    p.role === 'mafia' ? 'mafia' : 'citizen'
                  }`}
                >
                  {SF_ROLE_LABEL[p.role]}
                </span>
              )}
            </li>
          ))}
        </ul>

        {roomCode && (
          // 전체 리로드 + ?room 프리필 — 같은 코드로 다시 join 하면 관대한
          // 생성으로 같은 코드의 새 대기실이 열린다 (기존 흐름 재사용)
          <button
            type="button"
            className="sf-primary-button"
            onClick={() => {
              window.location.href = `${window.location.pathname}?room=${roomCode}`;
            }}
          >
            같은 방에서 재대결
          </button>
        )}
        <button
          type="button"
          className={roomCode ? 'sf-ghost-button' : 'sf-primary-button'}
          onClick={onFindNewGame}
        >
          새 게임 찾기
        </button>
      </div>
    </div>
  );
}
