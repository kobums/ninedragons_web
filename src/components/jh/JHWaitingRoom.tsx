import { useState } from 'react';
import {
  RoomCodeBadge,
  RoomJoinControls,
  useRoomJoin,
} from '../RoomCodeControls';
import { loadNickname, saveNickname } from '../../utils/nickname';
import { GAMES } from '../../config/games';
import './JHWaitingRoom.css';

interface JHWaitingRoomProps {
  hasJoined: boolean;
  /** 들어가 있는 사설 방 코드 ('' = 공용 매칭) */
  roomCode: string;
  onJoinGame: (playerName: string, room: string) => void;
  onBack: () => void;
}

export function JHWaitingRoom({
  hasJoined,
  roomCode,
  onJoinGame,
  onBack,
}: JHWaitingRoomProps) {
  const [playerName, setPlayerName] = useState(loadNickname);
  const roomJoin = useRoomJoin();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (playerName.trim() && roomJoin.roomReady) {
      saveNickname(playerName);
      onJoinGame(playerName.trim(), roomJoin.room);
    }
  };

  return (
    <div className="jh-waiting-room">
      <div className="jh-waiting-container">
        <h1 className="jh-title">지킬 대 하이드</h1>
        <p className="jh-subtitle">
          {GAMES.jekyllhyde.tag} · {GAMES.jekyllhyde.players}
        </p>

        {!hasJoined ? (
          <form onSubmit={handleSubmit} className="jh-join-form">
            <div className="jh-form-group">
              <label htmlFor="jhPlayerName">플레이어 이름</label>
              <input
                type="text"
                id="jhPlayerName"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="이름을 입력하세요"
                maxLength={20}
                required
              />
            </div>

            <RoomJoinControls join={roomJoin} idPrefix="jh" />

            <button
              type="submit"
              className="jh-join-button"
              disabled={!roomJoin.roomReady}
            >
              게임 참가
            </button>
            <button type="button" className="jh-back-button" onClick={onBack}>
              게임 선택으로
            </button>
          </form>
        ) : (
          <div className="jh-waiting-message">
            <div className="jh-spinner" />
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
