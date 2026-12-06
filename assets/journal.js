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
  document.querySelectorAll('.index-entry,.case-section,.secondary-notes li').forEach(el => reveal.observe(el));
}
const plates = document.querySelectorAll('.diagram-plate');
if (plates.length && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        observer.unobserve(entry.target);
      }
    }
  }, {threshold:.25});
  plates.forEach(plate => observer.observe(plate));
}
const article = document.querySelector('.case-page article');
const architecture = document.querySelector('.arch-figure');
if (architecture) {
  const routes = [...architecture.querySelectorAll('li[data-route]')];
  const wires = [...architecture.querySelectorAll('[data-wire]')];
  const nodes = [...architecture.querySelectorAll('[data-node]')];
  let selection;
  function selectRoute(route) {
    selection = route;
    for (const item of routes) {
      item.querySelector('button').setAttribute('aria-pressed',String(item === route));
    }
    for (const wire of wires) {
      const selected = wire.dataset.wire === route?.dataset.route;
      wire.classList.toggle('is-selected',selected);
      wire.classList.toggle('is-dimmed',Boolean(route) && !selected);
    }
    for (const node of nodes) {
      node.classList.toggle('is-endpoint',node.dataset.node === route?.dataset.from || node.dataset.node === route?.dataset.to);
    }
  }
  for (const route of routes) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-pressed','false');
    button.append(...route.childNodes);
    route.append(button);
    button.addEventListener('click',()=>selectRoute(selection === route ? null : route));
    button.addEventListener('keydown',event=>{if (event.key === 'Escape') selectRoute(null);});
  }
}
if (article) {
  const line = article.querySelector('.reading-line');
  const chapters = [...article.querySelectorAll('.case-toc a')].map(link => ({
    link, section: document.getElementById(link.hash.slice(1))
  }));
  let scheduled = false;
  let current = null;
  function updateReadingPosition() {
    scheduled = false;
    const end = article.getBoundingClientRect().bottom + scrollY - innerHeight;
    const progress = end > 0 ? Math.min(1,Math.max(0,scrollY/end)) : 1;
    line.style.transform = 'scaleX(' + progress + ')';
    const boundary = Math.max(86,innerHeight*.28);
    const active = chapters.filter(({section})=>section.getBoundingClientRect().top <= boundary).at(-1)?.link;
    if (current !== active) {
      current?.removeAttribute('aria-current');
      active?.setAttribute('aria-current','location');
      current = active;
    }
  }
  function queueReadingPosition() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(updateReadingPosition);
  }
  line.hidden = false;
  updateReadingPosition();
  addEventListener('scroll',queueReadingPosition,{passive:true});
  addEventListener('resize',queueReadingPosition);
  addEventListener('pageshow',queueReadingPosition);
  if ('ResizeObserver' in window) new ResizeObserver(queueReadingPosition).observe(article);
}
const zoomLinks = document.querySelectorAll('.zoom-image');
if (zoomLinks.length && typeof HTMLDialogElement !== 'undefined' && HTMLDialogElement.prototype.showModal) {
  const dialog = document.createElement('dialog');
  dialog.className = 'media-dialog';
  dialog.setAttribute('aria-labelledby','media-title');
  const heading = document.createElement('header');
  const title = document.createElement('span');
  title.id = 'media-title';
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '닫기';
  const image = document.createElement('img');
  heading.append(title,close);
  dialog.append(heading,image);
  document.body.append(dialog);
  let opener;
  for (const link of zoomLinks) {
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click',event => {
      if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey || event.button !== 0) return;
      event.preventDefault();
      opener = link;
      title.textContent = link.closest('figure').querySelector('figcaption span').textContent;
      image.src = link.href;
      image.alt = link.querySelector('img').alt;
      dialog.showModal();
      close.focus();
    });
  }
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event => {
    if (event.target === dialog) {
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    }
  });
  dialog.addEventListener('close',()=>opener?.focus({preventScroll:true}));
}
