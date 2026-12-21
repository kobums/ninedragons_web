// 숫자 세 개를 무작위로 고른 뒤 주 버튼(정하기, 추리하기)을 누른다
(() => {
  const submit = document.querySelector('.nb-submit-button');
  if (!submit) return;
  if (!submit.disabled) return submit.click();
  const keys = [...document.querySelectorAll('.nb-key:not(:disabled)')];
  if (keys.length) return keys[Math.floor(Math.random() * keys.length)].click();
  // 세 칸이 찼는데 버튼이 꺼져 있으면 이미 한 추리다. 한 칸 지우고 다시 고른다
  if (/이미/.test(submit.textContent || '')) document.querySelector('.nb-erase-button')?.click();
})()
