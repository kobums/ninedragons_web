import { useState } from 'react';
import { loadNickname, saveNickname } from '../../utils/nickname';
import { GAMES } from '../../config/games';
import './JHWaitingRoom.css';

interface JHWaitingRoomProps {
  hasJoined: boolean;
  onJoinGame: (playerName: string) => void;
  onBack: () => void;
}

export function JHWaitingRoom({ hasJoined, onJoinGame, onBack }: JHWaitingRoomProps) {
  const [playerName, setPlayerName] = useState(loadNickname);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (playerName.trim()) {
      saveNickname(playerName);
      onJoinGame(playerName.trim());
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

            <button type="submit" className="jh-join-button">
              게임 참가
            </button>
            <button type="button" className="jh-back-button" onClick={onBack}>
              게임 선택으로
            </button>
          </form>
        ) : (
          <div className="jh-waiting-message">
            <div className="jh-spinner" />
            <p>상대를 기다리고 있습니다</p>
          </div>
        )}
      </div>
    </div>
  );
}
