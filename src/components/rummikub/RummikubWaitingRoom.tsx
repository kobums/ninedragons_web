import { useState } from 'react';
import type { RUGameState } from '../../types/rummikub';
import {
  RU_BOT_FILL_TARGET,
  RU_MAX_PLAYERS,
  RU_MIN_PLAYERS,
} from '../../types/rummikub';
import type { RUToast } from '../../hooks/useRummikubGameState';
import {
  RoomCodeBadge,
  RoomJoinControls,
  useRoomJoin,
} from '../RoomCodeControls';
import { loadNickname, saveNickname } from '../../utils/nickname';
import { GAMES } from '../../config/games';
import './RummikubWaitingRoom.css';

interface RummikubWaitingRoomProps {
  // 입장 전이면 null (hasJoined 가 false 일 수도 있다)
  game: RUGameState | null;
  hasJoined: boolean;
  toasts?: RUToast[];
  onJoin: (name: string, room: string) => void;
  onStart: () => void;
  onFillBots: () => void;
  onBack: () => void;
}

export function RummikubWaitingRoom({
  game,
  hasJoined,
  toasts = [],
  onJoin,
  onStart,
  onFillBots,
  onBack,
}: RummikubWaitingRoomProps) {
  const [name, setName] = useState(loadNickname);
  // 연타로 join 이 두 번 나가는 것을 막는다
  const [joining, setJoining] = useState(false);
  const roomJoin = useRoomJoin();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (joining || !name.trim() || !roomJoin.roomReady) return;
    setJoining(true);
    saveNickname(name);
    onJoin(name.trim(), roomJoin.room);
    // 응답이 늦거나 실패해도 다시 시도할 수 있게 잠깐만 잠근다
    setTimeout(() => setJoining(false), 2000);
  };

  // 좌석 번호 → 참가자. 이름 없는 항목은 빈 좌석으로 취급한다.
  const seatOf = (seat: number) => {
    const p = (game?.players ?? []).find((pl) => pl.seat === seat);
    return p && p.name ? p : null;
  };
  const filled = game
    ? Array.from({ length: RU_MAX_PLAYERS }).filter((_, i) => seatOf(i)).length
    : 0;
  const hostSeat = game?.hostSeat ?? 0;
  const isHost = game !== null && game.yourSeat === hostSeat;
  const needMore = Math.max(0, RU_MIN_PLAYERS - filled);

  return (
    <div className="ru-waiting">
      {toasts.length > 0 && (
        <div className="ru-waiting-toasts">
          {toasts.map((t) => (
            <div key={t.id} className="ru-waiting-toast">
              {t.event.message ??
                (t.event.kind === 'left'
                  ? `${t.event.name ?? '?'}님이 나갔습니다`
                  : t.event.kind === 'joined'
                    ? `${t.event.name ?? '?'}님이 입장했습니다`
                    : '')}
            </div>
          ))}
        </div>
      )}
      <div className="ru-waiting-container">
        <h1 className="ru-title">루미큐브</h1>
        <p className="ru-subtitle">
          {GAMES.rummikub.tag} · {GAMES.rummikub.players}
        </p>

        {!hasJoined ? (
          <form onSubmit={handleSubmit} className="ru-join-form">
            <div className="ru-form-group">
              <label htmlFor="ruPlayerName">플레이어 이름</label>
              <input
                type="text"
                id="ruPlayerName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="이름을 입력하세요"
                maxLength={20}
                required
              />
            </div>
            <RoomJoinControls join={roomJoin} idPrefix="ru" />
            <button
              type="submit"
              className="ru-primary-button"
              disabled={joining || !roomJoin.roomReady}
            >
              {joining ? '입장 중...' : '입장하기'}
            </button>
            <button type="button" className="ru-ghost-button" onClick={onBack}>
              게임 선택으로
            </button>
          </form>
        ) : !game ? (
          <p className="ru-waiting-hint">입장 중...</p>
        ) : (
          <div className="ru-seat-list-wrap">
            <RoomCodeBadge code={game.roomCode} />
            <ul className="ru-seat-list">
              {Array.from({ length: RU_MAX_PLAYERS }).map((_, seat) => {
                const p = seatOf(seat);
                return p ? (
                  <li key={seat} className="ru-seat-item">
                    <span className="ru-seat-item-name">
                      {p.name}
                      {seat === game.yourSeat && ' (나)'}
                      {seat === hostSeat && <span className="ui-tag">호스트</span>}
                      {p.bot && <span className="ui-tag">봇</span>}
                    </span>
                    <span className={`ru-dot ${p.connected ? 'on' : 'off'}`} />
                  </li>
                ) : (
                  <li key={seat} className="ru-seat-item empty">
                    빈 자리
                  </li>
                );
              })}
            </ul>

            <p className="ru-waiting-hint">
              {filled}/{RU_MAX_PLAYERS}명
              {needMore > 0
                ? ` · 시작까지 ${needMore}명 더 필요합니다`
                : ' · 호스트가 시작할 수 있습니다'}
            </p>

            {isHost ? (
              <div className="ru-host-actions">
                <button
                  type="button"
                  className="ru-primary-button"
                  onClick={onStart}
                  disabled={filled < RU_MIN_PLAYERS}
                >
                  게임 시작
                </button>
                {filled < RU_BOT_FILL_TARGET && (
                  <button
                    type="button"
                    className="ru-ghost-button"
                    onClick={onFillBots}
                  >
                    봇으로 채우고 시작
                  </button>
                )}
              </div>
            ) : (
              <p className="ru-waiting-hint">
                {seatOf(hostSeat)?.name ?? '호스트'}님이 시작하기를 기다리고
                있습니다
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
