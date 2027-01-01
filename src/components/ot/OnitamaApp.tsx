import { useReconnectingWebSocket } from '../../hooks/useReconnectingWebSocket';
import { useRematch } from '../../hooks/useRematch';
import { GAMES } from '../../config/games';
import { buildWsUrl } from '../../utils/ws';
import { useOTGameState } from '../../hooks/useOTGameState';
import { OTWaitingRoom } from './OTWaitingRoom';
import { OTBoard } from './OTBoard';
import { OTGameOver } from './OTGameOver';
import { ConnectionBanner } from '../ConnectionBanner';
import { ConnectingScreen } from '../ConnectingScreen';
import { GameInfoButton } from '../GameInfoButton';
import { ErrorToast } from '../ErrorToast';
import type { OTCell, OTMessage } from '../../types/onitama';
import { getSessionId } from '../../utils/session';
import { reloadForNewGame } from '../../utils/roomSeat';

interface OnitamaAppProps {
  onBack: () => void;
}

export function OnitamaApp({ onBack }: OnitamaAppProps) {
  const { isConnected, lastMessage, sendMessage } = useReconnectingWebSocket<OTMessage>(
    buildWsUrl(GAMES.onitama.wsPath),
    {
      logPrefix: GAMES.onitama.logPrefix,
      onOpen: () => {
        // 진행 중이던 게임이 있으면 세션 ID로 복귀를 시도한다
        const sessionId = getSessionId(GAMES.onitama.sessionKey);
        if (sessionId) {
          sendMessage({ type: 'ot_rejoin_game', payload: { sessionId } });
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
  } = useOTGameState(lastMessage);

  const rematch = useRematch({
    prefix: 'ot_',
    sessionKey: GAMES.onitama.sessionKey,
    isConnected,
    lastMessage,
    onRequest: () => sendMessage({ type: 'ot_rematch' }),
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
      <GameInfoButton game="onitama" />

      {gameOver ? (
        <OTGameOver
          result={gameOver}
          yourSide={game?.yourSide ?? null}
          onPlayAgain={handlePlayAgain}
          rematch={rematch}
        />
      ) : game ? (
        <OTBoard
          game={game}
          lastEvent={lastEvent}
          onMove={(card: string, from: OTCell, to: OTCell) =>
            sendMessage({ type: 'ot_move', payload: { card, from, to } })
          }
          onPass={(card: string) => sendMessage({ type: 'ot_pass', payload: { card } })}
        />
      ) : (
        <OTWaitingRoom
          hasJoined={hasJoined}
          roomCode={roomCode}
          onJoinGame={(playerName: string, room: string, vsBot?: boolean) =>
            sendMessage({ type: 'ot_join_game', payload: { name: playerName, room, vsBot } })
          }
          onBack={onBack}
        />
      )}
    </div>
  );
}
