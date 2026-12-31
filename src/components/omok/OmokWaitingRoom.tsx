import { useState } from 'react';
import {
  RoomCodeBadge,
  RoomJoinControls,
  useRoomJoin,
} from '../RoomCodeControls';
import { loadNickname, saveNickname } from '../../utils/nickname';
import { GAMES } from '../../config/games';
import './OmokWaitingRoom.css';

interface OmokWaitingRoomProps {
  hasJoined: boolean;
  /** 들어가 있는 사설 방 코드 ('' = 공용 매칭) */
  roomCode: string;
  onJoinGame: (playerName: string, room: string, vsBot?: boolean) => void;
  onBack: () => void;
}

export function OmokWaitingRoom({
  hasJoined,
  roomCode,
  onJoinGame,
  onBack,
}: OmokWaitingRoomProps) {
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
    <div className="omok-waiting-room">
      <div className="omok-waiting-container">
        <h1 className="omok-title">오목</h1>
        <p className="omok-subtitle">
          {/* 오목은 tag 에 이미 인원이 들어 있다 */}
          {GAMES.omok.tag}
        </p>

        {!hasJoined ? (
          <form onSubmit={handleSubmit} className="omok-join-form">
            <div className="omok-form-group">
              <label htmlFor="omokPlayerName">플레이어 이름</label>
              <input
                type="text"
                id="omokPlayerName"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="이름을 입력하세요"
                maxLength={20}
                required
              />
            </div>

            <RoomJoinControls join={roomJoin} idPrefix="om" />

            <button
              type="submit"
              className="omok-join-button"
              disabled={joining || !roomJoin.roomReady}
            >
              {joining ? '입장 중...' : '게임 참가'}
            </button>
            <button
              type="button"
              className="omok-bot-button"
              disabled={joining}
              onClick={() => join(true)}
            >
              혼자 연습
            </button>
            <button type="button" className="omok-back-button" onClick={onBack}>
              게임 선택으로
            </button>
          </form>
        ) : (
          <div className="omok-waiting-message">
            <div className="omok-spinner" />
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
