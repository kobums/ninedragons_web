import { useState } from 'react';
import type { DVLobbyState } from '../../types/davinci';
import { RoomCodeBadge, RoomJoinControls, useRoomJoin } from '../RoomCodeControls';
import { loadNickname, saveNickname } from '../../utils/nickname';
import { GAMES } from '../../config/games';
import './DVLobby.css';

const MAX_PLAYERS = 4;
const MIN_PLAYERS = 2;

interface DVLobbyProps {
  lobby: DVLobbyState | null;
  onJoin: (playerName: string, room: string) => void;
  onStart: () => void;
  onFillBots: () => void;
  onLeave: () => void;
  onBack: () => void;
}

export function DVLobby({ lobby, onJoin, onStart, onFillBots, onLeave, onBack }: DVLobbyProps) {
  const [playerName, setPlayerName] = useState(loadNickname);
  // 연타로 join 이 두 번 나가는 것을 막는다. 서버에도 가드가 있지만
  // 버튼을 잠가 두 번째 클릭 자체가 나가지 않게 한다.
  const [joining, setJoining] = useState(false);
  const roomJoin = useRoomJoin();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (joining || !playerName.trim() || !roomJoin.roomReady) return;
    setJoining(true);
    saveNickname(playerName);
    onJoin(playerName.trim(), roomJoin.room);
    // 응답이 늦거나 실패해도 다시 시도할 수 있게 잠깐만 잠근다
    setTimeout(() => setJoining(false), 2000);
  };

  return (
    <div className="dv-lobby">
      <div className="dv-lobby-container">
        <h1 className="dv-title">다빈치 코드</h1>
        <p className="dv-subtitle">
          {GAMES.davinci.tag} · {GAMES.davinci.players}
        </p>

        {!lobby ? (
          <form onSubmit={handleSubmit} className="dv-join-form">
            <div className="dv-form-group">
              <label htmlFor="dvPlayerName">플레이어 이름</label>
              <input
                type="text"
                id="dvPlayerName"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="이름을 입력하세요"
                maxLength={20}
                required
              />
            </div>
            <RoomJoinControls join={roomJoin} idPrefix="dv" />
            <button
              type="submit"
              className="dv-primary-button"
              disabled={joining || !roomJoin.roomReady}
            >
              {joining ? '입장 중...' : '입장하기'}
            </button>
            <button type="button" className="dv-ghost-button" onClick={onBack}>
              게임 선택으로
            </button>
          </form>
        ) : (
          <div className="dv-waiting">
            <RoomCodeBadge code={lobby.roomCode} />
            <ul className="dv-player-list">
              {lobby.players.map((p) => (
                <li key={p.seat} className="dv-player-item">
                  <span className="dv-player-item-name">
                    {p.name}
                    {p.seat === lobby.yourSeat && ' (나)'}
                    {p.seat === lobby.hostSeat && <span className="ui-tag">호스트</span>}
                  </span>
                  <span className={`dv-dot ${p.connected ? 'on' : 'off'}`} />
                </li>
              ))}
              {Array.from({ length: MAX_PLAYERS - lobby.players.length }).map((_, i) => (
                <li key={`empty-${i}`} className="dv-player-item empty">
                  빈 자리
                </li>
              ))}
            </ul>

            <p className="dv-lobby-hint">
              {lobby.players.length}/{MAX_PLAYERS}명
              {lobby.canStart
                ? ' · 호스트가 시작할 수 있습니다'
                : ` · 시작까지 ${Math.max(1, MIN_PLAYERS - lobby.players.length)}명 더 필요합니다`}
            </p>

            {lobby.yourSeat === lobby.hostSeat ? (
              <>
                <button
                  type="button"
                  className="dv-primary-button"
                  onClick={onStart}
                  disabled={!lobby.canStart}
                >
                  게임 시작
                </button>
                {lobby.players.length < MAX_PLAYERS && (
                  <button
                    type="button"
                    className="dv-ghost-button"
                    onClick={onFillBots}
                  >
                    봇으로 채우고 시작
                  </button>
                )}
              </>
            ) : (
              <p className="dv-lobby-hint">
                {lobby.players.find((p) => p.seat === lobby.hostSeat)?.name ?? '호스트'}
                님이 시작하기를 기다리고 있습니다
              </p>
            )}

            <button type="button" className="dv-ghost-button" onClick={onLeave}>
              나가기
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
