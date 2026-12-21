import { useState } from 'react';
import type { STMode } from '../../types/schottentotten';
import { loadNickname, saveNickname } from '../../utils/nickname';
import { GAMES } from '../../config/games';
import './STWaitingRoom.css';

interface STWaitingRoomProps {
  hasJoined: boolean;
  onJoinGame: (playerName: string, mode: STMode) => void;
  onBack: () => void;
}

export function STWaitingRoom({ hasJoined, onJoinGame, onBack }: STWaitingRoomProps) {
  const [playerName, setPlayerName] = useState(loadNickname);
  const [mode, setMode] = useState<STMode>('basic');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (playerName.trim()) {
      saveNickname(playerName);
      onJoinGame(playerName.trim(), mode);
    }
  };

  return (
    <div className="st-waiting-room">
      <div className="st-waiting-container">
        <h1 className="st-title">쇼텐토텐</h1>
        <p className="st-subtitle">
          {GAMES.schottentotten.tag} · {GAMES.schottentotten.players}
        </p>

        {!hasJoined ? (
          <form onSubmit={handleSubmit} className="st-join-form">
            <div className="st-form-group">
              <label htmlFor="stPlayerName">플레이어 이름</label>
              <input
                type="text"
                id="stPlayerName"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="이름을 입력하세요"
                maxLength={20}
                required
              />
            </div>

            <div className="st-form-group">
              <label>게임 모드</label>
              <div className="st-choice-buttons">
                <button
                  type="button"
                  className={`st-choice-button${mode === 'basic' ? ' selected' : ''}`}
                  aria-pressed={mode === 'basic'}
                  onClick={() => setMode('basic')}
                >
                  기본
                  <small>클랜 카드 54장</small>
                </button>
                <button
                  type="button"
                  className={`st-choice-button${mode === 'tactic' ? ' selected' : ''}`}
                  aria-pressed={mode === 'tactic'}
                  onClick={() => setMode('tactic')}
                >
                  전술 카드
                  <small>특수 카드 10장 추가</small>
                </button>
              </div>
              <small className="st-choice-hint">같은 모드를 고른 상대와 매칭됩니다</small>
            </div>

            <button type="submit" className="st-join-button">
              게임 참가
            </button>
            <button type="button" className="st-back-button" onClick={onBack}>
              게임 선택으로
            </button>
          </form>
        ) : (
          <div className="st-waiting-message">
            <div className="st-spinner" />
            <p>상대를 기다리고 있습니다</p>
          </div>
        )}
      </div>
    </div>
  );
}
