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
