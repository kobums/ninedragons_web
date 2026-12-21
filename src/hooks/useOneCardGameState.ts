import type {
  OCEvent,
  OCGameOverPayload,
  OCGameState,
  OCMessage,
} from '../types/onecard';
import { OC_SESSION_KEY } from '../types/onecard';
import {
  useMultiSnapshotGameState,
  type SnapshotToast,
} from './useMultiSnapshotGameState';

// 화면에 잠깐 띄우는 이벤트 토스트
export type OCToast = SnapshotToast<OCEvent>;

// 다인 스냅샷형 공용 훅의 얇은 래퍼 — 프리픽스·세션 키만 다르다.
// 원카드에는 키튼의 미리보기 같은 개인 이벤트가 없어 공용 훅으로 충분하다.
export const useOneCardGameState = (lastMessage: OCMessage | null) =>
  useMultiSnapshotGameState<OCGameState, OCGameOverPayload, OCEvent>(
    lastMessage,
    {
      prefix: 'oc',
      sessionKey: OC_SESSION_KEY,
    },
  );
