// 넣을 수 있는 줄 가운데 하나를 무작위로 누른다
(() => {
  const cols = [...document.querySelectorAll('.sm-col:not(:disabled)')];
  if (cols.length) cols[Math.floor(Math.random() * cols.length)].click();
})()
