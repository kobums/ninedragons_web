import type { MTResult } from '../../types/mighty';
import { BID_SUIT_LABEL } from './mightyRules';
import './MightyGameOver.css';

interface MightyGameOverProps {
  result: MTResult;
  // 내 좌석 (승패 판정용 — 이름은 중복될 수 있어 좌석으로 판정). 모르면 null.
  yourSeat: number | null;
  // 사설 방 코드 — 있으면 같은 방 재대결 버튼을 보여준다 (공용 로비는 ''/생략)
  roomCode?: string;
  onFindNewGame: () => void;
}

// 단판 승부 결과 오버레이 — 제목(이긴 팀) · 내 결과 · 팀별 점수카드 · 버튼.
export function MightyGameOver({
  result,
  yourSeat,
  roomCode,
  onFindNewGame,
}: MightyGameOverProps) {
  const onDeclarerTeam =
    yourSeat !== null &&
    (yourSeat === result.contract.declarer || yourSeat === result.friendSeat);
  const youWon = yourSeat !== null && (onDeclarerTeam ? result.win : !result.win);

  const teams = [
    {
      key: 'declarer',
      label: '주공팀',
      names: result.declarerTeam,
      points: result.declarerPoints,
      won: result.win,
    },
    {
      key: 'defender',
      label: '수비팀',
      names: result.defenderTeam,
      points: result.defenderPoints,
      won: !result.win,
    },
  ];

  return (
    <div className="mt-game-over">
      <div className="mt-game-over-container">
        <h1 className="mt-over-title">
          {result.win ? '주공팀 승리' : '수비팀 승리'}
        </h1>
        {yourSeat !== null && (
          <p className="mt-over-verdict">
            {youWon ? '승리했습니다' : '패배했습니다'}
          </p>
        )}
        <p className="mt-over-contract">
          공약 {BID_SUIT_LABEL[result.contract.suit]} {result.contract.count}
        </p>

        <ul className="mt-over-teams">
          {teams.map((team) => (
            <li key={team.key} className="mt-over-team">
              <span className="mt-over-team-main">
                <span className="mt-over-team-label">
                  {team.label}
                  {team.won && <span className="ui-tag">승리</span>}
                </span>
                <span className="mt-over-names">{team.names.join(', ')}</span>
              </span>
              <span className="mt-over-points">점수카드 {team.points}장</span>
            </li>
          ))}
        </ul>

        {roomCode && (
          // 전체 리로드 + ?room 프리필 — 같은 코드로 다시 join 하면 관대한
          // 생성으로 같은 코드의 새 대기실이 열린다 (기존 흐름 재사용)
          <button
            type="button"
            className="mt-primary-button"
            onClick={() => {
              window.location.href = `${window.location.pathname}?room=${roomCode}`;
            }}
          >
            같은 방에서 재대결
          </button>
        )}
        <button
          type="button"
          className={roomCode ? 'mt-ghost-button' : 'mt-primary-button'}
          onClick={onFindNewGame}
        >
          새 게임 찾기
        </button>
      </div>
    </div>
  );
}
