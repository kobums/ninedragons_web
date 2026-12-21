import type { CSSProperties } from 'react';
import type {
  SamokCell,
  SamokColor,
  SamokEvent,
  SamokGameState,
  SamokStone,
} from '../../types/samok';
import { SAMOK_COLS, SAMOK_ROWS } from '../../types/samok';
import './SamokBoard.css';

const ROWS = Array.from({ length: SAMOK_ROWS }, (_, row) => row);
const COLS = Array.from({ length: SAMOK_COLS }, (_, col) => col);

const cellKey = (row: number, col: number) => `${row},${col}`;

const stoneColor = (stone: SamokStone): SamokColor => (stone === 1 ? 'red' : 'yellow');

// 그 줄에서 돌이 멈출 칸 (가장 아래 빈칸). 미리 보기 표시에만 쓴다.
// 둘 수 있는 줄인지는 서버가 준 legalCols 로만 판단한다.
const landingRow = (board: SamokStone[][], col: number) => {
  for (let row = SAMOK_ROWS - 1; row >= 0; row -= 1) {
    if ((board[row]?.[col] ?? 0) === 0) return row;
  }
  return -1;
};

// ==================== 세워 놓은 판 (플레이 화면·종료 화면 공용) ====================
// 줄 하나가 버튼 하나다. 줄 어디를 눌러도 그 줄에 돌이 떨어진다.

interface SamokGridProps {
  board: SamokStone[][];
  lastMove: SamokCell | null;
  // 이어진 돌 좌표 (게임 종료 화면에서만 전달)
  winLine?: SamokCell[];
  // 지금 내가 둘 수 있는 줄. 내 차례가 아니면 넘기지 않는다.
  legalCols?: number[];
  myColor?: SamokColor;
  onDrop?: (col: number) => void;
  // 직전 돌이 위에서 떨어지는 움직임 (플레이 화면만)
  animateLast?: boolean;
}

export function SamokGrid({
  board,
  lastMove,
  winLine,
  legalCols,
  myColor,
  onDrop,
  animateLast = false,
}: SamokGridProps) {
  const winSet = new Set((winLine ?? []).map((c) => cellKey(c.row, c.col)));
  const legalSet = new Set(myColor ? (legalCols ?? []) : []);

  const gridClasses = [
    'sm-grid',
    legalSet.size > 0 ? 'sm-playable' : '',
    winSet.size > 0 ? 'sm-has-win' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={gridClasses}>
      {COLS.map((col) => {
        const playable = legalSet.has(col);
        const landing = playable ? landingRow(board, col) : -1;

        return (
          <button
            key={col}
            type="button"
            className="sm-col"
            disabled={!playable}
            aria-label={`${col + 1}번 줄`}
            onClick={() => {
              if (playable) onDrop?.(col);
            }}
          >
            {ROWS.map((row) => {
              const stone = board[row]?.[col] ?? 0;
              const isLast = lastMove !== null && lastMove.row === row && lastMove.col === col;

              const stoneClasses =
                stone !== 0
                  ? [
                      'sm-stone',
                      `sm-${stoneColor(stone)}`,
                      isLast ? 'sm-last' : '',
                      winSet.has(cellKey(row, col)) ? 'sm-win' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')
                  : '';

              return (
                <span key={row} className="sm-cell">
                  <span className="sm-hole" />
                  {stone !== 0 && (
                    <span
                      className={`sm-drop${isLast && animateLast ? ' sm-falling' : ''}`}
                      // 맨 위 칸 바로 위에서 제자리까지 떨어진다
                      style={{ '--sm-fall-rows': row + 1 } as CSSProperties}
                    >
                      <span className={stoneClasses} />
                    </span>
                  )}
                  {stone === 0 && row === landing && myColor && (
                    <span className={`sm-landing sm-${myColor}`} />
                  )}
                </span>
              );
            })}
          </button>
        );
      })}
    </div>
  );
}

// ==================== 플레이 화면 ====================

interface SamokBoardProps {
  game: SamokGameState;
  lastEvent: SamokEvent | null;
  onDrop: (col: number) => void;
}

export function SamokBoard({ game, lastEvent, onDrop }: SamokBoardProps) {
  const myTurn = game.currentColor === game.yourColor;
  const opponentName = game.yourColor === 'red' ? game.yellowName : game.redName;

  const statusText = myTurn ? '내 차례입니다' : `${opponentName}님 차례입니다`;

  const seat = (color: SamokColor, name: string) => (
    <div className={`sm-seat${game.currentColor === color ? ' sm-active' : ''}`}>
      <span className={`sm-seat-stone sm-${color}`} />
      <span className="sm-seat-name">
        {name}
        {game.yourColor === color ? ' (나)' : ''}
      </span>
    </div>
  );

  return (
    <div className="sm-board-page">
      <div className={`sm-status${myTurn ? ' sm-my-turn' : ''}`}>
        {lastEvent ? lastEvent.message : statusText}
      </div>

      <div className="sm-seats">
        {seat('red', game.redName)}
        <span className="sm-move-count">{game.moveCount}수</span>
        {seat('yellow', game.yellowName)}
      </div>

      <SamokGrid
        board={game.board}
        lastMove={game.lastMove}
        legalCols={myTurn ? game.legalCols : undefined}
        myColor={game.yourColor}
        onDrop={onDrop}
        animateLast
      />
    </div>
  );
}
