import { useReconnectingWebSocket } from '../../hooks/useReconnectingWebSocket';
import { buildWsUrl } from '../../utils/ws';
import { useCrewGameState } from '../../hooks/useCrewGameState';
import type { CWHint, CWMessage } from '../../types/crew';
import { CW_SESSION_KEY } from '../../types/crew';
import { getSessionId } from '../../utils/session';
import { reloadForNewGame } from '../../utils/roomSeat';
import { CrewWaitingRoom } from './CrewWaitingRoom';
import { CrewBoard } from './CrewBoard';
import { CrewGameOver } from './CrewGameOver';
import { ConnectionBanner } from '../ConnectionBanner';
import { ConnectingScreen } from '../ConnectingScreen';
import { ErrorToast } from '../ErrorToast';
import { GameInfoButton } from '../GameInfoButton';
import { ReactionBar } from '../ReactionBar';
import { ReactionOverlay } from '../ReactionOverlay';
import { SpectatorBadge, SpectatorCount } from '../SpectatorBadge';
import { useReactions } from '../../hooks/useReactions';
import { useSpectate } from '../../hooks/useSpectate';

interface CrewAppProps {
  onBack: () => void;
}

export function CrewApp({ onBack }: CrewAppProps) {
  const { isConnected, lastMessage, sendMessage } =
    useReconnectingWebSocket<CWMessage>(buildWsUrl('/ws/crew'), {
      logPrefix: '[더 크루] WebSocket',
      onOpen: () => {
        // 진행 중이던 게임이 있으면 세션 ID로 복귀를 시도한다
        const sessionId = getSessionId(CW_SESSION_KEY);
        if (sessionId) {
          sendMessage({ type: 'cw_rejoin', payload: { sessionId } });
        }
      },
    });

  const {
    hasJoined,
    game,
    gameOver,
    error,
    someoneDisconnected,
    toasts,
    clearError,
    reset,
  } = useCrewGameState(lastMessage);

  // 관전 모드 (cw_spectate_joined → 이후 스냅샷은 yourSeat -1)
  const { spectate } = useSpectate(lastMessage, 'cw_spectate_joined');
  const isSpectating = spectate !== null;
  // 리액션 팝 — 훅 토스트 경로와 별개로 cw_event 의 kind 'react' 만 감시
  const reactions = useReactions(lastMessage, 'cw_event');

  const handleFindNewGame = () => {
    reset();
    reloadForNewGame();
  };

  const inGame = game !== null && game.phase !== 'waiting';
  // 종료 판정: cw_game_over 신호 또는 마지막 스냅샷의 phase.
  const isOver =
    game !== null && (gameOver !== null || game.phase === 'game_over');
  // 리액션은 좌석 보유자만 (관전자는 서버가 에러 처리) — 대기실에서도 허용
  const canReact =
    !isSpectating && !isOver && (game ? game.yourSeat >= 0 : hasJoined);

  // 게임 시작 전에만 전체 화면 연결 대기 표시
  if (!isConnected && !inGame) {
    return <ConnectingScreen mood="cream" />;
  }

  return (
    <div className="app mood-cream">
      <ConnectionBanner
        isConnected={isConnected}
        opponentDisconnected={someoneDisconnected}
        isGameActive={inGame && !isOver}
        disconnectText={`${
          (game?.players ?? [])
            .filter((p) => !p.connected && !p.bot)
            .map((p) => p.name)
            .join(', ') || '플레이어'
        }님의 연결이 끊겼습니다. 90초 안에 돌아오지 않으면 봇이 이어받습니다.`}
      />
      <ErrorToast error={error} onClear={clearError} />
      <GameInfoButton game="crew" />
      {isSpectating && <SpectatorBadge roomCode={spectate.roomCode} />}
      {!isSpectating && <SpectatorCount count={game?.spectators ?? 0} />}
      <ReactionOverlay pops={reactions} />
      {canReact && (
        <ReactionBar
          onReact={(emoji) =>
            sendMessage({ type: 'cw_react', payload: { emoji } })
          }
        />
      )}

      {isOver && game ? (
        <CrewGameOver
          game={game}
          result={gameOver}
          roomCode={game.roomCode}
          onFindNewGame={handleFindNewGame}
        />
      ) : inGame && game ? (
        <CrewBoard
          game={game}
          toasts={toasts}
          onPlay={(index) => sendMessage({ type: 'cw_play', payload: { index } })}
          onCommunicate={(index: number, hint: CWHint) =>
            sendMessage({ type: 'cw_communicate', payload: { index, hint } })
          }
        />
      ) : (
        <CrewWaitingRoom
          game={game}
          hasJoined={hasJoined}
          toasts={toasts}
          onJoin={(name, room) =>
            sendMessage({
              type: 'cw_join_game',
              // room 생략 = 공용 로비 (기존 와이어 그대로 — 하위 호환)
              payload: room ? { name, room } : { name },
            })
          }
          onStart={() => sendMessage({ type: 'cw_start', payload: {} })}
          onFillBots={() => sendMessage({ type: 'cw_fill_bots', payload: {} })}
          onBack={onBack}
        />
      )}
    </div>
  );
}
