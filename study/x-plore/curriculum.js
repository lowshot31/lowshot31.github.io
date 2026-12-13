(() => {
  const shelf = document.getElementById('book');
  const form = shelf.querySelector('.study-search');
  const query = form.elements.study;
  const clear = form.querySelector('button');
  const status = shelf.querySelector('[data-study-results]');
  const empty = shelf.querySelector('[data-study-empty]');
  const normalize = value => value.normalize('NFKC').toLocaleLowerCase('ko-KR');
  const format = new Intl.NumberFormat('ko-KR');
  const groups = [...shelf.querySelectorAll('[data-study-topic]')].map(section => {
    const topic = section.querySelector('.topic-name').textContent;
    const lessons = [...section.querySelectorAll('.topic-lessons > li')].map(row => ({
      row,
      text: normalize([row.querySelector('.topic-lesson-title').textContent, row.querySelector('.topic-lesson-description').textContent, row.dataset.studyKeywords, topic].join(' ')),
    }));
    return {section, lessons, count: section.querySelector('[data-study-count]')};
  });
  let expandedBeforeSearch;

  function readBookQuery() {
    query.value = new URL(location.href).searchParams.get('study') ?? '';
  }

  function renderSearch() {
    const terms = normalize(query.value.trim()).split(/\s+/).filter(Boolean);
    const searching = terms.length > 0;
    if (searching && !expandedBeforeSearch) {
      expandedBeforeSearch = new Set(groups.filter(group => group.section.open).map(group => group.section));
    }

    let visibleTopics = 0;
    let visibleLessons = 0;
    for (const {section, lessons, count} of groups) {
      let total = 0;
      for (const {row, text} of lessons) {
        row.hidden = searching && !terms.every(term => text.includes(term));
        if (!row.hidden) total += 1;
      }
      section.hidden = total === 0;
      if (searching) section.open = total > 0;
      else if (expandedBeforeSearch) section.open = expandedBeforeSearch.has(section);
      if (total) visibleTopics += 1;
      visibleLessons += total;
      count.textContent = `${format.format(total)}편`;
    }
    if (!searching) expandedBeforeSearch = undefined;
    status.textContent = `${visibleTopics}개 주제 · ${format.format(visibleLessons)}편`;
    empty.hidden = visibleLessons !== 0;
    clear.disabled = query.value.length === 0;
  }

  function searchChanged() {
    renderSearch();
    const url = new URL(location.href);
    const value = query.value.trim();
    if (value) url.searchParams.set('study', value);
    else url.searchParams.delete('study');
    url.hash = 'book';
    history.replaceState(history.state, '', url);
  }

  function openLinkedSection() {
    const target = document.getElementById(location.hash.slice(1));
    if (!target?.matches('.study-topic, .reading-path')) return;
    if (target.hidden) {
      query.value = '';
      renderSearch();
      const url = new URL(location.href);
      url.searchParams.delete('study');
      history.replaceState(history.state, '', url);
    }
    target.open = true;
    target.scrollIntoView({block:'start'});
  }

  form.hidden = false;
  readBookQuery();
  renderSearch();
  openLinkedSection();
  query.addEventListener('input', searchChanged);
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('reset', event => {
    event.preventDefault();
    query.value = '';
    query.focus();
    searchChanged();
  });
  addEventListener('hashchange', openLinkedSection);
  addEventListener('popstate', () => {
    readBookQuery();
    renderSearch();
    openLinkedSection();
  });
})();
