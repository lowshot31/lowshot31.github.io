(() => {
  const root = document.documentElement;
  const media = matchMedia('(prefers-color-scheme:dark)');
  const selects = [...document.querySelectorAll('[data-theme-select]')];
  function apply(value) {
    root.setAttribute('data-theme-changing','');
    const choice = ['auto','light','dark'].includes(value) ? value : 'dark';
    root.dataset.theme = choice;
    root.dataset.mode = choice === 'auto' ? (media.matches ? 'dark':'light') : choice;
    for (const select of selects) select.value = choice;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',root.dataset.mode === 'dark' ? '#101820':'#edf3f7');
    void root.offsetHeight;
    requestAnimationFrame(()=>requestAnimationFrame(()=>root.removeAttribute('data-theme-changing')));
  }
  apply(root.dataset.theme);
  for (const select of selects) {
    select.closest('label')?.removeAttribute('hidden');
    select.addEventListener('change', () => {
      apply(select.value);
      try { localStorage.setItem('lowshot-journal-theme', select.value); } catch {}
    });
  }
  media.addEventListener('change', () => { if (root.dataset.theme === 'auto') apply('auto'); });
  addEventListener('storage', e => { if (e.key === 'lowshot-journal-theme' || e.key === null) apply(e.newValue); });
})();
