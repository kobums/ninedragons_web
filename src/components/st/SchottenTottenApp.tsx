import { useReconnectingWebSocket } from '../../hooks/useReconnectingWebSocket';
import { useRematch } from '../../hooks/useRematch';
import { GAMES } from '../../config/games';
import { buildWsUrl } from '../../utils/ws';
import { useSTGameState } from '../../hooks/useSTGameState';
import { STWaitingRoom } from './STWaitingRoom';
import { STGameBoard } from './STGameBoard';
import { STGameOver } from './STGameOver';
import { ConnectionBanner } from '../ConnectionBanner';
import { ErrorToast } from '../ErrorToast';
import { ConnectingScreen } from '../ConnectingScreen';
import { GameInfoButton } from '../GameInfoButton';
import type { STMessage } from '../../types/schottentotten';
import { ST_SESSION_KEY, getSessionId } from '../../utils/session';
import { reloadForNewGame } from '../../utils/roomSeat';


interface SchottenTottenAppProps {
  onBack: () => void;
}

export function SchottenTottenApp({ onBack }: SchottenTottenAppProps) {
  const { isConnected, lastMessage, sendMessage } = useReconnectingWebSocket<STMessage>(buildWsUrl(GAMES.schottentotten.wsPath), {
    logPrefix: GAMES.schottentotten.logPrefix,
    onOpen: () => {
      // 진행 중이던 게임이 있으면 세션 ID로 복귀를 시도한다
      const sessionId = getSessionId(ST_SESSION_KEY);
      if (sessionId) {
        sendMessage({ type: 'st_rejoin_game', payload: { sessionId } });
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
  } = useSTGameState(lastMessage);


  const rematch = useRematch({
    prefix: 'st_',
    sessionKey: ST_SESSION_KEY,
    isConnected,
    lastMessage,
    onRequest: () => sendMessage({ type: 'st_rematch' }),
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
      <GameInfoButton game="schottentotten" />

      {gameOver ? (
        <STGameOver
          result={gameOver}
          yourSide={game?.yourSide ?? null}
          onPlayAgain={handlePlayAgain}
          rematch={rematch}
        />
      ) : game ? (
        <STGameBoard
          game={game}
          lastEvent={lastEvent}
          onPlayCard={(handIndex, stoneIndex) =>
            sendMessage({ type: 'st_play_card', payload: { handIndex, stoneIndex } })
          }
          onPlayRuse={(payload) =>
            sendMessage({ type: 'st_play_ruse', payload })
          }
          onClaimStone={(stoneIndex) =>
            sendMessage({ type: 'st_claim_stone', payload: { stoneIndex } })
          }
          onEndTurn={() => sendMessage({ type: 'st_end_turn' })}
          onDraw={(deck) => sendMessage({ type: 'st_draw', payload: { deck } })}
          onPass={() => sendMessage({ type: 'st_pass' })}
          onRecruiterDraw={(deck) =>
            sendMessage({ type: 'st_recruiter_draw', payload: { deck } })
          }
          onRecruiterReturn={(handIndex) =>
            sendMessage({ type: 'st_recruiter_return', payload: { handIndex } })
          }
        />
      ) : (
        <STWaitingRoom
          hasJoined={hasJoined}
          roomCode={roomCode}
          onJoinGame={(playerName, mode, room) =>
            sendMessage({ type: 'st_join_game', payload: { name: playerName, mode, room } })
          }
          onBack={onBack}
        />
      )}
    </div>
  );
}
