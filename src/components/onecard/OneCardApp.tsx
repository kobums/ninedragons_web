import { useReconnectingWebSocket } from '../../hooks/useReconnectingWebSocket';
import { buildWsUrl } from '../../utils/ws';
import { useOneCardGameState } from '../../hooks/useOneCardGameState';
import type { OCMessage, OCPlayPayload } from '../../types/onecard';
import { OC_SESSION_KEY } from '../../types/onecard';
import { getSessionId } from '../../utils/session';
import { reloadForNewGame } from '../../utils/roomSeat';
import { OneCardWaitingRoom } from './OneCardWaitingRoom';
import { OneCardBoard } from './OneCardBoard';
import { OneCardGameOver } from './OneCardGameOver';
import { ConnectionBanner } from '../ConnectionBanner';
import { ConnectingScreen } from '../ConnectingScreen';
import { ErrorToast } from '../ErrorToast';
import { GameInfoButton } from '../GameInfoButton';
import { ReactionBar } from '../ReactionBar';
import { ReactionOverlay } from '../ReactionOverlay';
import { SpectatorBadge, SpectatorCount } from '../SpectatorBadge';
import { useReactions } from '../../hooks/useReactions';
import { useSpectate } from '../../hooks/useSpectate';
import './OneCardApp.css';

interface OneCardAppProps {
  onBack: () => void;
}

export function OneCardApp({ onBack }: OneCardAppProps) {
  const { isConnected, lastMessage, sendMessage } =
    useReconnectingWebSocket<OCMessage>(buildWsUrl('/ws/onecard'), {
      logPrefix: '[원카드] WebSocket',
      onOpen: () => {
        // 진행 중이던 게임이 있으면 세션 ID로 복귀를 시도한다
        const sessionId = getSessionId(OC_SESSION_KEY);
        if (sessionId) {
          sendMessage({ type: 'oc_rejoin', payload: { sessionId } });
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
  } = useOneCardGameState(lastMessage);

  // 관전 모드 (oc_spectate_joined → 이후 스냅샷은 yourSeat -1)
  const { spectate } = useSpectate(lastMessage, 'oc_spectate_joined');
  const isSpectating = spectate !== null;
  // 리액션 팝 — 훅 토스트 경로와 별개로 oc_event 의 kind 'react' 만 감시
  const reactions = useReactions(lastMessage, 'oc_event');

  const handleFindNewGame = () => {
    reset();
    reloadForNewGame();
  };

  const inGame = game !== null && game.phase !== 'waiting';
  // 종료 판정: oc_game_over 신호 또는 마지막 스냅샷의 phase.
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
    <div className="app mood-cream oc-scope">
      <ConnectionBanner
        isConnected={isConnected}
        opponentDisconnected={someoneDisconnected}
        isGameActive={inGame && !isOver}
        disconnectText={`${
          (game?.players ?? [])
            .filter((p) => !p.connected && !p.bot)
            .map((p) => p.name)
            .join(', ') || '참가자'
        }님의 연결이 끊겼습니다. 90초 안에 돌아오지 않으면 봇이 이어받습니다.`}
      />
      <ErrorToast error={error} onClear={clearError} />
      <GameInfoButton game="onecard" />
      {isSpectating && <SpectatorBadge roomCode={spectate.roomCode} />}
      {!isSpectating && <SpectatorCount count={game?.spectators ?? 0} />}
      <ReactionOverlay pops={reactions} />
      {canReact && (
        <ReactionBar
          onReact={(emoji) =>
            sendMessage({ type: 'oc_react', payload: { emoji } })
          }
        />
      )}

      {isOver && game ? (
        <OneCardGameOver
          game={game}
          gameOver={gameOver}
          roomCode={game.roomCode}
          onFindNewGame={handleFindNewGame}
        />
      ) : inGame && game ? (
        <OneCardBoard
          game={game}
          toasts={toasts}
          onPlay={(card, suit) => {
            // suit 는 7 을 낼 때만 싣는다
            const payload: OCPlayPayload = suit ? { card, suit } : { card };
            sendMessage({ type: 'oc_play', payload });
          }}
          onDraw={() => sendMessage({ type: 'oc_draw', payload: {} })}
        />
      ) : (
        <OneCardWaitingRoom
          game={game}
          hasJoined={hasJoined}
          toasts={toasts}
          onJoin={(name, room) =>
            sendMessage({
              type: 'oc_join_game',
              // room 생략 = 공용 로비 (다인 게임 공통 와이어)
              payload: room ? { name, room } : { name },
            })
          }
          onStart={() => sendMessage({ type: 'oc_start', payload: {} })}
          onFillBots={() => sendMessage({ type: 'oc_fill_bots', payload: {} })}
          onBack={onBack}
        />
      )}
    </div>
  );
}
