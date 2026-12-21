// 둘 수 있는 칸 가운데 하나를 무작위로 누른다
(() => {
  const cells = [...document.querySelectorAll('.rv-cell:not(:disabled)')];
  if (cells.length) cells[Math.floor(Math.random() * cells.length)].click();
})()
