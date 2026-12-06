const noMotion = matchMedia('(prefers-reduced-motion:reduce)');
const cover = document.querySelector('.feature-cover');
if (cover) {
  const slides = [...cover.querySelectorAll('[data-slide]')];
  const controls = cover.querySelector('.lead-controls');
  const counter = controls.querySelector('output');
  let current = 0;
  controls.hidden = false;
  for (const button of controls.querySelectorAll('button')) {
    button.addEventListener('click', () => {
      slides[current].hidden = true;
      current = (current + Number(button.dataset.dir) + slides.length) % slides.length;
      const next = slides[current];
      next.hidden = false;
      if (!noMotion.matches && next.animate) next.animate([{opacity:.45,transform:'scale(1.025)'},{opacity:1,transform:'scale(1)'}],{duration:320,easing:'ease-out'});
      const count = String(current + 1).padStart(2,'0') + ' / ' + String(slides.length).padStart(2,'0');
      counter.textContent = count;
      counter.setAttribute('aria-label', next.querySelector('strong').textContent + ' ' + count);
    });
  }
}
const search = document.querySelector('.index-search');
if (search) {
  const input = search.querySelector('input');
  const entries = [...document.querySelectorAll('.index-entry')];
  const status = document.querySelector('.index-result');
  const empty = document.querySelector('.no-results');
  search.hidden = false;
  input.addEventListener('input', () => {
    const tokens = input.value.trim().normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
    let count = 0;
    for (const row of entries) {
      row.hidden = !tokens.every(token => row.dataset.search.normalize('NFKC').includes(token));
      if (!row.hidden) count++;
    }
    status.textContent = '프로젝트 ' + count + '개';
    empty.hidden = count !== 0;
  });
}
if ('IntersectionObserver' in window && Element.prototype.animate) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      reveal.unobserve(entry.target);
      if (!noMotion.matches) entry.target.animate([{opacity:.66, transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}], {duration:390,easing:'cubic-bezier(.18,.7,.3,1)'});
    }
  }, {threshold:.13});
  document.querySelectorAll('.index-entry,.project-flow,.case-section,.secondary-notes li').forEach(el => reveal.observe(el));
}
