import React, { useState } from 'react';
import type { PlayerColor } from '../types/game';
import {
  RoomCodeBadge,
  RoomJoinControls,
  useRoomJoin,
} from './RoomCodeControls';
import { loadNickname, saveNickname } from '../utils/nickname';
import { GAMES } from '../config/games';
import './WaitingRoom.css';

interface WaitingRoomProps {
  /** 들어가 있는 사설 방 코드 ('' = 공용 매칭) */
  roomCode: string;
  onJoinGame: (playerName: string, room: string, color?: PlayerColor, vsBot?: boolean) => void;
  isWaiting: boolean;
  hasJoined?: boolean;
  onBack: () => void;
}

// 마지막으로 입장할 때 고른 색. 연결이 끊기면 대기실이 새로 그려져 선택이 사라지므로 따로 둔다.
let lastColor: PlayerColor | '' = '';

export const WaitingRoom: React.FC<WaitingRoomProps> = ({
  onJoinGame,
  isWaiting,
  hasJoined = false,
  roomCode,
  onBack,
}) => {
  const [playerName, setPlayerName] = useState(loadNickname);
  const roomJoin = useRoomJoin();
  const [selectedColor, setSelectedColor] = useState<PlayerColor | ''>('');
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
    lastColor = selectedColor;
    // 선택한 색(또는 미선택)은 봇전에서도 그대로 서버로 보낸다
    onJoinGame(name, roomJoin.room, selectedColor || undefined, vsBot);
    setTimeout(() => setJoining(false), 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    join(false);
  };

  // 이미 참가했고 대기 중인 경우에만 대기 화면 표시
  const waitingForOpponent = isWaiting && hasJoined;

  return (
    <div className="nd-waiting-room">
      <div className="nd-waiting-container">
        <h1 className="nd-title">구룡투</h1>
        <p className="nd-subtitle">
          {GAMES.ninedragons.tag} · {GAMES.ninedragons.players}
        </p>

        {!waitingForOpponent ? (
          <form onSubmit={handleSubmit} className="nd-join-form">
            <div className="nd-form-group">
              <label htmlFor="ndPlayerName">플레이어 이름</label>
              <input
                type="text"
                id="ndPlayerName"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="이름을 입력하세요"
                maxLength={20}
                required
              />
            </div>

            <div className="nd-form-group">
              <label>색상</label>
              <div className="nd-choice-buttons">
                <button
                  type="button"
                  className={`nd-choice-button team1 ${
                    selectedColor === 'blue' ? 'selected' : ''
                  }`}
                  aria-pressed={selectedColor === 'blue'}
                  onClick={() =>
                    setSelectedColor(selectedColor === 'blue' ? '' : 'blue')
                  }
                >
                  파랑
                </button>
                <button
                  type="button"
                  className={`nd-choice-button team2 ${
                    selectedColor === 'red' ? 'selected' : ''
                  }`}
                  aria-pressed={selectedColor === 'red'}
                  onClick={() =>
                    setSelectedColor(selectedColor === 'red' ? '' : 'red')
                  }
                >
                  빨강
                </button>
              </div>
              <small className="nd-choice-hint">
                고르지 않으면 자동으로 배정됩니다
              </small>
            </div>

            <RoomJoinControls
              join={roomJoin}
              idPrefix="nd"
              onReturn={() => setSelectedColor(lastColor)}
            />

            <button
              type="submit"
              className="nd-join-button"
              disabled={joining || !roomJoin.roomReady}
            >
              {joining ? '입장 중...' : '게임 참가'}
            </button>
            <button
              type="button"
              className="nd-bot-button"
              disabled={joining}
              onClick={() => join(true)}
            >
              혼자 연습
            </button>
            <button type="button" className="nd-back-button" onClick={onBack}>
              게임 선택으로
            </button>
          </form>
        ) : (
          <div className="nd-waiting-message">
            <div className="nd-spinner" />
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
};
