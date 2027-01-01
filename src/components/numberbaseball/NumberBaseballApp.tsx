import { useReconnectingWebSocket } from '../../hooks/useReconnectingWebSocket';
import { useRematch } from '../../hooks/useRematch';
import { buildWsUrl } from '../../utils/ws';
import { useNumberBaseballGameState } from '../../hooks/useNumberBaseballGameState';
import { NumberBaseballWaitingRoom } from './NumberBaseballWaitingRoom';
import { NumberBaseballBoard } from './NumberBaseballBoard';
import { NumberBaseballGameOver } from './NumberBaseballGameOver';
import { ConnectionBanner } from '../ConnectionBanner';
import { ConnectingScreen } from '../ConnectingScreen';
import { GameInfoButton } from '../GameInfoButton';
import { ErrorToast } from '../ErrorToast';
import type { NumberBaseballMessage } from '../../types/numberbaseball';
import { NB_LOG_PREFIX, NB_SESSION_KEY, NB_WS_PATH } from '../../types/numberbaseball';
import { getSessionId } from '../../utils/session';
import { reloadForNewGame } from '../../utils/roomSeat';

interface NumberBaseballAppProps {
  onBack: () => void;
}

export function NumberBaseballApp({ onBack }: NumberBaseballAppProps) {
  const { isConnected, lastMessage, sendMessage } =
    useReconnectingWebSocket<NumberBaseballMessage>(buildWsUrl(NB_WS_PATH), {
      logPrefix: NB_LOG_PREFIX,
      onOpen: () => {
        // 진행 중이던 게임이 있으면 세션 ID로 복귀를 시도한다
        const sessionId = getSessionId(NB_SESSION_KEY);
        if (sessionId) {
          sendMessage({ type: 'nb_rejoin_game', payload: { sessionId } });
        }
      },
    });

  const {
    hasJoined,
    roomCode,
    game,
    gameOver,
    error,
    opponentDisconnected,
    lastEvent,
    clearError,
    reset,
  } = useNumberBaseballGameState(lastMessage);

  const rematch = useRematch({
    prefix: 'nb_',
    sessionKey: NB_SESSION_KEY,
    isConnected,
    lastMessage,
    onRequest: () => sendMessage({ type: 'nb_rematch' }),
  });

  const handlePlayAgain = () => {
    reset();
    reloadForNewGame();
  };

  // 게임 시작 전에만 전체 화면 연결 대기 표시
  if (!isConnected && !game) {
    return <ConnectingScreen />;
  }

  return (
    <div className="app mood-cream">
      <ConnectionBanner
        isConnected={isConnected}
        opponentDisconnected={opponentDisconnected}
        isGameActive={Boolean(game) && !gameOver}
      />
      <ErrorToast error={error} onClear={clearError} />
      <GameInfoButton game="numberbaseball" />

      {gameOver ? (
        <NumberBaseballGameOver
          result={gameOver}
          game={game}
          onPlayAgain={handlePlayAgain}
          rematch={rematch}
        />
      ) : game ? (
        <NumberBaseballBoard
          game={game}
          lastEvent={lastEvent}
          onSetSecret={(secret: string) =>
            sendMessage({ type: 'nb_set_secret', payload: { secret } })
          }
          onGuess={(guess: string) => sendMessage({ type: 'nb_guess', payload: { guess } })}
        />
      ) : (
        <NumberBaseballWaitingRoom
          hasJoined={hasJoined}
          roomCode={roomCode}
          onJoinGame={(playerName: string, room: string, vsBot?: boolean) =>
            sendMessage({ type: 'nb_join_game', payload: { name: playerName, room, vsBot } })
          }
          onBack={onBack}
        />
      )}
    </div>
  );
}
