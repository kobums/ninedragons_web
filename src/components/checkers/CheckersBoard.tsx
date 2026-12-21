import { useEffect, useRef, useState } from 'react';
import type {
  CheckersCell,
  CheckersColor,
  CheckersEvent,
  CheckersGameState,
  CheckersMove,
  CheckersMovePayload,
  CheckersPiece,
} from '../../types/checkers';
import { CHECKERS_BOARD_SIZE } from '../../types/checkers';
import './CheckersBoard.css';

const SIZE = CHECKERS_BOARD_SIZE;

// 내 색이 항상 아래로 오도록 백의 시점은 180도 돌려 그린다 (row·col 양쪽에 같은 함수).
// 화면 칸 번호를 절대 좌표로, 절대 좌표를 화면 칸 번호로 바꾸는 데 똑같이 쓴다 (자기역원).
const flip = (view: CheckersColor, n: number) => (view === 'white' ? SIZE - 1 - n : n);

const cellKey = (c: CheckersCell) => `${c.row},${c.col}`;
const sameCell = (a: CheckersCell, b: CheckersCell) => a.row === b.row && a.col === b.col;

// path 가 prefix 로 시작하는지
const startsWith = (path: CheckersCell[], prefix: CheckersCell[]) =>
  prefix.length <= path.length && prefix.every((c, i) => sameCell(c, path[i]));

const pieceColor = (piece: CheckersPiece): CheckersColor | null =>
  piece === 0 ? null : piece === 1 || piece === 3 ? 'black' : 'white';
const isKing = (piece: CheckersPiece) => piece === 3 || piece === 4;

const COLOR_LABEL: Record<CheckersColor, string> = { black: '흑', white: '백' };

const NONE: ReadonlySet<string> = new Set();

// ==================== 순수 판 (플레이 화면·종료 화면 공용) ====================
// 좌표와 칸 집합의 키는 전부 절대 좌표다. 시점 회전은 여기서 그릴 때만 한다.

interface CheckersGridProps {
  board: CheckersPiece[][];
  // 아래에 놓일 색
  view: CheckersColor;
  lastMove: CheckersMove | null;
  // 누를 수 있는 칸 (내 말, 착지 칸)
  pressable?: ReadonlySet<string>;
  // 잡기가 강제일 때 잡을 수 있는 말
  hinted?: ReadonlySet<string>;
  // 고른 말이 지금 서 있는 칸
  selected?: CheckersCell | null;
  // 다음에 착지할 수 있는 칸
  targets?: ReadonlySet<string>;
  // 이번 수에서 지나온 칸
  trail?: ReadonlySet<string>;
  // 이번 수에서 잡힐 말
  doomed?: ReadonlySet<string>;
  onPress?: (cell: CheckersCell) => void;
}

