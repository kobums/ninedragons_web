import { useEffect, useRef, useState } from 'react';
import type {
  NumberBaseballEvent,
  NumberBaseballGameState,
  NumberBaseballGuess,
} from '../../types/numberbaseball';
import './NumberBaseballBoard.css';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

// 결과는 한글로 적는다: "1스트라이크 1볼" / "아웃" / "정답"
const resultText = (guess: NumberBaseballGuess, digits: number) => {
  if (guess.strike >= digits) return '정답';
  if (guess.strike === 0 && guess.ball === 0) return '아웃';
  const parts: string[] = [];
  if (guess.strike > 0) parts.push(`${guess.strike}스트라이크`);
  if (guess.ball > 0) parts.push(`${guess.ball}볼`);
  return parts.join(' ');
};

// ==================== 숫자 칸 (입력 칸·기록·종료 화면 공용) ====================

interface NumberBaseballDigitsProps {
  // 숫자 문자열. 자릿수보다 짧으면 남는 칸은 비워 둔다
  value: string;
  length: number;
  small?: boolean;
  label?: string;
}

export function NumberBaseballDigits({ value, length, small, label }: NumberBaseballDigitsProps) {
  return (
    <span className={`nb-digits${small ? ' nb-small' : ''}`} role="img" aria-label={label ?? value}>
      {Array.from({ length }).map((_, i) => (
        <span key={i} className="nb-digit" aria-hidden="true">
          {value[i] ?? ''}
        </span>
      ))}
    </span>
  );
}

// ==================== 숫자판 (비밀 숫자 입력·추리 공용) ====================
// 서로 다른 숫자만 고를 수 있어, 이미 고른 숫자의 버튼은 비활성이 된다.

interface NumberBaseballKeypadProps {
  length: number;
  submitLabel: string;
  // 지금 보낼 수 있는지 (추리는 내 차례에만). 숫자는 기다리는 동안에도 미리 고를 수 있다
  canSubmit: boolean;
  // 이미 보낸 숫자. 서버가 거부하는 중복 추리를 미리 막는다
  used?: string[];
  onSubmit: (value: string) => void;
}

export function NumberBaseballKeypad({
  length,
  submitLabel,
  canSubmit,
  used,
  onSubmit,
}: NumberBaseballKeypadProps) {
  const [entry, setEntry] = useState('');

  const complete = entry.length === length;
  const duplicate = complete && (used ?? []).includes(entry);
  const ready = complete && canSubmit && !duplicate;

  const pushDigit = (digit: string) =>
    setEntry((prev) => (prev.length >= length || prev.includes(digit) ? prev : prev + digit));

  const popDigit = () => setEntry((prev) => prev.slice(0, -1));

  const submit = () => {
    if (!ready) return;
    onSubmit(entry);
    setEntry('');
  };

  // 키보드로도 고를 수 있다: 숫자, 지우기(Backspace), 보내기(Enter)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target;
      if (target instanceof HTMLElement && target.closest('input, textarea, select')) return;

      if (/^[0-9]$/.test(e.key)) {
        pushDigit(e.key);
      } else if (e.key === 'Backspace') {
        popDigit();
      } else if (e.key === 'Enter' && ready) {
        // 포커스가 남아 있는 숫자 버튼이 대신 눌리지 않게 한다
        e.preventDefault();
        submit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className="nb-keypad">
      <div className="nb-keypad-entry">
        <NumberBaseballDigits
          value={entry}
          length={length}
          label={entry ? `고른 숫자 ${entry}` : '고른 숫자 없음'}
        />
        <button
          type="button"
          className="nb-erase-button"
          disabled={entry.length === 0}
          onClick={popDigit}
        >
          지우기
        </button>
        <button type="button" className="nb-submit-button" disabled={!ready} onClick={submit}>
          {duplicate ? '이미 추리함' : submitLabel}
        </button>
      </div>

      <div className="nb-key-grid">
        {KEYS.map((digit) => (
          <button
            key={digit}
            type="button"
            className="nb-key"
            disabled={complete || entry.includes(digit)}
            onClick={() => pushDigit(digit)}
          >
            {digit}
          </button>
        ))}
      </div>
    </div>
  );
}

// ==================== 기록 표 ====================

interface RecordPanelProps {
  title: string;
  guesses: NumberBaseballGuess[];
  digits: number;
}

