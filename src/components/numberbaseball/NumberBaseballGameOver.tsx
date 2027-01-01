import type { Rematch } from '../../hooks/useRematch';
import { RematchControls } from '../RematchControls';
import type {
  NumberBaseballGameOver as NumberBaseballGameOverPayload,
  NumberBaseballGameState,
} from '../../types/numberbaseball';
import { NumberBaseballDigits } from './NumberBaseballBoard';
import './NumberBaseballGameOver.css';

// 마지막 스냅샷이 없을 때만 쓰는 자릿수
const DEFAULT_DIGITS = 3;

const reasonText = (result: NumberBaseballGameOverPayload) => {
  switch (result.reason) {
    case 'solved':
      return '비밀 숫자를 맞혔습니다';
    case 'both_solved':
      return '같은 라운드에 둘 다 맞혔습니다';
    case 'max_rounds':
      return `${result.rounds}라운드까지 아무도 맞히지 못했습니다`;
    case 'forfeit':
      return '상대 이탈';
  }
};

interface NumberBaseballGameOverProps {
  result: NumberBaseballGameOverPayload;
  // 마지막 국면. 이름과 내 자리를 여기서 읽는다
  game: NumberBaseballGameState | null;
  onPlayAgain: () => void;
  rematch: Rematch;
}

export function NumberBaseballGameOver({
  result,
  game,
  onPlayAgain,
  rematch,
}: NumberBaseballGameOverProps) {
  const isDraw = result.winner === '';
  const youWon = !isDraw && game !== null && result.winner === game.yourSide;
  const digits = game?.digits ?? DEFAULT_DIGITS;

  // 공개된 두 비밀 숫자. 내 것을 먼저 보여 준다
  const first = {
    label: game ? (game.yourSide === 'first' ? '내 숫자' : `${game.firstName}님의 숫자`) : '선공의 숫자',
    secret: result.firstSecret,
  };
  const second = {
    label: game ? (game.yourSide === 'second' ? '내 숫자' : `${game.secondName}님의 숫자`) : '후공의 숫자',
    secret: result.secondSecret,
  };
  const secrets = game?.yourSide === 'second' ? [second, first] : [first, second];

  return (
    <div className="nb-game-over">
      <div className="nb-over-container">
        <h1 className="nb-over-title">{isDraw ? '무승부' : `${result.winnerName}님 승리`}</h1>
        {!isDraw && game !== null && (
          <p className="nb-over-result">{youWon ? '승리했습니다' : '패배했습니다'}</p>
        )}
        <p className="nb-over-reason">{reasonText(result)}</p>

        <dl className="nb-over-facts">
          {secrets.map((item) => (
            <div key={item.label} className="nb-over-fact">
              <dt>{item.label}</dt>
              <dd>
                {item.secret ? (
                  <NumberBaseballDigits value={item.secret} length={digits} small />
                ) : (
                  <span className="nb-over-none">정하지 않음</span>
                )}
              </dd>
            </div>
          ))}
          <div className="nb-over-fact">
            <dt>진행</dt>
            <dd>{result.rounds}라운드</dd>
          </div>
        </dl>

        <div className="nb-over-actions">
          <RematchControls
            rematch={rematch}
            offerClass="nb-rematch-offer"
            buttonClass="nb-action-button"
            countdownClass="nb-rematch-countdown"
          />
          <button type="button" className="nb-secondary-button" onClick={onPlayAgain}>
            새 게임 찾기
          </button>
        </div>
      </div>
    </div>
  );
}
