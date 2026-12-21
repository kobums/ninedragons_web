import type {
  TichuGameOver as TichuGameOverPayload,
  TichuGameState,
  TichuPlayer,
} from '../../types/tichu';
import { teamOfSeat } from '../../types/tichu';
import './TichuGameOver.css';

interface TichuGameOverProps {
  // 마지막 스냅샷 (phase: 'game_over') — 최종 점수·승리 팀의 1차 출처
  game: TichuGameState | null;
  // tc_game_over payload (있으면 보조 출처)
  gameOver: TichuGameOverPayload | null;
  // 사설 방 코드 — 있으면 같은 방 재대결 버튼을 보여준다 (공용 로비는 ''/생략)
  roomCode?: string;
  onNewGame: () => void;
}

const TEAMS = [
  { key: '02', cls: 'team02', label: '0·2 팀' },
  { key: '13', cls: 'team13', label: '1·3 팀' },
] as const;

export function TichuGameOver({ game, gameOver, roomCode, onNewGame }: TichuGameOverProps) {
  const winnerTeam = game?.winnerTeam || gameOver?.winnerTeam || '';
  const scores = game?.scores ?? gameOver?.scores ?? null;
  const players: TichuPlayer[] = game?.players ?? gameOver?.players ?? [];

  const teamNames = (team: '02' | '13') =>
    players
      .filter((p) => teamOfSeat(p.seat) === team)
      .map((p) => p.name)
      .join(', ');

  // 관전(yourSeat -1)이면 어느 팀도 아니다 — 내 결과 줄 없음
  const myTeam =
    game && game.yourSeat >= 0 ? teamOfSeat(game.yourSeat) : null;
  const iWon = myTeam !== null && winnerTeam !== '' && myTeam === winnerTeam;

  return (
    <div className="tc-game-over">
      <div className="tc-game-over-panel">
        <h1 className="tc-game-over-title">
          {winnerTeam === ''
            ? '게임 종료'
            : `${winnerTeam === '02' ? '0·2 팀' : '1·3 팀'} 승리`}
        </h1>

        {myTeam !== null && winnerTeam !== '' && (
          <p className="tc-game-over-verdict">
            {iWon ? '승리했습니다' : '패배했습니다'}
          </p>
        )}

        {scores && (
          <ul className="tc-final-scores">
            {TEAMS.map((team) => (
              <li key={team.key} className={`tc-final-score ${team.cls}`}>
                <span className="tc-final-main">
                  <span className="tc-final-team">
                    {team.label}
                    {winnerTeam === team.key && (
                      <span className="ui-tag">승리</span>
                    )}
                  </span>
                  {teamNames(team.key) && (
                    <span className="tc-final-names">{teamNames(team.key)}</span>
                  )}
                </span>
                <strong>
                  {team.key === '02' ? scores.team02 : scores.team13}점
                </strong>
              </li>
            ))}
          </ul>
        )}

        {roomCode && (
          // 전체 리로드 + ?room 프리필 — 같은 코드로 다시 join 하면 관대한
          // 생성으로 같은 코드의 새 대기실이 열린다 (기존 흐름 재사용)
          <button
            type="button"
            className="tc-new-game-button"
            onClick={() => {
              window.location.href = `${window.location.pathname}?room=${roomCode}`;
            }}
          >
            같은 방에서 재대결
          </button>
        )}
        <button
          type="button"
          className={roomCode ? 'tc-ghost-button' : 'tc-new-game-button'}
          onClick={onNewGame}
        >
          새 게임 찾기
        </button>
      </div>
    </div>
  );
}
