import type {
  OCGameOverPayload,
  OCGameState,
  OCRankingEntry,
} from '../../types/onecard';
import {
  OC_JOKER_BLACK,
  OC_JOKER_COLOR,
  ocCardLabel,
  ocCardSuit,
  ocIsJoker,
  ocIsRedSuit,
} from '../../types/onecard';
import './OneCardGameOver.css';

interface OneCardGameOverProps {
  // 마지막 스냅샷 (phase 'game_over')
  game: OCGameState;
  // oc_game_over 페이로드 — 없으면 스냅샷의 result 에서 찾는다
  gameOver: OCGameOverPayload | null;
  // 사설 방 코드 — 있으면 같은 방 재대결 버튼을 보여준다 (공용 로비는 ''/생략)
  roomCode?: string;
  onFindNewGame: () => void;
}

// 남은 손패의 작은 카드 한 장 — 무늬 카드는 "♥7", 조커는 색 칸에 "조커"
function OCMiniCard({ code }: { code: string }) {
  const joker = ocIsJoker(code);
  const classes = [
    'play-card',
    'mini',
    'oc-card',
    code === OC_JOKER_BLACK ? 'joker-black' : '',
    code === OC_JOKER_COLOR ? 'joker-color' : '',
    joker ? '' : 'paper',
    !joker && ocIsRedSuit(ocCardSuit(code)) ? 'red' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <span className={classes} role="img" aria-label={`${ocCardLabel(code)} 카드`}>
      {joker ? '조커' : ocCardLabel(code)}
    </span>
  );
}

// 손패를 먼저 비운 사람이 이긴다. 나머지는 남은 장수가 적은 순서다.
export function OneCardGameOver({
  game,
  gameOver,
  roomCode,
  onFindNewGame,
}: OneCardGameOverProps) {
  const players = game.players ?? [];

  // 순위: 페이로드 → 스냅샷 result → 좌석 뷰에서 유도(남은 장수, 좌석 순) 순으로 찾는다
  const ranking: OCRankingEntry[] = (() => {
    const fromPayload = gameOver?.ranking ?? [];
    if (fromPayload.length > 0) return fromPayload;
    const fromResult = game.result?.ranking ?? [];
    if (fromResult.length > 0) return fromResult;
    return [...players]
      .sort((a, b) => a.handCount - b.handCount || a.seat - b.seat)
      .map((p) => ({
        seat: p.seat,
        name: p.name,
        handCount: p.handCount,
        hand: [],
      }));
  })();

  const winnerSeat =
    gameOver?.winnerSeat ?? game.result?.winnerSeat ?? ranking[0]?.seat ?? -1;
  const winnerName =
    gameOver?.winnerName ||
    ranking.find((r) => r.seat === winnerSeat)?.name ||
    players.find((p) => p.seat === winnerSeat)?.name ||
    '';

  const isSpectator = game.yourSeat < 0;
  const youWon = !isSpectator && winnerSeat >= 0 && winnerSeat === game.yourSeat;

  const isBot = (seat: number) =>
    players.find((p) => p.seat === seat)?.bot ?? false;

  return (
    <div className="oc-game-over">
      <div className="oc-game-over-container">
        <h1 className="oc-over-title">
          {winnerName ? `${winnerName}님 승리` : '게임 종료'}
        </h1>
        {!isSpectator && (
          <p className="oc-over-verdict">
            {youWon ? '승리했습니다' : '패배했습니다'}
          </p>
        )}

        <ol className="oc-over-ranking">
          {ranking.map((r, index) => {
            const hand = r.hand ?? [];
            return (
              <li key={r.seat} className="oc-over-row">
                <div className="oc-over-line">
                  <span className="oc-over-rank">{index + 1}위</span>
                  <span className="oc-over-name">
                    <span className="oc-over-name-text">
                      {r.name}
                      {r.seat === game.yourSeat && ' (나)'}
                    </span>
                    {isBot(r.seat) && <span className="ui-tag">봇</span>}
                    {r.seat === winnerSeat && <span className="ui-tag">승리</span>}
                  </span>
                  <span className="oc-over-info">손패 {r.handCount}장</span>
                </div>
                {hand.length > 0 && (
                  <div className="oc-over-hand">
                    {hand.map((code, i) => (
                      <OCMiniCard key={`${code}-${i}`} code={code} />
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        {roomCode && (
          // 전체 리로드 + ?room 프리필 — 같은 코드로 다시 join 하면 관대한
          // 생성으로 같은 코드의 새 대기실이 열린다 (다인 게임 공통 흐름)
          <button
            type="button"
            className="oc-primary-button"
            onClick={() => {
              window.location.href = `${window.location.pathname}?room=${roomCode}`;
            }}
          >
            같은 방에서 재대결
          </button>
        )}
        <button type="button" className="oc-ghost-button" onClick={onFindNewGame}>
          새 게임 찾기
        </button>
      </div>
    </div>
  );
}
