import { useEffect, useState } from 'react';
import type { Rematch } from '../hooks/useRematch';

interface RematchControlsProps {
  rematch: Rematch;
  offerClass: string;
  buttonClass: string;
  countdownClass: string;
}

// 닫히는 시각까지 남은 초. 시각으로 계산해서, 휴대폰이 화면을 재운 동안 멈춘 타이머와
// 상관없이 돌아오면 맞는 값을 보여 준다.
function useSecondsLeft(deadline: number | null): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  return deadline === null ? 0 : Math.max(0, Math.ceil((deadline - now) / 1000));
}

// 2인 게임 결과 화면의 재대결 버튼. 신청할 수 없을 때는 이유를 버튼에 적는다.
export function RematchControls({
  rematch,
  offerClass,
  buttonClass,
  countdownClass,
}: RematchControlsProps) {
  const { deadline, requested, offered, opponentAway, closed, isConnected, request } = rematch;
  const secondsLeft = useSecondsLeft(deadline);
  const expired = secondsLeft === 0;

  let blocked: string | null = null;
  if (expired || (closed && !opponentAway)) blocked = '재대결 시간 만료';
  else if (!isConnected && !closed) blocked = '재접속 중...';
  else if (opponentAway) blocked = '상대 연결 끊김';

  return (
    <>
      {offered && !requested && !blocked && (
        <p className={offerClass}>상대가 재대결을 신청했습니다</p>
      )}
      <button
        type="button"
        className={buttonClass}
        disabled={requested || blocked !== null}
        onClick={request}
      >
        {blocked ??
          (requested ? '상대 수락 대기 중...' : offered ? '재대결 수락' : '재대결 신청')}
      </button>
      {!expired && !closed && (
        <p className={countdownClass}>재대결 가능 시간 {secondsLeft}초</p>
      )}
    </>
  );
}
