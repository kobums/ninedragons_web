import type { TichuCard, TichuSuit } from '../../types/tichu';
import { cardRank, cardSuit, rankLabel } from '../../types/tichu';
import './TichuCardView.css';

// 4문양 이름 (읽어 주는 이름) — 색은 CSS 토큰이 입힌다
const SUIT_NAMES: Record<TichuSuit, string> = {
  G: '옥',
  B: '검',
  U: '파고다',
  R: '별',
};

// 검·별은 표기 글자로, 옥(마름모)·파고다(세모)는 CSS 도형(.tc-pip-G / -U)으로 그린다
const SUIT_GLYPHS: Partial<Record<TichuSuit, string>> = {
  B: '♠',
  R: '★',
};

// 특수 카드 — 이름 글자가 얼굴이다. corner 는 부채로 겹쳤을 때 보이는 귀퉁이 표기.
const SPECIAL_VIEWS: Record<string, { label: string; corner: string }> = {
  MAH: { label: '참새', corner: '1' },
  DOG: { label: '개', corner: '개' },
  PHX: { label: '봉황', corner: '봉' },
  DRG: { label: '용', corner: '용' },
};

interface TichuCardViewProps {
  card: TichuCard;
  size?: 'sm' | 'md';
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

// 문양 하나 — 도형은 글자 크기(em)를 따라간다
function Pip({ suit }: { suit: TichuSuit }) {
  return (
    <span
      className={`tc-pip tc-pip-${suit}`}
      role="img"
      aria-label={SUIT_NAMES[suit]}
    >
      {SUIT_GLYPHS[suit] ?? ''}
    </span>
  );
}

// 카드 한 장 — 실물 트럼프 결: 좌상단 인덱스 + 우하단 180° 미러 + 중앙 문양.
export function TichuCardView({
  card,
  size = 'md',
  selected = false,
  disabled = false,
  onClick,
}: TichuCardViewProps) {
  const suit = cardSuit(card);
  const special = suit ? null : SPECIAL_VIEWS[card];
  const classes = [
    'tc-card',
    `tc-card-${size}`,
    suit ? `tc-suit-${suit}` : `tc-card-special tc-sp-${card.toLowerCase()}`,
    selected ? 'selected' : '',
    onClick ? 'clickable' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const index = (pos: 'tl' | 'br') =>
    suit ? (
      <span className={`tc-card-index ${pos}`}>
        <span className="tc-card-index-rank">{rankLabel(cardRank(card))}</span>
        <span className="tc-card-index-suit">
          <Pip suit={suit} />
        </span>
      </span>
    ) : (
      <span className={`tc-card-index ${pos}`}>
        <span className="tc-card-index-rank">{special?.corner ?? '?'}</span>
      </span>
    );

  const rank = suit ? cardRank(card) : 0;

  const body = (
    <>
      {index('tl')}
      {suit ? (
        <span className={`tc-card-pip${rank === 14 ? ' ace' : ''}`}>
          <Pip suit={suit} />
        </span>
      ) : (
        <span className="tc-card-name">{special?.label ?? card}</span>
      )}
      {index('br')}
    </>
  );

  if (!onClick) {
    return <div className={classes}>{body}</div>;
  }

  return (
    <button type="button" className={classes} disabled={disabled} onClick={onClick}>
      {body}
    </button>
  );
}
