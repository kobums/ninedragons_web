// 갈 수 있는 칸이 떠 있으면 그중 하나를, 없으면 움직일 수 있는 말 하나를 무작위로 누른다
// (밝은 칸은 button 이 아니라 div 라서 button 으로 좁혀야 한다)
(() => {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const targets = [...document.querySelectorAll('button.ck-cell.target:not(:disabled)')];
  if (targets.length) return pick(targets).click();
  const pieces = [...document.querySelectorAll('button.ck-cell:not(:disabled)')];
  if (pieces.length) pick(pieces).click();
})()
