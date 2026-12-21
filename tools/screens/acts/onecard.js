// 무늬 선택지가 떠 있으면 무늬를, 낼 수 있는 카드가 있으면 카드를, 없으면 받기 버튼을 누른다
(() => {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const suits = [...document.querySelectorAll('.oc-suit-button:not(:disabled)')];
  if (suits.length) return pick(suits).click();
  const cards = [...document.querySelectorAll('.oc-hand-grid button:not(:disabled)')];
  if (cards.length) return pick(cards).click();
  const draw = document.querySelector('.oc-draw-button:not(:disabled)');
  if (draw) draw.click();
})()
