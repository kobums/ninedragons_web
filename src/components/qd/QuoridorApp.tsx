import { useReconnectingWebSocket } from '../../hooks/useReconnectingWebSocket';
import { useRematch } from '../../hooks/useRematch';
import { GAMES } from '../../config/games';
import { buildWsUrl } from '../../utils/ws';
import { useQDGameState } from '../../hooks/useQDGameState';
import { QDWaitingRoom } from './QDWaitingRoom';
import { QDBoard } from './QDBoard';
import { QDGameOver } from './QDGameOver';
import { ConnectionBanner } from '../ConnectionBanner';
import { ConnectingScreen } from '../ConnectingScreen';
import { GameInfoButton } from '../GameInfoButton';
import { ErrorToast } from '../ErrorToast';
import type { QDCell, QDMessage, QDWall } from '../../types/quoridor';
import { getSessionId } from '../../utils/session';
import { reloadForNewGame } from '../../utils/roomSeat';

interface QuoridorAppProps {
  onBack: () => void;
}

export function QuoridorApp({ onBack }: QuoridorAppProps) {
  const { isConnected, lastMessage, sendMessage } = useReconnectingWebSocket<QDMessage>(
    buildWsUrl(GAMES.quoridor.wsPath),
    {
      logPrefix: GAMES.quoridor.logPrefix,
      onOpen: () => {
        // 진행 중이던 게임이 있으면 세션 ID로 복귀를 시도한다
        const sessionId = getSessionId(GAMES.quoridor.sessionKey);
        if (sessionId) {
          sendMessage({ type: 'qd_rejoin_game', payload: { sessionId } });
        }
      },
    },
  );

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
  } = useQDGameState(lastMessage);

  const rematch = useRematch({
    prefix: 'qd_',
    sessionKey: GAMES.quoridor.sessionKey,
    isConnected,
    lastMessage,
    onRequest: () => sendMessage({ type: 'qd_rematch' }),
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
      <GameInfoButton game="quoridor" />

      {gameOver ? (
        <QDGameOver
          result={gameOver}
          yourSide={game?.yourSide ?? null}
          onPlayAgain={handlePlayAgain}
          rematch={rematch}
        />
      ) : game ? (
        <QDBoard
          game={game}
          lastEvent={lastEvent}
          onMove={(to: QDCell) => sendMessage({ type: 'qd_move', payload: { to } })}
          onPlaceWall={(wall: QDWall) => sendMessage({ type: 'qd_place_wall', payload: wall })}
        />
      ) : (
        <QDWaitingRoom
          hasJoined={hasJoined}
          roomCode={roomCode}
          onJoinGame={(playerName: string, room: string, vsBot?: boolean) =>
            sendMessage({ type: 'qd_join_game', payload: { name: playerName, room, vsBot } })
          }
          onBack={onBack}
        />
      )}
    </div>
  );
}
