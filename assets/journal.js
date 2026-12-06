const filters = document.querySelector('.j-filters');
if (filters) {
  const rows = [...document.querySelectorAll('.j-list > li')];
  const buttons = [...filters.querySelectorAll('button')];
  const result = document.getElementById('j-results');
  filters.hidden = false;
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const topic = button.dataset.filter;
      for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
      for (const row of rows) row.hidden = topic !== '전체' && row.dataset.topic !== topic;
      result.textContent = topic + ' 주제 글 ' + rows.filter(row => !row.hidden).length + '편';
    });
  }
}