export function CheckersGrid({
  board,
  view,
  lastMove,
  pressable = NONE,
  hinted = NONE,
  selected = null,
  targets = NONE,
  trail = NONE,
  doomed = NONE,
  onPress,
}: CheckersGridProps) {
  const lastKeys = new Set<string>();
  if (lastMove) {
    lastKeys.add(cellKey(lastMove.from));
    const end = lastMove.path[lastMove.path.length - 1];
    if (end) lastKeys.add(cellKey(end));
  }

  return (
    <div className="ck-grid">
      {Array.from({ length: SIZE }).map((_, dr) =>
        Array.from({ length: SIZE }).map((_, dc) => {
          const cell: CheckersCell = { row: flip(view, dr), col: flip(view, dc) };
          const key = cellKey(cell);

          // 밝은 칸에는 말이 놓이지 않는다
          if ((cell.row + cell.col) % 2 === 0) {
            return <div key={key} className="ck-cell light" />;
          }

          const piece = board[cell.row]?.[cell.col] ?? 0;
          const color = pieceColor(piece);
          const king = isKing(piece);
          const isTarget = targets.has(key);
          const isDoomed = doomed.has(key);

          const classes = [
            'ck-cell dark',
            lastKeys.has(key) ? 'last' : '',
            selected && sameCell(selected, cell) ? 'selected' : '',
            hinted.has(key) ? 'hinted' : '',
            isTarget ? 'target' : '',
            !isTarget && trail.has(key) ? 'trail' : '',
          ]
            .filter(Boolean)
            .join(' ');

          const label = [
            `${dr + 1}행 ${dc + 1}열`,
            color ? `${COLOR_LABEL[color]} ${king ? '킹' : '말'}` : '',
            isDoomed ? '잡힐 말' : '',
            isTarget ? '갈 수 있는 칸' : '',
          ]
            .filter(Boolean)
            .join(', ');

          return (
            <button
              key={key}
              type="button"
              className={classes}
              disabled={!pressable.has(key)}
              aria-label={label}
              aria-pressed={selected && sameCell(selected, cell) ? true : undefined}
              onClick={() => onPress?.(cell)}
            >
              {color && (
                <span
                  className={['ck-piece', color, king ? 'king' : '', isDoomed ? 'doomed' : '']
                    .filter(Boolean)
                    .join(' ')}
                >
                  {isDoomed ? '✕' : king ? '★' : ''}
                </span>
              )}
            </button>
          );
        }),
      )}
    </div>
  );
}

// ==================== 플레이 화면 ====================

// 고르는 중인 수. 어느 스냅샷에서 골랐는지 함께 적어 두어,
// 새 스냅샷이 오면(상대가 둠, 재접속) 저절로 버려지게 한다.
interface Selection {
  game: CheckersGameState;
  from: CheckersCell;
  // 지금까지 누른 착지 칸
  path: CheckersCell[];
  // 서버로 보냈고 새 스냅샷을 기다리는 중
  sent: boolean;
}

// 보낸 수의 스냅샷이 이 시간 안에 오지 않으면 다시 고를 수 있게 푼다
const SENT_RELEASE_MS = 1500;

interface CheckersBoardProps {
  game: CheckersGameState;
  lastEvent: CheckersEvent | null;
  onMove: (move: CheckersMovePayload) => void;
}

