import { useState } from 'react';
import {
  RoomCodeBadge,
  RoomJoinControls,
  useRoomJoin,
} from '../RoomCodeControls';
import { loadNickname, saveNickname } from '../../utils/nickname';
import { GAMES } from '../../config/games';
import './LCWaitingRoom.css';

interface LCWaitingRoomProps {
  hasJoined: boolean;
  /** 들어가 있는 사설 방 코드 ('' = 공용 매칭) */
  roomCode: string;
  onJoinGame: (playerName: string, room: string, vsBot?: boolean) => void;
  onBack: () => void;
}

export function LCWaitingRoom({
  hasJoined,
  roomCode,
  onJoinGame,
  onBack,
}: LCWaitingRoomProps) {
  const [playerName, setPlayerName] = useState(loadNickname);
  const roomJoin = useRoomJoin();
  // 연타로 join 이 두 번 나가는 것을 막는다 (서버 가드와 이중 방어)
  const [joining, setJoining] = useState(false);

  const join = (vsBot: boolean) => {
    if (joining) return;
    // 봇전은 이름이 비어 있으면 기본 이름으로 바로 시작한다
    const name = playerName.trim() || (vsBot ? '나' : '');
    if (!name) return;
    // 봇전은 방을 쓰지 않으니 코드가 덜 채워져 있어도 시작한다
    if (!vsBot && !roomJoin.roomReady) return;
    saveNickname(playerName);
    setJoining(true);
    onJoinGame(name, roomJoin.room, vsBot);
    setTimeout(() => setJoining(false), 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    join(false);
  };

  return (
    <div className="lc-waiting-room">
      <div className="lc-waiting-container">
        <h1 className="lc-title">로스트 시티</h1>
        <p className="lc-subtitle">
          {GAMES.lostcities.tag} · {GAMES.lostcities.players}
        </p>

        {!hasJoined ? (
          <form onSubmit={handleSubmit} className="lc-join-form">
            <div className="lc-form-group">
              <label htmlFor="lcPlayerName">플레이어 이름</label>
              <input
                type="text"
                id="lcPlayerName"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="이름을 입력하세요"
                maxLength={20}
                required
              />
            </div>

            <RoomJoinControls join={roomJoin} idPrefix="lc" />

            <button
              type="submit"
              className="lc-join-button"
              disabled={joining || !roomJoin.roomReady}
            >
              {joining ? '입장 중...' : '게임 참가'}
            </button>
            <button
              type="button"
              className="lc-bot-button"
              disabled={joining}
              onClick={() => join(true)}
            >
              혼자 연습
            </button>
            <button type="button" className="lc-back-button" onClick={onBack}>
              게임 선택으로
            </button>
          </form>
        ) : (
          <div className="lc-waiting-message">
            <div className="lc-spinner" />
            <p>
              {roomCode
                ? '친구가 들어오면 바로 시작합니다'
                : '상대를 기다리고 있습니다'}
            </p>
            <RoomCodeBadge code={roomCode} />
          </div>
        )}
      </div>
    </div>
  );
}
