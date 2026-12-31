// 방 코드·초대 링크 공통 컨트롤 — 모든 게임의 대기실이 쓴다.
// 와이어 계약: join payload 의 room 은 '' = 공용 로비, 'NEW' = 새 사설 방,
// 4자 코드 = 해당 사설 방 (없으면 서버가 그 코드로 새로 만든다).
import { useEffect, useMemo, useRef, useState } from 'react';
import './RoomCodeControls.css';

export type RoomJoinMode = 'public' | 'new' | 'code';

export const ROOM_CODE_LENGTH = 4;

// 서버 코드 알파벳 (혼동 문자 I/O/0/1 제외) 외의 입력은 버린다
const NOT_CODE_CHARS = /[^ABCDEFGHJKLMNPQRSTUVWXYZ23456789]/g;

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(NOT_CODE_CHARS, '').slice(0, ROOM_CODE_LENGTH);
}

// URL 쿼리 ?room=AB12 → 초대 코드. 형식이 안 맞으면 무시하고 공용 입장.
export function readInviteRoomCode(): string {
  try {
    const raw = new URLSearchParams(window.location.search).get('room') ?? '';
    const code = normalizeRoomCode(raw);
    return code.length === ROOM_CODE_LENGTH ? code : '';
  } catch {
    return '';
  }
}

// 대기실에 앉아 있던 방. 초대 링크를 보내러 다른 앱에 다녀오면 모바일 OS 가 연결을 끊고,
// 서버는 대기 자리를 비워 입장 폼으로 돌려보낸다. 그때 같은 방에 다시 들어가기 위한 표시다.
let seatedRoom: { code: string } | null = null;

export interface RoomJoinState {
  /** URL 로 들어온 초대 코드 ('' 이면 초대 아님) */
  inviteCode: string;
  mode: RoomJoinMode;
  setMode: (mode: RoomJoinMode) => void;
  code: string;
  setCode: (code: string) => void;
  /** join payload 에 넣을 room 값 ('' = 공용) */
  room: string;
  /** 코드 입장인데 아직 4자가 안 찼으면 false — 입장 버튼 잠금용 */
  roomReady: boolean;
}

// 입장 폼의 방 선택 상태. ?room=CODE 로 들어오면 자동으로 그 방 입장 모드.
export function useRoomJoin(): RoomJoinState {
  const inviteCode = useMemo(readInviteRoomCode, []);
  const [mode, setMode] = useState<RoomJoinMode>(inviteCode ? 'code' : 'public');
  const [code, setCodeRaw] = useState(inviteCode);

  const room = mode === 'new' ? 'NEW' : mode === 'code' ? code : '';
  const roomReady = mode !== 'code' || code.length === ROOM_CODE_LENGTH;

  return {
    inviteCode,
    mode,
    setMode,
    code,
    setCode: (c: string) => setCodeRaw(normalizeRoomCode(c)),
    room,
    roomReady,
  };
}

const MODE_LABELS: Record<RoomJoinMode, string> = {
  public: '공용 로비',
  new: '새 방 만들기',
  code: '코드 입장',
};

interface RoomJoinControlsProps {
  join: RoomJoinState;
  /** 대기실 배경 톤 — 크림(light, 기본) / 다크 */
  tone?: 'light' | 'dark';
  /** input id 충돌 방지용 게임 접두어 (dv, tc, mt, sf, sp) */
  idPrefix: string;
}

// 입장 폼 아래에 붙는 [공용 로비 | 새 방 만들기 | 코드 입장] 세그먼트.
export function RoomJoinControls({ join, tone = 'light', idPrefix }: RoomJoinControlsProps) {
  const { inviteCode, mode, setMode, code, setCode } = join;
  const rootRef = useRef<HTMLDivElement>(null);

  // 대기실에서 곧바로 이 폼으로 돌아왔다면(끊겼다 다시 붙은 경우) 묻지 않고 같은 방에 다시 들어간다.
  // 폼을 그 방 코드로 맞춘 다음 렌더에서 제출한다.
  const [returningTo, setReturningTo] = useState('');
  useEffect(() => {
    const seat = seatedRoom;
    seatedRoom = null;
    if (!seat) return;
    setMode('code');
    setCode(seat.code);
    setReturningTo(seat.code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (returningTo === '' || mode !== 'code' || code !== returningTo) return;
    setReturningTo('');
    rootRef.current?.closest('form')?.requestSubmit();
  }, [returningTo, mode, code]);

  return (
    <div ref={rootRef} className={`rc-controls ${tone === 'dark' ? 'rc-dark' : ''}`}>
      {inviteCode !== '' && mode === 'code' && code === inviteCode && (
        <p className="rc-invite-note">
          초대받은 방 <strong className="rc-invite-code">{inviteCode}</strong>
        </p>
      )}

      <div className="rc-segment" role="group" aria-label="입장 방식 선택">
        {(Object.keys(MODE_LABELS) as RoomJoinMode[]).map((m) => (
          <button
            key={m}
            type="button"
            className={`rc-segment-option ${mode === m ? 'active' : ''}`}
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
          >
            {MODE_LABELS[m]}
          </button>
        ))}
      </div>

      {mode === 'code' && (
        <input
          type="text"
          id={`${idPrefix}RoomCode`}
          className="rc-code-input"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="ABCD"
          maxLength={ROOM_CODE_LENGTH}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          aria-label="방 코드 (4자)"
        />
      )}
      {mode === 'new' && (
        <p className="rc-hint">입장한 뒤 초대 링크를 복사해 보낼 수 있습니다</p>
      )}
    </div>
  );
}

interface RoomCodeBadgeProps {
  /** 스냅샷의 roomCode — 없거나 '' (공용 로비)면 아무것도 그리지 않는다 */
  code?: string;
  tone?: 'light' | 'dark';
  /** 초대 링크에 함께 실을 값 (게임 모드 등) */
  params?: Record<string, string>;
}

// 입장 후 대기실 상단의 방 코드 뱃지 + 초대 링크 복사 버튼.
export function RoomCodeBadge({ code, tone = 'light', params }: RoomCodeBadgeProps) {
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const query = code ? `?${new URLSearchParams({ room: code, ...params })}` : '';

  // 방에 있는 동안 주소에도 코드를 남긴다. 새로고침하거나 "다시 하기"를 눌러도 같은 방이 채워진다.
  useEffect(() => {
    if (!code) return;
    window.history.replaceState(window.history.state, '', query);
    const seat = { code };
    seatedRoom = seat;
    return () => {
      // 대기실이 입장 폼으로 바뀌는 순간에만 쓰는 표시라, 그 렌더가 끝나면 지운다.
      // 그사이 대기실이 다시 그려졌으면 새 표시로 바뀌어 있으니 건드리지 않는다.
      setTimeout(() => {
        if (seatedRoom === seat) seatedRoom = null;
      }, 0);
    };
  }, [code, query]);

  if (!code) return null;

  const inviteUrl = `${window.location.origin}${window.location.pathname}${query}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // 클립보드를 못 쓰는 환경(비보안 컨텍스트 등)은 수동 복사로 대체
      window.prompt('아래 링크를 복사하세요', inviteUrl);
    }
  };

  return (
    <div className={`rc-room-line ${tone === 'dark' ? 'rc-dark' : ''}`}>
      <span className="rc-room-badge" title="방 코드">
        방 <strong className="rc-room-code">{code}</strong>
      </span>
      <button
        type="button"
        className={`rc-copy-button ${copied ? 'copied' : ''}`}
        onClick={handleCopy}
      >
        {copied ? '복사됨' : '초대 링크 복사'}
      </button>
    </div>
  );
}
