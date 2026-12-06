(() => {
 const status=document.getElementById('copy-status');
 const announce=text=>{status.textContent='';requestAnimationFrame(()=>{status.textContent=text;});};
 for(const block of document.querySelectorAll('.code-block')){
  const pre=block.querySelector('pre'),button=block.querySelector('button');pre.tabIndex=0;button.hidden=false;
  button.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(pre.textContent);button.textContent='복사했어요';announce('코드를 복사했습니다.');setTimeout(()=>{button.textContent='코드 복사';},1600);}catch{announce('복사 권한이 없습니다. 코드 영역에서 직접 선택해 복사하세요.');pre.focus();}});
 }
 const input=document.querySelector('[data-book-complete]');
 if(input){const key='lowshot-xplore-v1';try{const data=JSON.parse(localStorage.getItem(key)||'{}');input.checked=Array.isArray(data.done)&&data.done.includes(input.dataset.bookComplete);}catch{}
  let committed=input.checked;
  input.closest('label').hidden=false;input.addEventListener('change',()=>{try{const data=JSON.parse(localStorage.getItem(key)||'{}');const done=new Set(Array.isArray(data.done)?data.done:[]);input.checked?done.add(input.dataset.bookComplete):done.delete(input.dataset.bookComplete);localStorage.setItem(key,JSON.stringify({done:[...done],saved:Array.isArray(data.saved)?data.saved:[]}));committed=input.checked;announce(input.checked?'이 단계를 완료로 기록했습니다.':'완료 표시를 해제했습니다.');}catch{input.checked=committed;announce('이 브라우저에서는 진도를 저장할 수 없습니다. 이전 표시를 유지합니다.');}});
 }
 const links=[...document.querySelectorAll('.book-toc nav a')];
 if('IntersectionObserver' in window){const visible=new Set();const headings=[...document.querySelectorAll('.book-prose h2')];const watcher=new IntersectionObserver(entries=>{for(const e of entries)e.isIntersecting?visible.add(e.target):visible.delete(e.target);const active=headings.find(h=>visible.has(h));for(const a of links){if(active&&a.hash==='#'+active.id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');}},{rootMargin:'-110px 0px -55% 0px'});headings.forEach(h=>watcher.observe(h));}
})();
