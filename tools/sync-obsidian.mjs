import {readFileSync,writeFileSync,mkdirSync,existsSync,realpathSync,lstatSync} from 'node:fs';
import {resolve,dirname,relative,isAbsolute,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {studyEntries} from '../_journal/study-book.mjs';
const root=realpathSync(resolve(dirname(fileURLToPath(import.meta.url)),'..'));
const inside=(base,path)=>{const r=relative(base,path);return r!=='..'&&!r.startsWith('..'+sep)&&!isAbsolute(r);};
function safe(base,path){
 const p=resolve(base,path);if(!inside(base,p))throw Error('Path outside allowed root');
 // A new file can still traverse an existing directory junction or symlink.
 // lstat also finds dangling links, for which realpath deliberately fails closed.
 let ancestor=p;while(!lstatSync(ancestor,{throwIfNoEntry:false})){
  const parent=dirname(ancestor);if(parent===ancestor)throw Error('No existing path ancestor');ancestor=parent;
 }
 let real;try{real=realpathSync(ancestor);}catch{throw Error('Unresolved linked target: '+ancestor);}
 if(!inside(realpathSync(base),real))throw Error('Linked target outside root');
 return p;
}
function publicationMetadata(raw){
 const front=raw.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
 if(!front)throw Error('Missing publication frontmatter');
 const result={};for(const line of front[1].split(/\r?\n/)){
  const m=line.match(/^(stage|publish):[ \t]*(.*)$/);if(!m)continue;
  if(Object.hasOwn(result,m[1]))throw Error('Duplicate publication metadata: '+m[1]);result[m[1]]=m[2].trim();
 }
 if(result.publish!=='true'||!result.stage||!/^[a-z0-9-]+$/.test(result.stage))throw Error('Invalid publication metadata');
 return result;
}
const [mode,...args]=process.argv.slice(2),value=args.find(x=>x.startsWith('--vault='))?.slice(8);
const studyOnly=args.includes('--study-only');
if(!value||!['sync-in','sync-out'].includes(mode))throw Error('Use sync-in|sync-out --vault=<existing Obsidian vault>');
const vault=realpathSync(value);if(!existsSync(resolve(vault,'.obsidian')))throw Error('Destination is not an Obsidian vault');
const cache=safe(root,'.pipeline');mkdirSync(cache,{recursive:true});
const statePath=safe(cache,'obsidian-sync.json');
const state=existsSync(statePath)?JSON.parse(readFileSync(statePath,'utf8')):{vault,entries:{}};
if(state.vault!==vault)throw Error('This checkout is already bound to a different vault');
const hash=s=>createHash('sha256').update(s).digest('hex');
const get=p=>existsSync(p)?readFileSync(p,'utf8'):null;
const staged=[];const queue=(path,body)=>{const previous=get(path);if(previous!==body){if(staged.some(x=>x.path===path))throw Error('Duplicate sync destination: '+path);staged.push({path,body,previous,base:inside(vault,path)?vault:root});}};
function stageOut(entry){
 const path=safe(vault,entry.target),current=get(path),old=state.entries[entry.target];
 if(current!==null&&current!==entry.body&&(!old||hash(current)!==old.vaultHash))throw Error('Vault edit conflict; preserved: '+entry.target);
 queue(path,entry.body);state.entries[entry.target]={kind:entry.kind,source:entry.source,workspaceHash:hash(entry.body),vaultHash:hash(entry.body)};
}
const entries=await studyEntries();
const map=entries.map(e=>({kind:'study',source:'content/study/'+e.file,target:'01. Projects/X-Plore/'+e.file,body:e.raw}));
if(mode==='sync-out'){
 let archive;
 if(!studyOnly){
  const exportRoot=safe(cache,'obsidian');
  if(!existsSync(exportRoot))throw Error('Run web-pipeline.mjs export first');
  const manifestPath=safe(exportRoot,'manifest.json');
  if(!existsSync(manifestPath))throw Error('Run web-pipeline.mjs export first');
  archive=JSON.parse(readFileSync(manifestPath,'utf8'));
  for(const p of [...archive.projects,{path:archive.hubPath}])map.push({kind:'snapshot',source:'.pipeline/obsidian/'+p.path,target:p.path,body:readFileSync(safe(exportRoot,p.path),'utf8')});
  map.push({kind:'guide',source:'docs/web-pipeline.md',target:'Wiki/웹 제작 파이프라인.md',body:readFileSync(safe(root,'docs/web-pipeline.md'),'utf8')});
 }
 const noteLink=e=>`- [[01. Projects/X-Plore/${e.file.replace(/\.md$/,'')}|${e.title}]]`;
 const deepRoutes=entries.filter(e=>e.stage.startsWith('branch-'));
 const deepSection=deepRoutes.length?'## 심화 학습 경로\n\n'+deepRoutes.map(noteLink).join('\n')+'\n\n':'';
 const links=entries.filter(e=>!e.stage.startsWith('branch-')).map(noteLink).join('\n');
 const route=entries.filter(e=>Number(e.order)>0&&Number(e.order)<9);
 const roadmap='```mermaid\nflowchart TD\n'+route.map((e,i)=>'  s'+i+'["'+e.title.replaceAll('"','&quot;')+'"]').join('\n')+'\n'+route.slice(1).map((_,i)=>'  s'+i+' --> s'+(i+1)).join('\n')+'\n```\n\n';
 const hub='---\ntags: [x-plore, moc, study]\ncreated: 2026-12-06\ncssclasses: [blog-reader]\n---\n\n# X-Plore 학습실\n\n> 웹과 같은 한국어 본문을 읽고 수정하는 공부 노트.\n\n## 학습 로드맵\n\n'+roadmap+deepSection+'## 본문 읽기\n\n'+links+'\n\n## 작성과 게시\n\n[[Wiki/웹 제작 파이프라인|웹 제작 파이프라인]] · [[01. Projects/프로젝트 블로그 MOC|기존 프로젝트 13개]]\n\n이 폴더의 학습 글은 명시적 sync-in과 build 명령으로 블로그에 반영합니다. 자동 게시되지 않습니다.\n';
 map.push({kind:'generated',source:'generated:xplore-hub',target:'01. Projects/X-Plore/X-Plore MOC.md',body:hub});
 for(const entry of map)stageOut(entry);
 // Append only concise links to existing MOCs; preserve all existing content.
 if(archive){
  for(const p of archive.projects.filter(x=>x.moc)){const path=safe(vault,p.moc),current=get(path);if(current===null)continue;const link='[['+p.path.replace(/\.md$/,'')+'|블로그 프로젝트 정리]]';if(!current.includes(link))queue(path,current.trimEnd()+'\n\n## 블로그 정리\n\n- '+link+'\n');}
  const wiki=safe(vault,'Wiki/Wiki MOC.md'),oldWiki=get(wiki);if(oldWiki!==null&&!oldWiki.includes('[[Wiki/웹 제작 파이프라인'))queue(wiki,oldWiki.trimEnd()+'\n\n## 웹 제작\n\n- [[Wiki/웹 제작 파이프라인|웹 디자인·스킬 실행·Obsidian 게시 파이프라인]]\n');
  const css=readFileSync(safe(root,'docs/obsidian-blog-reader.css'),'utf8');stageOut({kind:'style',source:'docs/obsidian-blog-reader.css',target:'.obsidian/snippets/lowshot-blog-reader.css',body:css});
  const ap=safe(vault,'.obsidian/appearance.json'),appearance=get(ap),a=appearance?JSON.parse(appearance):{};const enabled=new Set(Array.isArray(a.enabledCssSnippets)?a.enabledCssSnippets:[]);enabled.add('lowshot-blog-reader');a.enabledCssSnippets=[...enabled];queue(ap,JSON.stringify(a,null,2)+'\n');
 }
}else{
 for(const entry of map){const old=state.entries[entry.target];if(!old)throw Error('No sync baseline for '+entry.target);const path=safe(vault,entry.target),current=get(path);if(current===null)throw Error('Missing vault note '+entry.target);if(hash(current)===old.vaultHash)continue;if(hash(entry.body)!==old.workspaceHash)throw Error('Both sides changed; preserved: '+entry.target);let before,after;try{before=publicationMetadata(entry.body);after=publicationMetadata(current);}catch{throw Error('Publication metadata changed; review manually: '+entry.target);}if(after.stage!==before.stage)throw Error('Publication metadata changed; review manually: '+entry.target);queue(safe(root,entry.source),current);state.entries[entry.target]={...old,workspaceHash:hash(current),vaultHash:hash(current)};}
}
queue(statePath,JSON.stringify(state,null,2)+'\n');
// Recheck every planned destination before the first mutation; preserve a restore map,
// including the prior sync baseline, so an interrupted write can be recovered.
for(const item of staged){safe(item.base,item.path);if(get(item.path)!==item.previous)throw Error('File changed during sync; preserved: '+item.path);}
const backup=safe(cache,resolve(cache,'sync-backups',new Date().toISOString().replace(/[:.]/g,'-')+'-'+process.pid));
if(staged.length){
 mkdirSync(backup,{recursive:true});
 const manifest={direction:mode,vault,createdAt:new Date().toISOString(),entries:staged.map((item,i)=>({target:item.path,backupFile:item.previous===null?null:String(i)+'.txt',existedBefore:item.previous!==null,beforeSha256:item.previous===null?null:hash(item.previous),afterSha256:hash(item.body)}))};
 for(const [i,item]of staged.entries())if(item.previous!==null)writeFileSync(resolve(backup,String(i)+'.txt'),item.previous,'utf8');
 writeFileSync(resolve(backup,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 for(const item of staged){mkdirSync(dirname(item.path),{recursive:true});writeFileSync(item.path,item.body,'utf8');}
}
console.log(JSON.stringify({direction:mode,vault,written:staged.length,tracked:Object.keys(state.entries).length,backups:staged.length?backup:null},null,2));
