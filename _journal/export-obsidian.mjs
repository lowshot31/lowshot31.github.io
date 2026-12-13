// Export the same reader content, without summarizing or rewriting its prose.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {existsSync,realpathSync,lstatSync} from 'node:fs';
import {relative,isAbsolute} from 'node:path';
import {execFileSync} from 'node:child_process';
import {productProjects} from './projects/products.mjs';
import {archiveProjects} from './projects/archive.mjs';
import {moreProjects} from './projects/more.mjs';
import {otherProjects} from './projects/other.mjs';
import {architectures} from './architecture.mjs';
import {readings} from './reading.mjs';
import {readerHome} from './reader-home.mjs';
import {features} from './feature.mjs';
import {coreSnippets} from './projects/core-snippets.mjs';
import {voryveSnippets} from './projects/voryve-snippets.mjs';
import {studyEntries} from './study-book.mjs';
import {renderStudyHub,studyHubPath,studyNotePath} from './xplore-obsidian.mjs';
const target=resolve(process.argv[2]||'obsidian-export');
const projects=[...productProjects,...archiveProjects,...moreProjects,...otherProjects];
const lead=['note-pilot','voryve','orchestra','gidne','pre-dairy','crypto-cs-ai','qwen-tts-api'];
projects.sort((a,b)=>(lead.includes(a.slug)?lead.indexOf(a.slug):99)-(lead.includes(b.slug)?lead.indexOf(b.slug):99));
const revision=execFileSync('git',['rev-parse','HEAD'],{cwd:new URL('..',import.meta.url),encoding:'utf8'}).trim();
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=s=>s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(_,x)=>x[0]==='#'?String.fromCodePoint(x[1].toLowerCase()==='x'?parseInt(x.slice(2),16):Number(x.slice(1))):({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[x]));
// Small parser for our own well-formed static templates, not arbitrary web HTML.
function parse(html){const root={tag:'root',attrs:{},children:[]},stack=[root];for(const m of html.matchAll(/<!--[\s\S]*?-->|<[^>]+>|[^<]+/g)){const t=m[0];if(t.startsWith('<!--'))continue;if(t.startsWith('</')){const tag=t.match(/^<\/([\w-]+)/)?.[1];if(stack.at(-1).tag!==tag)throw Error('Unbalanced template: '+tag+' after '+stack.at(-1).tag);stack.pop();continue;}if(t.startsWith('<')){const tag=t.match(/^<([\w-]+)/)?.[1];if(!tag)continue;const attrs={};for(const a of t.matchAll(/([\w-]+)="([^"]*)"/g))attrs[a[1]]=decode(a[2]);const n={tag,attrs,children:[]};stack.at(-1).children.push(n);if(!['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'].includes(tag)&&!t.endsWith('/>'))stack.push(n);}else stack.at(-1).children.push({tag:'#text',text:decode(t)});}if(stack.length!==1)throw Error('Unclosed template');return root;}
const find=(n,p)=>p(n)?n:n.children?.map(c=>find(c,p)).find(Boolean);
const all=(n,p)=>[...(p(n)?[n]:[]),...(n.children||[]).flatMap(c=>all(c,p))];
const has=(n,c)=>(n.attrs?.class||'').split(' ').includes(c);
const plain=n=>n.tag==='#text'?n.text:(n.children||[]).map(plain).join('');
const codeBlocks=[];
function markdown(node,base){
 if(node.tag==='#text')return node.text.replace(/\s+/g,' ');
 if(['svg','script','style','input','button','meter','img'].includes(node.tag)||node.attrs?.['aria-hidden']==='true'||has(node,'feature-preview')||has(node,'case-code-links'))return '';
 if(node.tag==='pre'){const i=codeBlocks.push('\n\n```\n'+plain(node)+'\n```\n\n')-1;return '\n\nCODEBLOCK'+i+'END\n\n';}
 const body=(node.children||[]).map(c=>markdown(c,base)).join('');
 if(/^h[1-6]$/.test(node.tag))return '\n\n'+'#'.repeat(Math.max(3,Number(node.tag[1])-1))+' '+body.trim()+'\n\n';
 if(node.tag==='a'){const href=node.attrs.href;if(!href||href.startsWith('#'))return body;return '['+body.trim()+']('+new URL(href,base).href+')';}
 if(node.tag==='summary'||node.tag==='figcaption'||node.tag==='legend')return '\n\n**'+body.trim()+'**\n\n';
 if(node.tag==='dt')return '\n\n**'+body.trim()+'**\n\n';
 if(node.tag==='dd')return body.trim()+'\n\n';
 if(node.tag==='li')return '\n- '+body.trim().replace(/\n\n/g,'\n  ')+'\n';
 if(node.tag==='br')return '\n';
 if(node.tag==='code'){const fence=body.includes('`')?'``':'`';return fence+body+fence;}
 if(node.tag==='b'||node.tag==='strong')return ' **'+body.trim()+'** ';
 if(['p','div','section','figure','aside','nav','details','fieldset','ol','ul','dl'].includes(node.tag))return '\n\n'+body.trim()+'\n\n';
 if(node.tag==='small')return '\n\n'+body.trim()+'\n\n';
 return body;
}
const clean=s=>s.replace(/\n[ \t]+\n/g,'\n\n').replace(/\n{3,}/g,'\n\n').trim().replace(/CODEBLOCK(\d+)END/g,(_,i)=>codeBlocks[i]);
const assignments={
 'note-pilot':['Note Pilot/블로그 프로젝트 정리.md','Note Pilot/Note Pilot MOC.md'],
 voryve:['Voryve/블로그 프로젝트 정리.md','Voryve/Voryve MOC.md'],
 orchestra:['Orchestra/블로그 프로젝트 정리.md','Orchestra/Orchestra MOC.md'],
 gidne:['Gidne/블로그 프로젝트 정리.md','Gidne/Gidne MOC.md'],
 'crypto-cs-ai':['Crypto-CS/블로그 프로젝트 정리.md','Crypto-CS/Crypto-CS MOC.md'],
 'pre-dairy':['01. Projects/Pre Dairy 블로그 프로젝트 정리.md','01. Projects/Pre Dairy MOC.md'],
 'qwen-tts-api':['01. Projects/Qwen3-TTS/블로그 프로젝트 정리.md',null],
};
const hubPath='01. Projects/프로젝트 블로그 MOC.md';
const wikilink=(p,label)=>'[['+p.replace(/\.md$/,'')+(label?'|'+label:'')+']]';
const manifest=[];
await mkdir(target,{recursive:true});
const realTarget=realpathSync(target);
async function save(path,body){const file=resolve(target,path),r=relative(target,file);if(r.startsWith('..')||isAbsolute(r))throw Error('Output outside target');let parent=file;while(!lstatSync(parent,{throwIfNoEntry:false}))parent=dirname(parent);const actual=relative(realTarget,realpathSync(parent));if(actual.startsWith('..')||isAbsolute(actual))throw Error('Linked output outside target');await mkdir(dirname(file),{recursive:true});await writeFile(file,body);}
const tree=parse(readerHome(projects,esc));
const quote=s=>JSON.stringify(s);
const front=(slug,parent,url)=>`---\ntags: [project, blog-archive, ${slug}]\nparent: ${quote(wikilink(parent))}\ncreated: 2026-12-06\ncssclasses: [blog-reader]\nsource: ${quote(url)}\nsource_revision: ${revision}\n---\n\n<!-- lowshot-blog-export:v1 -->\n\n`;
for(const p of projects){
 const [path,moc]=assignments[p.slug]||['01. Projects/'+p.name.replace(/[\\/:*?"<>|]/g,' ')+' 블로그 프로젝트 정리.md',null];
 const url='https://lowshot31.github.io/?project='+p.slug+'&view=technology#projects';
 const base='https://lowshot31.github.io/';
 const dossier=find(tree,n=>n.attrs?.['data-dossier']===p.slug);
 const panes=all(dossier,n=>!!n.attrs?.['data-rd-pane']);
 if(all(dossier,n=>!!n.attrs?.['data-dossier']).length!==1)throw Error('Nested project contamination: '+p.slug);
 const paneIds=panes.map(n=>n.attrs['data-rd-pane']);
 const expectedPanes=[...(features.has(p.slug)?['feature']:[]),'diagram','technology','examples',...(p.slug==='voryve'?['playback']:[])];
 if(JSON.stringify(paneIds)!==JSON.stringify(expectedPanes))throw Error('Unexpected project tabs: '+p.slug+' '+paneIds);
 const design=architectures[p.slug],names=new Map(design.layers.flat().map(([id,name])=>[id,name]));
 let md=front(p.slug,moc||hubPath,url)+`# ${p.name}\n\n> ${p.headline}\n\n${p.kind} · [웹 열람실](${url}) · [전체 글](${base}projects/${p.slug}/)\n\n${wikilink(hubPath,'프로젝트 목록')}\n\n`;
 md+='> [!info] 원본과 같은 내용으로 읽기\n> 웹의 탭을 아래 목차로 옮겼습니다. 설명·선택 이유·대안·예시·코드 문구는 원본을 유지하고, 설계도는 Mermaid로 변환했습니다. 클릭해서 실행하는 시뮬레이션은 웹 열람실에서 사용할 수 있습니다.\n\n';
 md+=panes.map(n=>'[['+'#'+n.attrs['aria-label']+'|'+n.attrs['aria-label']+']]').join(' · ')+'\n\n';
 for(const pane of panes){md+='## '+pane.attrs['aria-label']+'\n\n';
  if(pane.attrs['data-rd-pane']==='diagram'){
   md+='### '+design.title+'\n\n```mermaid\nflowchart LR\n';
   const ids=new Map(design.layers.flat().map(([id],i)=>[id,'n'+i]));
   const mer=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
   for(const [id,name,role]of design.layers.flat())md+=`  ${ids.get(id)}["${mer(name)}<br/>${mer(role)}"]\n`;
   for(const [a,b]of design.edges)md+=`  ${ids.get(a)} --> ${ids.get(b)}\n`;
   md+='```\n\n### 연결별 데이터 흐름\n\n';
   for(const [a,b,action]of design.edges)md+=`- **${names.get(a)} → ${names.get(b)}**: ${action}\n`;
   md+='\n';
  }else md+=clean(markdown(pane,base))+'\n\n';
 }
 md+='## 원문과 구현 근거\n\n';
 const refs=[...p.sources,...design.refs,...design.technology.flatMap(x=>[x.ref,x.code].filter(Boolean))];
 const seen=new Set();for(const ref of refs){if(seen.has(ref.url))continue;seen.add(ref.url);md+=`- [${ref.label}](${ref.url})\n`;}
 md+='\n## 검토 범위\n\n'+p.limit+'\n';
 // Verify all original decision text, scenario fields, labels, and code survived conversion.
 const expected=design.technology.flatMap(x=>[x.name,x.basis,x.reason,x.alternative]).concat(readings[p.slug].examples.flatMap(x=>[x.label,x.input,x.rule,x.result]));
 for(const value of expected)if(!md.includes(value))throw Error('Lost original text: '+p.slug+' '+value.slice(0,70));
 for(const snippet of coreSnippets[p.slug]|| (p.slug==='voryve'?voryveSnippets:[]))if(!md.includes(snippet.code))throw Error('Changed code: '+p.slug+' '+snippet.title);
 await save(path,md);manifest.push({slug:p.slug,name:p.name,path,moc,panes:panes.map(n=>n.attrs['aria-label']),verifiedFields:expected.length,bytes:Buffer.byteLength(md)});
}
let hub=front('project-index',hubPath,'https://lowshot31.github.io/#projects')+'# 프로젝트 블로그\n\n> 블로그의 프로젝트 정리를 그대로 읽는 Obsidian 열람실.\n\n';
hub+='[웹 열람실](https://lowshot31.github.io/?project=gstack-antigravity&view=technology#projects) · [디자인 기준: 실행 흐름 실험실](https://lowshot31.github.io/lab/)\n\n';
hub+='## 프로젝트\n\n| 프로젝트 | 읽기 항목 |\n| --- | --- |\n'+manifest.map(x=>'| '+wikilink(x.path,x.name)+' | '+x.panes.join(' · ')+' |').join('\n')+'\n\n';
hub+='## 읽는 방법\n\n노트의 상단 목차로 이동하거나 오른쪽 개요 패널에서 항목을 고릅니다. 설계도는 노드와 연결을 유지한 Mermaid이며, 긴 설명과 코드는 읽기 모드에서 펼쳐집니다. 실행 시뮬레이션과 웹의 탭 전환은 각 노트의 웹 열람실 링크에서 이용합니다.\n\n이 문서는 블로그의 정적 복사본입니다. 이후 Obsidian에서 직접 메모한 내용은 자동으로 웹에 반영되지 않습니다. 내보내기 스크립트는 별도 폴더에 생성하고 기존 개인 메모를 덮어쓰지 않습니다.\n';
await save(hubPath,hub);
const study=await studyEntries();
const studyHub=renderStudyHub(study);
for(const entry of study)await save(studyNotePath(entry),entry.raw);
await save(studyHubPath,studyHub);
await save('Wiki/웹 제작 파이프라인.md',await readFile(new URL('../docs/web-pipeline.md',import.meta.url),'utf8'));
await save('manifest.json',JSON.stringify({revision,hubPath,projects:manifest,study:{hubPath:studyHubPath,count:study.length}},null,2));
console.log(JSON.stringify({target,projects:manifest.length,study:study.length,verifiedFields:manifest.reduce((n,x)=>n+x.verifiedFields,0),bytes:manifest.reduce((n,x)=>n+x.bytes,0)},null,2));
