// 지금 앉아 있는 사설 방의 표시와 주소의 방 코드(?room=).
//
// 초대 링크를 보내러 다른 앱에 다녀오면 모바일 OS 가 연결을 끊고, 서버는 대기 자리를
// 비워 입장 폼으로 돌려보낸다. 그때 같은 방에 다시 들어가려고 자리를 기억해 둔다.
// 스스로 나간 것과 구분해야 하므로, 나가기 버튼은 leaveRoom 을 먼저 부른다.

export interface RoomSeat {
  code: string;
}

let seated: RoomSeat | null = null;

// 대기실에 앉았다고 표시한다. 돌려주는 함수는 대기실이 사라질 때 부른다.
export function takeSeat(code: string): () => void {
  const seat: RoomSeat = { code };
  seated = seat;
  return () => {
    // 대기실이 입장 폼으로 바뀌는 순간에만 쓰는 표시라, 그 렌더가 끝나면 지운다.
    // 그사이 대기실이 다시 그려졌으면 새 표시로 바뀌어 있으니 건드리지 않는다.
    setTimeout(() => {
      if (seated === seat) seated = null;
    }, 0);
  };
}

// 직전까지 앉아 있던 방을 꺼낸다. 한 번 꺼내면 지워진다.
export function consumeSeat(): RoomSeat | null {
  const seat = seated;
  seated = null;
  return seat;
}

// 주소에서 방 코드와 함께 실린 값을 지운다. 다른 방을 고른 뒤 새로고침했을 때
// 옛 방이 다시 채워지지 않게 한다.
export function forgetRoomInUrl(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('room')) return;
  url.searchParams.delete('room');
  url.searchParams.delete('mode');
  window.history.replaceState(window.history.state, '', url);
}

// 스스로 방을 나간다. 입장 폼으로 돌아가도 자동으로 다시 들어가지 않는다.
export function leaveRoom(): void {
  seated = null;
  forgetRoomInUrl();
}

// "새 게임 찾기". 방금 끝난 방의 코드를 지우고 처음 입장 폼으로 돌아간다.
// 같은 방에서 다시 하는 길은 재대결 버튼이 따로 있다.
export function reloadForNewGame(): void {
  leaveRoom();
  window.location.reload();
}