export function CheckersBoard({ game, lastEvent, onMove }: CheckersBoardProps) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const releaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (releaseTimer.current) clearTimeout(releaseTimer.current);
    },
    [],
  );

  const me = game.yourColor;
  const opp: CheckersColor = me === 'black' ? 'white' : 'black';
  const myTurn = game.currentColor === me;

  // 다른 스냅샷에서 고른 것은 없는 것으로 본다
  const sel = selection && selection.game === game ? selection : null;
  const busy = sel?.sent ?? false;
  const step = sel ? sel.path.length : 0;

  // 규칙은 서버가 준 완전한 수 목록(legalMoves)만 따른다
  const moves = myTurn ? game.legalMoves : [];

  // 고른 말에서 시작하고, 지금까지 누른 path 가 앞부분과 일치하는 수
  const candidates = sel
    ? moves.filter((m) => sameCell(m.from, sel.from) && startsWith(m.path, sel.path))
    : [];

  // 고른 말이 지금 서 있는 칸
  const current = sel ? (step > 0 ? sel.path[step - 1] : sel.from) : null;

  const targets = new Set<string>();
  if (!busy) {
    for (const m of candidates) {
      if (m.path.length > step) targets.add(cellKey(m.path[step]));
    }
  }

  // 누를 수 있는 내 말. 옮기는 중인 말은 출발 칸이 아니라 current 에 서 있다
  const pieces = new Set<string>();
  if (!busy) {
    for (const m of moves) pieces.add(cellKey(m.from));
    if (sel && step > 0) pieces.delete(cellKey(sel.from));
  }

  const pressable = new Set<string>([...pieces, ...targets]);
  if (current && !busy) pressable.add(cellKey(current));

  // 연속 잡기 도중: 지나온 칸과 잡힐 말.
  // 같은 path 로 시작하는 수는 거기까지 잡는 말도 같으므로 첫 후보에서 읽는다
  const trail = new Set<string>(
    sel && step > 0 ? [sel.from, ...sel.path.slice(0, step - 1)].map(cellKey) : [],
  );
  const doomed = new Set<string>((candidates[0]?.captures.slice(0, step) ?? []).map(cellKey));

  // 옮기는 중인 말은 마지막으로 누른 칸에 그린다
  let shown = game.board;
  if (sel && current && step > 0) {
    shown = game.board.map((row) => [...row]);
    const piece = shown[sel.from.row]?.[sel.from.col] ?? 0;
    shown[sel.from.row][sel.from.col] = 0;
    shown[current.row][current.col] = piece;
  }

  const handlePress = (cell: CheckersCell) => {
    if (busy) return;
    const key = cellKey(cell);

    if (sel && targets.has(key)) {
      const path = [...sel.path, cell];
      const next = candidates.filter((m) => startsWith(m.path, path));
      const exact = next.find((m) => m.path.length === path.length);
      const hasLonger = next.some((m) => m.path.length > path.length);

      if (exact && !hasLonger) {
        // 서버가 준 수를 그대로 돌려보낸다 (절대 좌표)
        onMove({ from: exact.from, path: exact.path });
        const sent: Selection = { ...sel, path, sent: true };
        setSelection(sent);
        if (releaseTimer.current) clearTimeout(releaseTimer.current);
        releaseTimer.current = setTimeout(
          () => setSelection((prev) => (prev === sent ? null : prev)),
          SENT_RELEASE_MS,
        );
      } else {
        setSelection({ ...sel, path });
      }
      return;
    }

    // 고른 말을 다시 누르면 선택을 푼다
    if (current && sameCell(cell, current)) {
      setSelection(null);
      return;
    }

    if (pieces.has(key)) {
      setSelection({ game, from: cell, path: [], sent: false });
    }
  };

  const names: Record<CheckersColor, string> = { black: game.blackName, white: game.whiteName };
  const counts: Record<CheckersColor, number> = {
    black: game.blackCount,
    white: game.whiteCount,
  };

  const statusText = !myTurn
    ? `${names[opp]}님 차례입니다`
    : busy
      ? '내 차례입니다'
      : step > 0
        ? '이어서 잡을 칸을 고르세요'
        : game.mustCapture
          ? '잡을 수 있는 말이 있습니다'
          : '내 차례입니다';

  const seat = (color: CheckersColor) => (
    <div className="ck-seat">
      <span className={`ck-seat-piece ${color}`} />
      <span className="ck-seat-name">
        {names[color]}
        {color === me ? ' (나)' : ''}
      </span>
      {game.currentColor === color && <span className="ui-tag">차례</span>}
      <span className="ck-seat-count">말 {counts[color]}</span>
    </div>
  );

  // 무승부가 가까워지면 남은 수를 알린다
  const quietLeft = game.drawAt - game.quietMoves;
  const showQuiet = game.drawAt > 0 && quietLeft <= game.drawAt / 2;

  return (
    <div className="ck-board-page">
      <div className={`ck-status${myTurn ? ' my-turn' : ''}`}>
        {lastEvent ? lastEvent.message : statusText}
      </div>

      {seat(opp)}

      <CheckersGrid
        board={shown}
        view={me}
        lastMove={game.lastMove}
        pressable={pressable}
        hinted={game.mustCapture ? pieces : NONE}
        selected={current}
        targets={targets}
        trail={trail}
        doomed={doomed}
        onPress={handlePress}
      />

      {seat(me)}

      <div className="ck-meta">
        <span>{game.moveCount}수</span>
        {showQuiet && <span>무승부까지 {Math.max(quietLeft, 0)}수</span>}
      </div>
    </div>
  );
}
