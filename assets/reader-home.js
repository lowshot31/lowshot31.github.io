(() => {
  const reader = document.querySelector('.home-reader');
  if (!reader) return;
  const picker = reader.querySelector('.rd-picker');
  const search = reader.querySelector('#reader-find');
  const options = [...reader.querySelectorAll('[data-rd-project]')];
  const dossiers = new Map([...reader.querySelectorAll('[data-dossier]')].map(el=>[el.dataset.dossier,el]));
  const status = reader.querySelector('[data-rd-status]');
  const empty = reader.querySelector('[data-rd-empty]');
  const selectedName = reader.querySelector('[data-rd-selected]');
  const small = matchMedia('(max-width: 760px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const forcedColors = matchMedia('(forced-colors: active)');
  let active = options[0].dataset.rdProject;
  let view = dossiers.get(active).querySelector('[data-rd-view]').dataset.rdView;
  let panelFade;

  function stopPanelFade() {
    panelFade?.cancel();
    panelFade = undefined;
  }
  function hidePanel(panel, hidden) {
    if (hidden && !panel.hidden) {
      for (const video of panel.querySelectorAll('video')) video.pause();
    }
    panel.hidden = hidden;
  }
  function saveSelection() {
    const url = new URL(location.href);
    url.searchParams.set('project',active);
    url.searchParams.set('view',view);
    url.hash = 'projects';
    history.replaceState(history.state,'',url);
  }

  function showView(dossier, nextView, animate) {
    const tablist = dossier.querySelector('[role="tablist"]');
    const buttons = [...tablist.querySelectorAll('[data-rd-view]')];
    const index = Math.max(0, buttons.findIndex(button=>button.dataset.rdView === nextView));
    const canAnimate = animate && buttons[index].dataset.rdView !== view && !reduced.matches && !forcedColors.matches;
    stopPanelFade();
    view = buttons[index].dataset.rdView;
    tablist.toggleAttribute('data-tab-moving', canAnimate);
    tablist.style.setProperty('--rd-active', index);
    for (const [i,button] of buttons.entries()) {
      const selected = i === index;
      button.setAttribute('aria-selected',String(selected));
      button.tabIndex = selected ? 0 : -1;
    }
    for (const panel of dossier.querySelectorAll('[data-rd-pane]')) {
      hidePanel(panel,panel.dataset.rdPane !== view);
      if (!panel.hidden && canAnimate && panel.animate) {
        panelFade = panel.animate([{ opacity:.82 }, { opacity:1 }], { duration:150, easing:'ease-out' });
      }
    }
  }

  function showProject(option, moveFocus) {
    const next = option.dataset.rdProject;
    const current = dossiers.get(next);
    for (const link of options) {
      if (link === option) link.setAttribute('aria-current','true');
      else link.removeAttribute('aria-current');
    }
    for (const [slug,article] of dossiers) hidePanel(article,slug !== next);
    active = next;
    empty.hidden = true;
    const title = current.querySelector('h3');
    selectedName.textContent = title.textContent;
    showView(current, view, false);
    if (moveFocus && small.matches) {
      picker.open = false;
      title.focus({ preventScroll:true });
      const bounds = title.getBoundingClientRect();
      const header = document.querySelector('.folio-nav');
      const clearance = header ? Math.max(0, header.getBoundingClientRect().bottom) + 12 : 0;
      if (bounds.top < clearance || bounds.bottom > innerHeight) title.scrollIntoView({block:'start', behavior:'instant'});
    }
  }

  for (const dossier of dossiers.values()) {
    const tablist = dossier.querySelector('[role="tablist"]');
    const tabs = [...tablist.querySelectorAll('[data-rd-view]')];
    tablist.style.setProperty('--rd-count', tabs.length);
    tablist.style.setProperty('--rd-active', 0);
    tablist.setAttribute('data-tab-indicator','');
    tablist.hidden = false;
    for (const [i,button] of tabs.entries()) {
      const panel = document.getElementById(button.getAttribute('aria-controls'));
      panel.setAttribute('role','tabpanel');
      panel.setAttribute('aria-labelledby',button.id);
      panel.removeAttribute('aria-label');
      panel.tabIndex = 0;
      button.addEventListener('click',()=>{
        if (button.dataset.rdView !== view) showView(dossier, button.dataset.rdView, true);
        saveSelection();
      });
      button.addEventListener('keydown',event=>{
        const targets = { ArrowRight:(i+1)%tabs.length, ArrowLeft:(i+tabs.length-1)%tabs.length, Home:0, End:tabs.length-1 };
        if (!(event.key in targets)) return;
        event.preventDefault();
        const next = tabs[targets[event.key]];
        next.focus();
        showView(dossier, next.dataset.rdView, true);
        saveSelection();
      });
    }
  }
  for (const option of options) {
    option.addEventListener('click',event=>{
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      showProject(option,true);
      saveSelection();
      status.textContent = selectedName.textContent + ' 선택';
    });
  }
  search.closest('label').hidden = false;
  search.addEventListener('input',()=>{
    const tokens = search.value.trim().normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
    const results = options.filter(option=>{
      const row = option.parentElement;
      row.hidden = !tokens.every(t=>row.dataset.readerText.includes(t));
      return !row.hidden;
    });
    if (results.length) {
      const option = results.find(node=>node.dataset.rdProject === active) || results[0];
      const changed = active !== option.dataset.rdProject;
      showProject(option,false);
      if (changed) saveSelection();
    } else {
      stopPanelFade();
      for (const dossier of dossiers.values()) hidePanel(dossier,true);
      empty.hidden = false;
    }
    status.textContent = '검색 결과 ' + results.length + '개';
  });
  function sizePicker() { picker.open = !small.matches; }
  small.addEventListener('change',sizePicker);
  reduced.addEventListener('change',stopPanelFade);
  forcedColors.addEventListener('change',stopPanelFade);
  sizePicker();
  const requested = new URLSearchParams(location.search);
  const initial = options.find(option=>option.dataset.rdProject === requested.get('project'));
  if (initial) {
    view = requested.get('view');
    showProject(initial,false);
  }
})();
