// 리액션 이모지 바 — 우하단 고정, 기본 접힘(선으로 그린 얼굴 아이콘) → 6종 펼침, 탭하면 발신 후 접힘.
// 여는 버튼은 화면 틀이라 이모지를 쓰지 않는다. 보내는 반응 6종만 이모지다.
// 게임·대기실 화면에서 표시하고, 관전자(yourSeat -1)에게는 셸에서 렌더하지 않는다.
import { useState } from 'react';
import './ReactionBar.css';

// 서버 화이트리스트와 1:1 — 구성이 바뀌면 서버 react 헬퍼와 함께 바꿔야 한다
export const REACTION_EMOJIS = ['👍', '👎', '😂', '😮', '🔥', '😭'] as const;

interface ReactionBarProps {
  onReact: (emoji: string) => void;
}

export function ReactionBar({ onReact }: ReactionBarProps) {
  const [open, setOpen] = useState(false);

  const handlePick = (emoji: string) => {
    onReact(emoji);
    setOpen(false);
  };

  return (
    <div className="reaction-bar">
      {open && (
        <div className="reaction-bar-panel">
          {REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="reaction-bar-emoji"
              onClick={() => handlePick(emoji)}
              aria-label={`리액션 ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        className={`reaction-bar-toggle ${open ? 'open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={open ? '리액션 닫기' : '리액션 보내기'}
      >
        {open ? (
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M8.5 14.2c.9 1.3 2.1 1.9 3.5 1.9s2.6-.6 3.5-1.9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="9.2" cy="10" r="1.1" fill="currentColor" />
            <circle cx="14.8" cy="10" r="1.1" fill="currentColor" />
          </svg>
        )}
      </button>
    </div>
  );
}
