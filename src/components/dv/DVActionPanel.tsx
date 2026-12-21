import { DV_JOKER_VALUE } from '../../types/davinci';
import type { DVGameState } from '../../types/davinci';
import './DVActionPanel.css';

interface DVActionPanelProps {
  game: DVGameState;
  myTurn: boolean;
  selectedTarget: { seat: number; tileIndex: number } | null;
  guessValue: number | null;
  onPickValue: (value: number) => void;
  onConfirmGuess: () => void;
  onContinue: (cont: boolean) => void;
}

function currentName(game: DVGameState): string {
  return game.players.find((p) => p.seat === game.currentSeat)?.name ?? '상대';
}

export function DVActionPanel({
  game,
  myTurn,
  selectedTarget,
  guessValue,
  onPickValue,
  onConfirmGuess,
  onContinue,
}: DVActionPanelProps) {
  // 시작 타일 가져오기 단계 (전원 동시)
  if (game.phase === 'initial_draw') {
    const myRemaining =
      game.players.find((p) => p.seat === game.yourSeat)?.initialRemaining ?? 0;
    return (
      <div className="dv-action-panel">
        <p className="dv-action-hint">
          {myRemaining > 0
            ? `시작 타일 ${myRemaining}장을 고르세요`
            : '다른 플레이어를 기다리고 있습니다'}
        </p>
      </div>
    );
  }

  // 초기 조커 배치 단계
  if (game.phase === 'joker_setup') {
    const myPending = (game.yourPendingJokers?.length ?? 0) > 0;
    return (
      <div className="dv-action-panel">
        <p className="dv-action-hint">
          {myPending
            ? '조커를 놓을 자리를 고르세요'
            : '다른 플레이어를 기다리고 있습니다'}
        </p>
      </div>
    );
  }

  if (!myTurn) {
    return (
      <div className="dv-action-panel">
        <p className="dv-action-hint">{currentName(game)}님 차례</p>
      </div>
    );
  }

  switch (game.phase) {
    case 'draw':
      return (
        <div className="dv-action-panel">
          <p className="dv-action-hint">뽑을 타일의 색을 고르세요</p>
        </div>
      );

    case 'guess':
      if (!selectedTarget) {
        return (
          <div className="dv-action-panel">
            <p className="dv-action-hint">추리할 상대 타일을 고르세요</p>
          </div>
        );
      }
      return (
        <div className="dv-action-panel">
          <p className="dv-action-hint">타일의 값을 고르세요</p>
          <div className="dv-number-pad">
            {Array.from({ length: 12 }).map((_, v) => (
              <button
                key={v}
                type="button"
                className={`dv-pad-button ${guessValue === v ? 'picked' : ''}`}
                onClick={() => onPickValue(v)}
              >
                {v}
              </button>
            ))}
            <button
              type="button"
              className={`dv-pad-button joker ${guessValue === DV_JOKER_VALUE ? 'picked' : ''}`}
              onClick={() => onPickValue(DV_JOKER_VALUE)}
            >
              ★
            </button>
          </div>
          <button
            type="button"
            className="dv-primary-button"
            disabled={guessValue === null}
            onClick={onConfirmGuess}
          >
            추리
          </button>
        </div>
      );

    case 'continue_choice':
      return (
        <div className="dv-action-panel">
          <p className="dv-action-hint">맞았습니다. 계속하거나 멈추세요</p>
          <div className="dv-choice-buttons">
            <button type="button" className="dv-primary-button" onClick={() => onContinue(true)}>
              계속 추리
            </button>
            <button type="button" className="dv-ghost-button" onClick={() => onContinue(false)}>
              멈추기
            </button>
          </div>
        </div>
      );

    case 'place_drawn_joker':
      return (
        <div className="dv-action-panel">
          <p className="dv-action-hint">조커를 놓을 자리를 고르세요</p>
        </div>
      );

    case 'reveal_own':
      return (
        <div className="dv-action-panel">
          <p className="dv-action-hint">틀렸습니다. 공개할 내 타일을 고르세요</p>
        </div>
      );

    default:
      return null;
  }
}
