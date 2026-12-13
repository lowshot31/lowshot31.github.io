import {readdir,readFile,writeFile,mkdir} from 'node:fs/promises';
import {Marked} from 'marked';
import {bundledLanguages,createHighlighter} from 'shiki';
import {parse as parseYaml} from 'yaml';
const root=new URL('../',import.meta.url);
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const studyHeadingId=text=>text.replace(/<[^>]+>/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'');
export async function studyEntries(){
 const dir=new URL('content/study/',root),files=[];
 async function collect(prefix=''){
  for(const item of await readdir(new URL(prefix,dir),{withFileTypes:true})){
   const relative=prefix+item.name+(item.isDirectory()?'/':'');
   if(item.isDirectory())await collect(relative);else if(item.isFile()&&item.name.endsWith('.md'))files.push(relative);
  }
 }
 await collect();
 const entries=[];
 for(const file of files){
  const raw=await readFile(new URL(file,dir),'utf8');
  const front=raw.match(/^---\r?\n([\s\S]+?)\r?\n---(?:\r?\n|$)/);
  if(!front)throw Error('Missing frontmatter '+file);
  let meta;
  try { meta=parseYaml(front[1],{maxAliasCount:0}); }
  catch(error) { throw Error(`Invalid YAML in ${file}: ${error.message}`,{cause:error}); }
  if(meta?.publish!==true)continue;
  if(typeof meta.stage!=='string'||!/^[a-z0-9-]+$/.test(meta.stage))throw Error('Invalid stage '+file);
  for(const key of ['title','description']){
   if(typeof meta[key]!=='string'||!meta[key].trim())throw Error(`Invalid ${key} in ${file}`);
  }
  if(!Number.isFinite(Number(meta.order)))throw Error('Invalid order '+file);
  entries.push({kind:'한국어 학습 본문',...meta,file,raw,body:raw.slice(front[0].length),order:Number(meta.order)});
 }
 if(new Set(entries.map(e=>e.stage)).size!==entries.length){const seen=new Set();throw Error('Duplicate published stage: '+entries.filter(e=>seen.has(e.stage)||!seen.add(e.stage)).map(e=>e.stage+' ('+e.file+')').join(', '));}
 return entries.sort((a,b)=>a.order-b.order||a.file.localeCompare(b.file,'en'));
}
export function bookShelf(entries){return `<section class="book-shelf wrap" id="book" aria-labelledby="book-title"><div class="section-top"><div><p class="eyebrow">블로그에서 바로 읽는 학습 본문</p><h2 id="book-title">링크를 넘어,<br>직접 이해하는 공부.</h2><p>저장소 분석과 한국어 해설, 실행 예제까지. 한 글씩 읽고 실습하세요.</p></div><span class="quiet">${entries.length}편의 학습 글</span></div><ol class="book-index">${entries.map((x,i)=>`<li><a href="./${x.stage}/"><span class="book-order">${String(i+1).padStart(2,'0')}</span><div><small>${esc(x.kind)}</small><h3>${esc(x.title)}</h3><p>${esc(x.description)}</p></div><span aria-hidden="true">↗</span></a></li>`).join('')}</ol></section>`;}
export async function buildStudyBook(){
 const entries=await studyEntries();
 const stageByFile=new Map(entries.map(entry=>[entry.file,entry.stage]));
 const articleRoot=new URL('https://lowshot31.github.io/content/study/');
 const languageId=lang=>lang?.trim().split(/\s+/,1)[0].toLowerCase()||'text';
 const languages=new Set();
 for(const entry of entries){
  for(const fence of entry.body.matchAll(/^\s{0,3}(?:`{3,}|~{3,})([^\r\n]*)/gm)){
   const id=languageId(fence[1]);
   if(Object.hasOwn(bundledLanguages,id))languages.add(id);
  }
 }
 const highlighter=await createHighlighter({themes:['github-dark','github-light'],langs:[...languages]});
 for(const [i,entry]of entries.entries()){
  const headings=[],seen=new Map();
  const sourcePath=new URL(entry.file,articleRoot);
  const parser=new Marked({gfm:true,breaks:false,renderer:{
   html({text}){
    // Existing study notes use plain disclosure tags for exercises and citations.
    const parts=text.split(/(<\/?(?:details|summary)>)/g);
    return parts.map((part,index)=>index%2===0?esc(part):part).join('');
   },
   heading({tokens,depth}){const text=this.parser.parseInline(tokens);if(depth===1)return '';const slug=studyHeadingId(text);const count=seen.get(slug)||0;seen.set(slug,count+1);const id=slug+(count?'-'+count:'');headings.push({depth,id,text});return `<h${depth} id="${id}">${text}</h${depth}>`;},
   code({text,lang}){const language=languageId(lang);return `<div class="code-block"><div class="code-toolbar"><span>${esc(language)}</span><button class="copy-code" type="button" hidden>코드 복사</button></div>${highlighter.codeToHtml(text,{lang:languages.has(language)?language:'text',themes:{light:'github-light',dark:'github-dark'}})}</div>`;},
   link({href,title,tokens}){
    const label=this.parser.parseInline(tokens);
    let safe;
    try{safe=new URL(href,sourcePath);}catch{return label;}
    if(!['https:','http:'].includes(safe.protocol))return label;
    if(!/^(?:[a-z][\w+.-]*:|\/)/i.test(href)&&/\.md$/i.test(safe.pathname)&&!href.startsWith('#')){
     const file=safe.pathname.startsWith(articleRoot.pathname)&&safe.origin===articleRoot.origin
      ?decodeURIComponent(safe.pathname.slice(articleRoot.pathname.length)):null;
     const stage=stageByFile.get(file);
     if(!stage)throw Error(`Unpublished study link ${href} in ${entry.file}`);
     const anchor=safe.hash?`#${studyHeadingId(decodeURIComponent(safe.hash.slice(1)))}`:'';
     href=`../${stage}/${safe.search}${anchor}`;
    }
    return `<a href="${esc(href)}"${title?` title="${esc(title)}"`:''}>${label}</a>`;
   }
  }});
  const body=parser.parse(entry.body);const next=entries[i+1];
  const html=`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(entry.title)} | X-Plore 학습실</title><meta name="description" content="${esc(entry.description)}"><link rel="canonical" href="https://lowshot31.github.io/study/x-plore/${entry.stage}/"><script src="../../../assets/theme-init.js"></script><link rel="stylesheet" href="../xplore.css"><link rel="stylesheet" href="../xplore-lab.css"><link rel="stylesheet" href="../book.css"><link rel="stylesheet" href="../../../assets/journal-motion.css"><script defer src="../../../assets/theme.js"></script><script defer src="../book.js"></script><script defer src="../../../assets/journal-motion.js"></script></head><body class="book-page"><a class="skip" href="#main">본문으로 건너뛰기</a><header class="mast glass"><a class="brand" href="../"><span class="atlas-mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M12 2v20M2 12h20M5 5l14 14M5 19L19 5"/></svg></span>X-Plore <span>학습실</span></a><nav aria-label="학습 탐색"><a href="../#book">전체 본문</a><a href="../#roadmap">로드맵</a><a href="../#library">자료 색인</a></nav><label class="theme-picker" hidden><span class="sr-only">화면 테마</span><select data-theme-select aria-label="화면 테마"><option value="auto">시스템</option><option value="light">라이트</option><option value="dark">다크</option></select></label></header><div class="reading-progress" aria-hidden="true"></div><main id="main" class="book-layout wrap"><article class="book-article"><header class="book-cover"><p class="eyebrow">${esc(entry.kind)}</p><h1>${esc(entry.title)}</h1><p>${esc(entry.description)}</p><div class="book-meta"><span>한국어 학습 본문</span><a href="../">X-Plore 로드맵</a></div></header><div class="book-prose">${body}</div>${entry.order>0&&entry.order<9?`<label class="complete-control" hidden><input type="checkbox" data-book-complete="${entry.stage}"><span>이 단계의 완료 기준을 확인했어요</span></label>`:''}<nav class="book-next" aria-label="이어서 읽기">${i?`<a href="../${entries[i-1].stage}/">← 이전 글<span>${esc(entries[i-1].title)}</span></a>`:''}${next?`<a href="../${next.stage}/">다음 글 →<span>${esc(next.title)}</span></a>`:`<a href="../#book">전체 학습 글로 돌아가기</a>`}</nav></article><aside class="book-toc"><details open><summary>이 글의 목차</summary><nav aria-label="본문 목차">${headings.filter(x=>x.depth===2).map(x=>`<a href="#${x.id}">${x.text}</a>`).join('')}</nav></details><a class="toc-home" href="../#book">전체 ${entries.length}편 보기 ↗</a></aside></main><div class="sr-only" role="status" id="copy-status"></div><footer class="wrap"><a class="brand" href="../../../">lowshot Journal</a><a href="../">학습실로 돌아가기</a></footer></body></html>`;
  const dir=new URL('study/x-plore/'+entry.stage+'/',root);await mkdir(dir,{recursive:true});await writeFile(new URL('index.html',dir),html);
 }
 highlighter.dispose();console.log('Study book: '+entries.length+' Korean articles built from Markdown');return entries;
}
