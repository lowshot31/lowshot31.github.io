(() => {
  let choice = 'auto';
  try { choice = localStorage.getItem('lowshot-journal-theme') || 'auto'; } catch {}
  if (!['auto','light','dark'].includes(choice)) choice = 'auto';
  const root = document.documentElement;
  root.dataset.theme = choice;
  root.dataset.mode = choice === 'auto' ? (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark':'light') : choice;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',root.dataset.mode === 'dark' ? '#1a191f' : '#f8f6f2');
})();
