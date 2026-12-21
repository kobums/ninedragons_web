import type { SPGameState } from '../../types/spyfall';
import { SP_REASON_LABEL } from '../../types/spyfall';
import './SpyfallGameOver.css';

interface SpyfallGameOverProps {
  // 마지막 스냅샷 (phase 'game_over' — result 로 스파이·정답 공개)
  game: SPGameState;
  // 사설 방 코드 — 있으면 같은 방 재대결 버튼을 보여준다 (공용 로비는 ''/생략)
  roomCode?: string;
  onFindNewGame: () => void;
}

// 단판 승부 결과 오버레이 — 사설 방이면 같은 방 재대결, 아니면 "새 게임 찾기"만.
export function SpyfallGameOver({ game, roomCode, onFindNewGame }: SpyfallGameOverProps) {
  const result = game.result ?? null;
  const winner = result?.winner ?? null;
  // 관전자(yourSeat -1)는 승패가 없다
  const hasSeat = game.yourSeat >= 0;
  const youWon =
    winner !== null && (game.isSpy ? winner === 'spy' : winner === 'citizen');

  const title =
    winner === 'spy'
      ? '스파이 승리'
      : winner === 'citizen'
        ? '일반인 승리'
        : '게임 종료';

  // 사유 한 줄 — 동표로 아무도 지목되지 않은 경우만 따로 말한다
  const why = result
    ? result.reason === 'vote_missed' && result.topSeat < 0
      ? '표가 갈려 아무도 검거되지 않았습니다'
      : SP_REASON_LABEL[result.reason]
    : '';
  const guessed =
    result &&
    (result.reason === 'guess_right' || result.reason === 'guess_wrong')
      ? result.guessedLocation
      : '';

  return (
    <div className="sp-game-over">
      <div className="sp-game-over-container">
        <h1 className="sp-over-title">{title}</h1>
        {why && <p className="sp-over-reason">{why}</p>}
        {winner !== null && hasSeat && (
          <p className="sp-over-verdict">
            {youWon ? '승리했습니다' : '패배했습니다'}
          </p>
        )}

        {/* 공개된 정답과 스파이의 추리 */}
        {result && (
          <div className="sp-over-facts">
            <p className="sp-over-fact">
              <span className="sp-over-fact-label">정답</span>
              {result.location}
            </p>
            {guessed && (
              <p className="sp-over-fact">
                <span className="sp-over-fact-label">추리</span>
                {guessed}
              </p>
            )}
          </div>
        )}

        <ul className="sp-over-roster">
          {game.players.map((p) => {
            const isSpy = result !== null && p.seat === result.spySeat;
            return (
              <li key={p.seat} className="sp-over-row">
                <span className="sp-over-name">
                  <span className="sp-over-name-text">
                    {p.name}
                    {p.seat === game.yourSeat && ' (나)'}
                  </span>
                  {p.bot && <span className="ui-tag">봇</span>}
                  {result?.reason === 'vote_missed' &&
                    p.seat === result.topSeat && (
                      <span className="ui-tag">최다 득표</span>
                    )}
                </span>
                {result && (
                  <span className={`sp-over-role ${isSpy ? 'spy' : 'citizen'}`}>
                    {isSpy ? '스파이' : '일반인'}
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        {roomCode && (
          // 전체 리로드 + ?room 프리필 — 같은 코드로 다시 join 하면 관대한
          // 생성으로 같은 코드의 새 대기실이 열린다 (기존 흐름 재사용)
          <button
            type="button"
            className="sp-primary-button"
            onClick={() => {
              window.location.href = `${window.location.pathname}?room=${roomCode}`;
            }}
          >
            같은 방에서 재대결
          </button>
        )}
        <button
          type="button"
          className={roomCode ? 'sp-ghost-button' : 'sp-primary-button'}
          onClick={onFindNewGame}
        >
          새 게임 찾기
        </button>
      </div>
    </div>
  );
}
