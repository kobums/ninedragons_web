import { useReconnectingWebSocket } from '../../hooks/useReconnectingWebSocket';
import { useRematch } from '../../hooks/useRematch';
import { GAMES } from '../../config/games';
import { buildWsUrl } from '../../utils/ws';
import { useCheckersGameState } from '../../hooks/useCheckersGameState';
import { CheckersWaitingRoom } from './CheckersWaitingRoom';
import { CheckersBoard } from './CheckersBoard';
import { CheckersGameOver } from './CheckersGameOver';
import { ConnectionBanner } from '../ConnectionBanner';
import { ConnectingScreen } from '../ConnectingScreen';
import { GameInfoButton } from '../GameInfoButton';
import { ErrorToast } from '../ErrorToast';
import type { CheckersMessage, CheckersMovePayload } from '../../types/checkers';
import { getSessionId } from '../../utils/session';
import { reloadForNewGame } from '../../utils/roomSeat';

interface CheckersAppProps {
  onBack: () => void;
}

export function CheckersApp({ onBack }: CheckersAppProps) {
  const { isConnected, lastMessage, sendMessage } = useReconnectingWebSocket<CheckersMessage>(
    buildWsUrl(GAMES.checkers.wsPath),
    {
      logPrefix: GAMES.checkers.logPrefix,
      onOpen: () => {
        // 진행 중이던 게임이 있으면 세션 ID로 복귀를 시도한다
        const sessionId = getSessionId(GAMES.checkers.sessionKey);
        if (sessionId) {
          sendMessage({ type: 'ck_rejoin_game', payload: { sessionId } });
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
  } = useCheckersGameState(lastMessage);

  const rematch = useRematch({
    prefix: 'ck_',
    sessionKey: GAMES.checkers.sessionKey,
    isConnected,
    lastMessage,
    onRequest: () => sendMessage({ type: 'ck_rematch' }),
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
      <GameInfoButton game="checkers" />

      {gameOver ? (
        <CheckersGameOver
          result={gameOver}
          game={game}
          onPlayAgain={handlePlayAgain}
          rematch={rematch}
        />
      ) : game ? (
        <CheckersBoard
          game={game}
          lastEvent={lastEvent}
          onMove={(move: CheckersMovePayload) => sendMessage({ type: 'ck_move', payload: move })}
        />
      ) : (
        <CheckersWaitingRoom
          hasJoined={hasJoined}
          roomCode={roomCode}
          onJoinGame={(playerName: string, room: string, vsBot?: boolean) =>
            sendMessage({ type: 'ck_join_game', payload: { name: playerName, room, vsBot } })
          }
          onBack={onBack}
        />
      )}
    </div>
  );
}