function RecordPanel({ title, guesses, digits }: RecordPanelProps) {
  const listRef = useRef<HTMLOListElement>(null);

  // 기록이 늘면 가장 최근 줄이 보이게 내린다
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [guesses.length]);

  return (
    <section className="nb-record-panel">
      <header className="nb-record-header">
        <h2 className="nb-record-title">{title}</h2>
        <span className="nb-record-count">{guesses.length}회</span>
      </header>
      {guesses.length === 0 ? (
        <p className="nb-record-empty">아직 추리가 없습니다</p>
      ) : (
        <ol className="nb-record-list" ref={listRef}>
          {guesses.map((guess, i) => {
            const solved = guess.strike >= digits;
            const out = guess.strike === 0 && guess.ball === 0;
            return (
              <li key={i} className="nb-record-row">
                <span className="nb-record-index">{i + 1}</span>
                <NumberBaseballDigits value={guess.guess} length={digits} small />
                <span
                  className={`nb-record-result${solved ? ' nb-solved' : ''}${out ? ' nb-out' : ''}`}
                >
                  {resultText(guess, digits)}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

// ==================== 플레이 화면 ====================

interface NumberBaseballBoardProps {
  game: NumberBaseballGameState;
  lastEvent: NumberBaseballEvent | null;
  onSetSecret: (secret: string) => void;
  onGuess: (guess: string) => void;
}

export function NumberBaseballBoard({
  game,
  lastEvent,
  onSetSecret,
  onGuess,
}: NumberBaseballBoardProps) {
  const isFirst = game.yourSide === 'first';
  const myName = isFirst ? game.firstName : game.secondName;
  const opponentName = isFirst ? game.secondName : game.firstName;

  // 아직 안 정했으면 yourSecret 키 자체가 없다
  const secret = game.yourSecret;
  const hasSecret = secret !== undefined && secret !== '';

  const isSetup = game.phase === 'setup';
  const myTurn = !isSetup && game.currentSide === game.yourSide;
  // 지금 내가 무언가 해야 하는지 (상태 줄을 굵게)
  const needsAction = isSetup ? !hasSecret : myTurn;

  let statusText: string;
  if (isSetup) {
    statusText = hasSecret ? '상대가 숫자를 정하는 중입니다' : '비밀 숫자를 정해 주세요';
  } else if (myTurn) {
    statusText = game.opponentSolved ? '상대가 맞혔습니다. 마지막 추리입니다' : '내 차례입니다';
  } else {
    statusText = game.youSolved
      ? `정답입니다. ${opponentName}님의 추리를 기다립니다`
      : `${opponentName}님 차례입니다`;
  }

  const secretLine = hasSecret && (
    <div className="nb-secret">
      <span className="nb-secret-label">내 숫자</span>
      <NumberBaseballDigits value={secret} length={game.digits} small />
    </div>
  );

  return (
    <div className={`nb-board-page ${isSetup ? 'nb-phase-setup' : 'nb-phase-play'}`}>
      <div className={`nb-status${needsAction ? ' nb-my-turn' : ''}`}>
        {lastEvent ? lastEvent.message : statusText}
      </div>

      {isSetup ? (
        <>
          <ul className="nb-ready-list">
            <li className="nb-ready-row">
              <span className="nb-ready-name">{myName} (나)</span>
              {hasSecret ? (
                <span className="ui-tag">정함</span>
              ) : (
                <span className="nb-ready-pending">고르는 중</span>
              )}
            </li>
            <li className="nb-ready-row">
              <span className="nb-ready-name">{opponentName}</span>
              {game.opponentReady ? (
                <span className="ui-tag">정함</span>
              ) : (
                <span className="nb-ready-pending">고르는 중</span>
              )}
            </li>
          </ul>

          {hasSecret ? (
            <div className="nb-meta">{secretLine}</div>
          ) : (
            <NumberBaseballKeypad
              key="setup"
              length={game.digits}
              submitLabel="정하기"
              canSubmit
              onSubmit={onSetSecret}
            />
          )}
        </>
      ) : (
        <>
          <div className="nb-meta">
            {secretLine}
            <span className="nb-round">
              {game.maxRounds}라운드 중 {game.round}라운드
            </span>
          </div>

          <div className="nb-records">
            <RecordPanel title="내 추리" guesses={game.yourGuesses} digits={game.digits} />
            <RecordPanel title="상대 추리" guesses={game.opponentGuesses} digits={game.digits} />
          </div>

          <NumberBaseballKeypad
            key="play"
            length={game.digits}
            submitLabel="추리하기"
            canSubmit={myTurn}
            used={game.yourGuesses.map((g) => g.guess)}
            onSubmit={onGuess}
          />
        </>
      )}
    </div>
  );
}
