(() => {
  'use strict';
  const meta=JSON.parse(document.getElementById('catalog-meta').textContent);
  const storageKey='lowshot-xplore-v1';
  const rows=[...document.querySelectorAll('[data-resource]')];
  const ids=new Set(rows.map(r=>r.dataset.resource));
  const stageIds=new Set(meta.stages.map(s=>s.id));
  const categories=new Map(meta.categories.map(c=>[c.id,c]));
  let state={done:[],saved:[]};
  let storageAvailable=true;
  try { const data=JSON.parse(localStorage.getItem(storageKey)||'{}');state={done:Array.isArray(data?.done)?data.done.filter(x=>stageIds.has(x)):[],saved:Array.isArray(data?.saved)?data.saved.filter(x=>ids.has(x)):[]};localStorage.setItem(storageKey,JSON.stringify(state)); } catch {storageAvailable=false;}
  const note=document.getElementById('storage-note');
  function storageMessage(){note.textContent=storageAvailable?'진도와 담은 자료는 이 브라우저에 저장됩니다. 기기 간 동기화는 되지 않으니 기록을 내보내 보관하세요.':'브라우저 저장소를 사용할 수 없어 이번 방문 동안만 기록됩니다. 나가기 전에 기록을 내보내세요.';}
  storageMessage();
  function persist(){try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{storageAvailable=false;storageMessage();}}
  const completed=[...document.querySelectorAll('[data-complete]')];
  function progress(){const done=new Set(state.done);document.getElementById('progress').value=done.size;document.getElementById('progress-label').textContent=`완료한 단계 ${done.size} / ${stageIds.size}`;for(const input of completed)input.checked=done.has(input.dataset.complete);for(const node of document.querySelectorAll('[data-stage]'))node.dataset.done=String(done.has(node.dataset.stage));const next=meta.stages.find(s=>!done.has(s.id));const resume=document.getElementById('continue');resume.href=next?'./'+next.id+'/':'#branches';resume.textContent=next?`${next.title} 이어서 보기`:'완료! 심화 경로 고르기';}
  completed.forEach(input=>{input.closest('label').hidden=false;input.addEventListener('change',()=>{state.done=state.done.filter(id=>id!==input.dataset.complete);if(input.checked)state.done.push(input.dataset.complete);persist();progress();});});
  document.querySelector('.journey-bar').hidden=false;progress();
  function revealStage(hash,focus=false){const id=hash.replace(/^#/,'');if(!stageIds.has(id))return;const detail=document.getElementById(id);detail.open=true;for(const a of document.querySelectorAll('[data-stage]')){if(a.dataset.stage===id)a.setAttribute('aria-current','step');else a.removeAttribute('aria-current');}if(focus)detail.querySelector('summary').focus({preventScroll:true});}
  document.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener('click',()=>revealStage(a.hash,true)));
  addEventListener('hashchange',()=>revealStage(location.hash));revealStage(location.hash||'#foundation');
  const search=document.getElementById('search'),group=document.getElementById('group'),category=document.getElementById('category'),savedOnly=document.getElementById('saved-only');
  let page=1;const pageSize=18;
  const records=rows.map(row=>{const cats=row.dataset.categories.split(' ').map(id=>categories.get(id));return {row,id:row.dataset.resource,cats,haystack:(row.dataset.resource+' '+row.textContent+' '+cats.map(c=>c.name+' '+c.ko+' '+c.group).join(' ')).normalize('NFKC').toLocaleLowerCase()};});
  function fromURL(){const p=new URLSearchParams(location.search);search.value=p.get('q')||'';group.value=p.get('group')||'';category.value=p.get('category')||'';savedOnly.checked=p.get('saved')==='1';page=Math.max(1,parseInt(p.get('page'),10)||1);}
  function toURL(){const url=new URL(location.href);const pairs={q:search.value.trim(),group:group.value,category:category.value,saved:savedOnly.checked?'1':'',page:page>1?String(page):''};for(const [key,value]of Object.entries(pairs)){if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);}history.replaceState(null,'',url);}
  function render(sync=true){const terms=search.value.normalize('NFKC').toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);const saved=new Set(state.saved);const matches=records.filter(r=>terms.every(t=>r.haystack.includes(t))&&(!group.value||r.cats.some(c=>c.group===group.value))&&(!category.value||r.cats.some(c=>c.id===category.value))&&(!savedOnly.checked||saved.has(r.id)));const pages=Math.max(1,Math.ceil(matches.length/pageSize));page=Math.min(page,pages);rows.forEach(r=>r.hidden=true);matches.slice((page-1)*pageSize,page*pageSize).forEach(r=>r.row.hidden=false);document.getElementById('empty').hidden=matches.length>0;document.getElementById('result-count').textContent=`${matches.length.toLocaleString('ko-KR')}개 자료 / 담은 자료 ${saved.size}개`;document.getElementById('page-label').textContent=`${page} / ${pages}`;document.getElementById('prev').disabled=page===1;document.getElementById('next').disabled=page===pages;document.querySelector('.pagination').hidden=matches.length===0;if(sync)toURL();}
  const saveButtons=[...document.querySelectorAll('[data-save]')];
  function syncSaves(){const saved=new Set(state.saved);for(const button of saveButtons){const yes=saved.has(button.dataset.save);button.setAttribute('aria-pressed',String(yes));button.querySelector('span').textContent=yes?'담았음':'담기';}}
  for(const button of saveButtons){button.hidden=false;button.addEventListener('click',()=>{const id=button.dataset.save;state.saved=state.saved.includes(id)?state.saved.filter(x=>x!==id):[...state.saved,id];persist();syncSaves();render();if(savedOnly.checked)document.getElementById('result-count').focus();});}
  document.getElementById('result-count').tabIndex=-1;
  document.getElementById('filters').hidden=false;fromURL();syncSaves();render(false);
  search.addEventListener('input',()=>{page=1;render();});[group,category,savedOnly].forEach(el=>el.addEventListener('change',()=>{page=1;render();}));
  document.getElementById('filters').addEventListener('submit',event=>event.preventDefault());
  document.getElementById('filters').addEventListener('reset',()=>setTimeout(()=>{page=1;render();},0));
  for(const [id,delta]of [['prev',-1],['next',1]])document.getElementById(id).addEventListener('click',()=>{page+=delta;render();document.getElementById('result-count').scrollIntoView({block:'center'});document.getElementById('result-count').focus({preventScroll:true});});
  addEventListener('popstate',()=>{fromURL();render(false);});
  document.querySelectorAll('.category-grid a').forEach(a=>a.addEventListener('click',event=>{event.preventDefault();search.value='';group.value='';savedOnly.checked=false;category.value=new URL(a.href).searchParams.get('category');page=1;render();document.getElementById('library').scrollIntoView();search.focus({preventScroll:true});}));
  document.getElementById('export').addEventListener('click',()=>{const saved=new Set(state.saved);const text=['# X-Plore 학습 기록','','출처: https://lowshot31.github.io/study/x-plore/','원본: https://github.com/lvy010/X-Plore','기준 리비전: d45d18d05ac57df4050e87bbc1f5eeeb227c27c8','','## 단계별 진도',...meta.stages.map(s=>`- [${state.done.includes(s.id)?'x':' '}] ${s.title}`),'','## 담은 자료',...records.filter(r=>saved.has(r.id)).map(r=>{const a=r.row.querySelector('a');return `- ${r.row.querySelector('.resource-title').textContent}\n  ${a.href}`;}),''].join('\n');const url=URL.createObjectURL(new Blob([text],{type:'text/markdown;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='xplore-study-record.md';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
})();
