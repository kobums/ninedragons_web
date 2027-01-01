import { useReconnectingWebSocket } from '../../hooks/useReconnectingWebSocket';
import { useRematch } from '../../hooks/useRematch';
import { buildWsUrl } from '../../utils/ws';
import { useReversiGameState } from '../../hooks/useReversiGameState';
import { ReversiWaitingRoom } from './ReversiWaitingRoom';
import { ReversiBoard } from './ReversiBoard';
import { ReversiGameOver } from './ReversiGameOver';
import { ConnectionBanner } from '../ConnectionBanner';
import { ConnectingScreen } from '../ConnectingScreen';
import { GameInfoButton } from '../GameInfoButton';
import { ErrorToast } from '../ErrorToast';
import { GAMES } from '../../config/games';
import type { ReversiMessage } from '../../types/reversi';
import { getSessionId } from '../../utils/session';
import { reloadForNewGame } from '../../utils/roomSeat';

interface ReversiAppProps {
  onBack: () => void;
}

export function ReversiApp({ onBack }: ReversiAppProps) {
  const { isConnected, lastMessage, sendMessage } = useReconnectingWebSocket<ReversiMessage>(
    buildWsUrl(GAMES.reversi.wsPath),
    {
      logPrefix: GAMES.reversi.logPrefix,
      onOpen: () => {
        // 진행 중이던 게임이 있으면 세션 ID로 복귀를 시도한다
        const sessionId = getSessionId(GAMES.reversi.sessionKey);
        if (sessionId) {
          sendMessage({ type: 'rv_rejoin_game', payload: { sessionId } });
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
  } = useReversiGameState(lastMessage);

  const rematch = useRematch({
    prefix: 'rv_',
    sessionKey: GAMES.reversi.sessionKey,
    isConnected,
    lastMessage,
    onRequest: () => sendMessage({ type: 'rv_rematch' }),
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
      <GameInfoButton game="reversi" />

      {gameOver ? (
        <ReversiGameOver
          result={gameOver}
          game={game}
          onPlayAgain={handlePlayAgain}
          rematch={rematch}
        />
      ) : game ? (
        <ReversiBoard
          game={game}
          lastEvent={lastEvent}
          onPlace={(row: number, col: number) =>
            sendMessage({ type: 'rv_move', payload: { row, col } })
          }
        />
      ) : (
        <ReversiWaitingRoom
          hasJoined={hasJoined}
          roomCode={roomCode}
          onJoinGame={(playerName: string, room: string, vsBot?: boolean) =>
            sendMessage({ type: 'rv_join_game', payload: { name: playerName, room, vsBot } })
          }
          onBack={onBack}
        />
      )}
    </div>
  );
}
