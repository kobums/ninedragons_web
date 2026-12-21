import { useState } from 'react';
import type { CNGameState, CNPlayerView, CNTeam } from '../../types/codenames';
import {
  CN_BOT_FILL_TARGET,
  CN_MAX_PLAYERS,
  CN_MIN_PLAYERS,
  CN_ROLE_LABEL,
  CN_TEAM_LABEL,
  cnPreviewTeams,
} from '../../types/codenames';
import type { CNToast } from '../../hooks/useCodenamesGameState';
import {
  RoomCodeBadge,
  RoomJoinControls,
  useRoomJoin,
} from '../RoomCodeControls';
import { loadNickname, saveNickname } from '../../utils/nickname';
import { GAMES } from '../../config/games';
import './CodenamesWaitingRoom.css';

interface CodenamesWaitingRoomProps {
  // 입장 전이면 null (hasJoined 가 false 일 수도 있다)
  game: CNGameState | null;
  hasJoined: boolean;
  toasts?: CNToast[];
  onJoin: (name: string, room: string) => void;
  onStart: () => void;
  onFillBots: () => void;
  onBack: () => void;
}

export function CodenamesWaitingRoom({
  game,
  hasJoined,
  toasts = [],
  onJoin,
  onStart,
  onFillBots,
  onBack,
}: CodenamesWaitingRoomProps) {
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

  const players = game?.players ?? [];
  const filled = players.length;
  const hostSeat = game?.hostSeat ?? 0;
  const isHost = game !== null && game.yourSeat === hostSeat;
  const needMore = Math.max(0, CN_MIN_PLAYERS - filled);
  // 팀·역할 미리보기 — 실제 배정은 서버가 시작 시 확정한다
  const preview = cnPreviewTeams(players);
  // 빈 자리는 채워진 수 + 1 과 최소 인원 중 큰 쪽까지만 그린다.
  // 입장 순서대로 번갈아 배정되므로 빨간 팀이 한 자리 먼저 찬다
  const visibleSlots = Math.min(
    CN_MAX_PLAYERS,
    Math.max(filled + 1, CN_MIN_PLAYERS),
  );
  const slotsOf = (team: CNTeam, members: CNPlayerView[]) =>
    Math.max(
      members.length,
      team === 'red' ? Math.ceil(visibleSlots / 2) : Math.floor(visibleSlots / 2),
    );

  const renderTeam = (team: CNTeam, members: CNPlayerView[]) => {
    const spymasterSeat = preview.spymasterSeat(members);
    const emptyCount = slotsOf(team, members) - members.length;
    return (
      <div className="cn-team-panel">
        <h2 className={`cn-team-panel-title cn-team ${team}`}>
          {CN_TEAM_LABEL[team]}
        </h2>
        <ul className="cn-seat-list">
          {members.map((p) => (
            <li key={p.seat} className="cn-seat-item">
              <span className="cn-seat-item-name">
                <span className="cn-seat-item-text">
                  {p.name}
                  {p.seat === game?.yourSeat && ' (나)'}
                </span>
                {p.seat === hostSeat && <span className="ui-tag">호스트</span>}
                {p.seat === spymasterSeat && (
                  <span className="ui-tag">{CN_ROLE_LABEL.spymaster}</span>
                )}
                {p.bot && <span className="ui-tag">봇</span>}
              </span>
              <span className={`cn-dot ${p.connected ? 'on' : 'off'}`} />
            </li>
          ))}
          {Array.from({ length: emptyCount }).map((_, i) => (
            <li key={`empty-${i}`} className="cn-seat-item empty">
              빈 자리
            </li>
          ))}
        </ul>
      </div>
    );
  };

  return (
    <div className="cn-waiting">
      {toasts.length > 0 && (
        <div className="cn-toasts">
          {toasts.map((t) => (
            <div key={t.id} className="cn-toast">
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
      <div className="cn-waiting-container">
        <h1 className="cn-title">코드네임</h1>
        <p className="cn-subtitle">
          {GAMES.codenames.tag} · {GAMES.codenames.players}
        </p>

        {!hasJoined ? (
          <form onSubmit={handleSubmit} className="cn-join-form">
            <div className="cn-form-group">
              <label htmlFor="cnPlayerName">플레이어 이름</label>
              <input
                type="text"
                id="cnPlayerName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="이름을 입력하세요"
                maxLength={20}
                required
              />
            </div>
            <RoomJoinControls join={roomJoin} idPrefix="cn" />
            <button
              type="submit"
              className="cn-primary-button"
              disabled={joining || !roomJoin.roomReady}
            >
              {joining ? '입장 중...' : '입장하기'}
            </button>
            <button type="button" className="cn-ghost-button" onClick={onBack}>
              게임 선택으로
            </button>
          </form>
        ) : !game ? (
          <p className="cn-waiting-hint">입장 중...</p>
        ) : (
          <div className="cn-seat-list-wrap">
            <RoomCodeBadge code={game.roomCode} />

            <div className="cn-team-preview">
              {renderTeam('red', preview.red)}
              {renderTeam('blue', preview.blue)}
            </div>

            <p className="cn-waiting-hint">
              {filled}/{CN_MAX_PLAYERS}명
              {needMore > 0
                ? ` · 시작까지 ${needMore}명 더 필요합니다`
                : ' · 호스트가 시작할 수 있습니다'}
            </p>

            {isHost ? (
              <div className="cn-host-actions">
                <button
                  type="button"
                  className="cn-primary-button"
                  onClick={onStart}
                  disabled={filled < CN_MIN_PLAYERS}
                >
                  게임 시작
                </button>
                {filled < CN_BOT_FILL_TARGET && (
                  <button
                    type="button"
                    className="cn-ghost-button"
                    onClick={onFillBots}
                  >
                    봇으로 채우기
                  </button>
                )}
              </div>
            ) : (
              <p className="cn-waiting-hint">
                {players.find((p) => p.seat === hostSeat)?.name ?? '호스트'}님이
                시작하기를 기다리고 있습니다
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
