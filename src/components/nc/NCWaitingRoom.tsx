import { useState } from 'react';
import type { TeamColor } from '../../types/numberchange';
import {
  RoomCodeBadge,
  RoomJoinControls,
  useRoomJoin,
} from '../RoomCodeControls';
import { loadNickname, saveNickname } from '../../utils/nickname';
import { GAMES } from '../../config/games';
import './NCWaitingRoom.css';

interface NCWaitingRoomProps {
  /** 들어가 있는 사설 방 코드 ('' = 공용 매칭) */
  roomCode: string;
  onJoinGame: (playerName: string, room: string, team?: TeamColor, vsBot?: boolean) => void;
  isWaiting: boolean;
  hasJoined: boolean;
  onBack: () => void;
}

// 마지막으로 입장할 때 고른 팀. 연결이 끊기면 대기실이 새로 그려져 선택이 사라지므로 따로 둔다.
let lastTeam: TeamColor | undefined;

export function NCWaitingRoom({
  onJoinGame,
  hasJoined,
  roomCode,
  onBack,
}: NCWaitingRoomProps) {
  const [playerName, setPlayerName] = useState(loadNickname);
  const roomJoin = useRoomJoin();
  const [selectedTeam, setSelectedTeam] = useState<TeamColor | undefined>(
    undefined
  );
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
    lastTeam = selectedTeam;
    // 선택한 팀(또는 미선택)은 봇전에서도 그대로 서버로 보낸다
    onJoinGame(name, roomJoin.room, selectedTeam, vsBot);
    setTimeout(() => setJoining(false), 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    join(false);
  };

  return (
    <div className="nc-waiting-room">
      <div className="nc-waiting-container">
        <h1 className="nc-title">넘버체인지</h1>
        <p className="nc-subtitle">
          {GAMES.numberchange.tag} · {GAMES.numberchange.players}
        </p>

        {!hasJoined ? (
          <form onSubmit={handleSubmit} className="nc-join-form">
            <div className="nc-form-group">
              <label htmlFor="ncPlayerName">플레이어 이름</label>
              <input
                type="text"
                id="ncPlayerName"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="이름을 입력하세요"
                maxLength={20}
                required
              />
            </div>

            <div className="nc-form-group">
              <label>색상</label>
              <div className="nc-choice-buttons">
                <button
                  type="button"
                  className={`nc-choice-button team1 ${
                    selectedTeam === 'team1' ? 'selected' : ''
                  }`}
                  aria-pressed={selectedTeam === 'team1'}
                  onClick={() =>
                    setSelectedTeam(
                      selectedTeam === 'team1' ? undefined : 'team1'
                    )
                  }
                >
                  블루
                </button>
                <button
                  type="button"
                  className={`nc-choice-button team2 ${
                    selectedTeam === 'team2' ? 'selected' : ''
                  }`}
                  aria-pressed={selectedTeam === 'team2'}
                  onClick={() =>
                    setSelectedTeam(
                      selectedTeam === 'team2' ? undefined : 'team2'
                    )
                  }
                >
                  레드
                </button>
              </div>
              <small className="nc-choice-hint">
                고르지 않으면 자동으로 배정됩니다
              </small>
            </div>

            <RoomJoinControls
              join={roomJoin}
              idPrefix="nc"
              onReturn={() => setSelectedTeam(lastTeam)}
            />

            <button
              type="submit"
              className="nc-join-button"
              disabled={joining || !roomJoin.roomReady}
            >
              {joining ? '입장 중...' : '게임 참가'}
            </button>
            <button
              type="button"
              className="nc-bot-button"
              disabled={joining}
              onClick={() => join(true)}
            >
              혼자 연습
            </button>
            <button type="button" className="nc-back-button" onClick={onBack}>
              게임 선택으로
            </button>
          </form>
        ) : (
          <div className="nc-waiting-message">
            <div className="nc-spinner" />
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
