import type { CSSProperties } from 'react';
import type {
  ReversiCell,
  ReversiColor,
  ReversiEvent,
  ReversiGameState,
  ReversiStone,
} from '../../types/reversi';
import { REVERSI_BOARD_SIZE } from '../../types/reversi';
import './ReversiBoard.css';

const SIZE = REVERSI_BOARD_SIZE;

const cellKey = (row: number, col: number) => `${row},${col}`;

const COLOR_LABEL: Record<ReversiColor, string> = { black: '흑', white: '백' };

// 뒤집힘이 놓인 칸에서 바깥으로 번지도록 한 칸마다 늦추는 시간(ms)
const FLIP_STEP_MS = 45;

// ==================== 순수 판 (플레이 화면·종료 화면 공용) ====================
// 둘 곳은 서버가 준 legalMoves 를 그대로 쓴다. 규칙은 여기서 다시 계산하지 않는다.

interface ReversiGridProps {
  board: ReversiStone[][];
  lastMove: ReversiCell | null;
  // 직전 수로 뒤집힌 칸. 넘기면 그 돌에 뒤집힘 전환을 건다
  lastFlipped?: ReversiCell[];
  // 지금 누를 수 있는 칸. 내 차례일 때만 넘긴다
  legalMoves?: ReversiCell[];
  onPlace?: (row: number, col: number) => void;
}

export function ReversiGrid({
  board,
  lastMove,
  lastFlipped,
  legalMoves,
  onPlace,
}: ReversiGridProps) {
  const legalSet = new Set((legalMoves ?? []).map((c) => cellKey(c.row, c.col)));
  const flippedSet = new Set((lastFlipped ?? []).map((c) => cellKey(c.row, c.col)));

  return (
    <div className="rv-grid">
      {Array.from({ length: SIZE }).map((_, row) =>
        Array.from({ length: SIZE }).map((_, col) => {
          const key = cellKey(row, col);
          const stone = board[row]?.[col] ?? 0;
          const legal = stone === 0 && legalSet.has(key);
          const isLast = lastMove !== null && lastMove.row === row && lastMove.col === col;
          const flipped = stone !== 0 && flippedSet.has(key);

          const stoneClasses = [
            'rv-stone',
            stone === 1 ? 'rv-black' : 'rv-white',
            isLast ? 'rv-last' : '',
            flipped ? 'rv-flipped' : '',
          ]
            .filter(Boolean)
            .join(' ');

          // 놓인 칸에서 먼 돌일수록 조금 늦게 뒤집힌다
          const flipStyle =
            flipped && lastMove
              ? ({
                  '--rv-flip-delay': `${
                    (Math.max(Math.abs(row - lastMove.row), Math.abs(col - lastMove.col)) - 1) *
                    FLIP_STEP_MS
                  }ms`,
                } as CSSProperties)
              : undefined;

          const stateLabel = stone === 1 ? '흑' : stone === 2 ? '백' : legal ? '둘 곳' : '빈칸';

          return (
            <button
              key={key}
              type="button"
              className="rv-cell"
              disabled={!legal}
              aria-label={`${row + 1}행 ${col + 1}열 ${stateLabel}`}
              onClick={() => {
                if (legal) onPlace?.(row, col);
              }}
            >
              {/* key 를 색으로 두어 색이 바뀔 때마다 새로 붙인다. 그래야 뒤집힘 전환이 다시 돈다 */}
              {stone !== 0 && <span key={stone} className={stoneClasses} style={flipStyle} />}
              {legal && <span className="rv-hint" />}
            </button>
          );
        }),
      )}
    </div>
  );
}

// ==================== 플레이 화면 ====================

interface ReversiBoardProps {
  game: ReversiGameState;
  lastEvent: ReversiEvent | null;
  onPlace: (row: number, col: number) => void;
}

export function ReversiBoard({ game, lastEvent, onPlace }: ReversiBoardProps) {
  const myTurn = game.currentColor === game.yourColor;
  const opponentName = game.yourColor === 'black' ? game.whiteName : game.blackName;

  const statusText = myTurn ? '내 차례입니다' : `${opponentName}님 차례입니다`;

  const seat = (color: ReversiColor, name: string, count: number) => (
    <div className={`rv-seat${game.currentColor === color ? ' rv-active' : ''}`}>
      <span className={`rv-seat-stone rv-${color}`} />
      <span className="rv-seat-text">
        <span className="rv-seat-name">
          {name}
          {game.yourColor === color ? ' (나)' : ''}
        </span>
        <span className="rv-seat-count">
          {COLOR_LABEL[color]} {count}
        </span>
      </span>
    </div>
  );

  return (
    <div className="rv-board-page">
      {/* 입장·패스 알림은 잠시 상태 줄 자리에 뜬다 */}
      <div className={`rv-status${myTurn ? ' rv-my-turn' : ''}`} aria-live="polite">
        {lastEvent ? lastEvent.message : statusText}
      </div>

      <div className="rv-seats">
        {seat('black', game.blackName, game.blackCount)}
        {seat('white', game.whiteName, game.whiteCount)}
      </div>

      <ReversiGrid
        board={game.board}
        lastMove={game.lastMove}
        lastFlipped={game.lastFlipped}
        legalMoves={myTurn ? game.legalMoves : undefined}
        onPlace={onPlace}
      />
    </div>
  );
}
