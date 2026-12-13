(() => {
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const animations=[];
 if(!reduced.matches){
  const parts=[...document.querySelectorAll('.intro-title>.eyebrow,.intro h1,.intro-title>p:not(.eyebrow),.intro-actions')];
  parts.forEach((el,i)=>{if(el.animate)animations.push(el.animate([{opacity:0,transform:'translateY(12px)',filter:'blur(4px)'},{opacity:1,transform:'none',filter:'blur(0px)'}],{duration:300,delay:i*100,easing:'ease-out',fill:'backwards'}));});
 }
 reduced.addEventListener('change',()=>{if(reduced.matches)animations.forEach(a=>a.cancel());});
 // The highlight follows actual pointer position, without continuous render loops.
 if(matchMedia('(hover:hover) and (pointer:fine)').matches){
  document.querySelectorAll('.mast.glass').forEach(el=>{let frame;el.addEventListener('pointermove',event=>{if(reduced.matches)return;cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const r=el.getBoundingClientRect();el.style.setProperty('--light-x',((event.clientX-r.left)/r.width*100)+'%');});});el.addEventListener('pointerleave',()=>{cancelAnimationFrame(frame);el.style.removeProperty('--light-x');});});
  for (const control of document.querySelectorAll('[data-liquid]')) {
   let frame;
   const resetHighlight = () => {
    cancelAnimationFrame(frame);
    control.style.removeProperty('--liquid-light-x');
   };
   control.addEventListener('pointermove', event => {
    if (reduced.matches || event.pointerType !== 'mouse') return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
     const bounds = control.getBoundingClientRect();
     if (bounds.width) control.style.setProperty('--liquid-light-x', `${(event.clientX - bounds.left) / bounds.width * 100}%`);
    });
   }, {passive:true});
   control.addEventListener('pointerleave', resetHighlight);
   reduced.addEventListener('change', resetHighlight);
  }
 }
})();

(() => {
 const cover = document.querySelector('.journal-home .journal-cover');
 if (!cover) return;

 const band = document.querySelector('.journal-index-band');
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 const targets = document.querySelectorAll('[data-home-reveal], .home-reader .rd-top, .secondary-notes li');
 const active = new Map();
 const clamp = value => Math.max(0, Math.min(1, value));
 let frame = 0;
 let lastCover;
 let lastBand;

 function update() {
  frame = 0;
  // Measure the stationary section, while moving only its artwork and copy.
  const bounds = cover.getBoundingClientRect();
  const coverTravel = clamp(-bounds.top / Math.min(440, bounds.height * .7)).toFixed(3);
  const bandTravel = (1 - 2 * clamp((innerHeight * .95 - bounds.bottom) / (innerHeight * .65))).toFixed(3);
  if (coverTravel !== lastCover) cover.style.setProperty('--cover-travel', coverTravel);
  if (bandTravel !== lastBand) band.style.setProperty('--index-travel', bandTravel);
  lastCover = coverTravel;
  lastBand = bandTravel;
 }

 function queue() {
  if (!reduced.matches && !frame) frame = requestAnimationFrame(update);
 }

 if ('IntersectionObserver' in window && Element.prototype.animate) {
  const observer = new IntersectionObserver(entries => {
   const entering = entries.filter(entry => entry.isIntersecting);
   entering.forEach(({ target }, index) => {
    observer.unobserve(target);
    if (reduced.matches || target.matches(':focus-within')) return;
    const image = target.dataset.homeReveal === 'image';
    const animation = target.animate([
     { opacity: image ? .38 : .48, transform: image ? 'translateY(37px) scale(.97)' : 'translateY(26px)' },
     { opacity: 1, transform: 'none' }
    ], { duration: image ? 720 : 540, delay: Math.min(index, 3) * 85, easing: 'cubic-bezier(.2,.65,.28,1)', fill: 'backwards' });
    active.set(target, animation);
    animation.onfinish = animation.oncancel = () => active.delete(target);
   });
  }, { rootMargin: '0px 0px -8% 0px' });
  targets.forEach(target => observer.observe(target));
  document.addEventListener('focusin', event => {
   for (const [target, animation] of active) if (target.contains(event.target)) animation.cancel();
  });
 }

 addEventListener('scroll', queue, { passive: true });
 addEventListener('resize', queue);
 addEventListener('pageshow', queue);
 reduced.addEventListener('change', () => {
  if (reduced.matches) {
   cancelAnimationFrame(frame);
   frame = 0;
   for (const animation of active.values()) animation.cancel();
  } else {
   queue();
  }
 });
 queue();
})();
