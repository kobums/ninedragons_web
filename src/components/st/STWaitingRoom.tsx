import { useState } from 'react';
import type { STMode } from '../../types/schottentotten';
import {
  RoomCodeBadge,
  RoomJoinControls,
  readInviteRoomCode,
  useRoomJoin,
} from '../RoomCodeControls';
import { loadNickname, saveNickname } from '../../utils/nickname';
import { GAMES } from '../../config/games';
import './STWaitingRoom.css';

interface STWaitingRoomProps {
  hasJoined: boolean;
  /** 들어가 있는 사설 방 코드 ('' = 공용 매칭) */
  roomCode: string;
  /** mode 가 undefined 면 모드를 모르는 채 코드만으로 들어가는 것이다 */
  onJoinGame: (playerName: string, mode: STMode | undefined, room: string) => void;
  onBack: () => void;
}

// 초대 링크에는 방을 만든 사람이 고른 모드가 함께 실린다 (?room=AB23&mode=tactic).
// 방장이 잠시 끊긴 사이 친구가 먼저 들어와 방을 열어도 같은 모드가 된다.
// 코드만 받아 적은 사람은 모드를 모르므로 undefined. 이때는 방장의 모드를 서버가 따른다.
function readInviteMode(code: string): STMode | undefined {
  if (code === '' || readInviteRoomCode() !== code) return undefined;
  const mode = new URLSearchParams(window.location.search).get('mode');
  return mode === 'tactic' || mode === 'basic' ? mode : undefined;
}

export function STWaitingRoom({
  hasJoined,
  roomCode,
  onJoinGame,
  onBack,
}: STWaitingRoomProps) {
  const [playerName, setPlayerName] = useState(loadNickname);
  const roomJoin = useRoomJoin();
  const [mode, setMode] = useState<STMode>('basic');
  // 들어갈(또는 들어가 있는) 방의 모드. 코드 입장은 내 선택이 아니라 링크의 모드를 따른다
  const roomMode = roomJoin.mode === 'code' ? readInviteMode(roomJoin.code) : mode;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (playerName.trim() && roomJoin.roomReady) {
      saveNickname(playerName);
      onJoinGame(playerName.trim(), roomMode, roomJoin.room);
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

            <RoomJoinControls join={roomJoin} idPrefix="st" />

            {/* 코드로 들어가면 방을 만든 사람이 고른 모드를 따른다 */}
            {roomJoin.mode !== 'code' && (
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
                {roomJoin.mode === 'public' && (
                  <small className="st-choice-hint">같은 모드를 고른 상대와 매칭됩니다</small>
                )}
              </div>
            )}

            <button
              type="submit"
              className="st-join-button"
              disabled={!roomJoin.roomReady}
            >
              게임 참가
            </button>
            <button type="button" className="st-back-button" onClick={onBack}>
              게임 선택으로
            </button>
          </form>
        ) : (
          <div className="st-waiting-message">
            <div className="st-spinner" />
            <p>
              {roomCode
                ? '친구가 들어오면 바로 시작합니다'
                : '상대를 기다리고 있습니다'}
            </p>
            <RoomCodeBadge
              code={roomCode}
              params={roomMode ? { mode: roomMode } : undefined}
            />
          </div>
        )}
      </div>
    </div>
  );
}
