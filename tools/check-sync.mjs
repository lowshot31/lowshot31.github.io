import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,existsSync,mkdtempSync,copyFileSync,symlinkSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const repo=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const production=resolve(repo,'tools/sync-obsidian.mjs');
mkdirSync(resolve(repo,'.pipeline'),{recursive:true});
const testRoot=mkdtempSync(resolve(repo,'.pipeline/sync-tests-'));
const original='---\ntitle: Foundation\nstage: foundation\npublish: true\n---\n\n# Original body\n';
const target='01. Projects/X-Plore/foundation.md';
const cssTarget='.obsidian/snippets/lowshot-blog-reader.css';
let count=0;
const read=p=>readFileSync(p,'utf8');
const write=(p,s)=>{mkdirSync(dirname(p),{recursive:true});writeFileSync(p,s);};
function fixture(name){
 const base=resolve(testRoot,name),root=resolve(base,'workspace'),vault=resolve(base,'vault'),outside=resolve(base,'outside');
 mkdirSync(resolve(root,'tools'),{recursive:true});mkdirSync(resolve(vault,'.obsidian'),{recursive:true});mkdirSync(outside,{recursive:true});
 copyFileSync(production,resolve(root,'tools/sync-obsidian.mjs'));
 // The fixture supplies only the documented studyEntries input contract. The sync
 // implementation itself is copied verbatim and executed as a real CLI process.
 write(resolve(root,'_journal/study-book.mjs'),`import {readFileSync} from 'node:fs';\nexport async function studyEntries(){const raw=readFileSync(new URL('../content/study/foundation.md',import.meta.url),'utf8');return [{file:'foundation.md',stage:'foundation',title:'Foundation',raw}];}\n`);
 copyFileSync(resolve(repo,'_journal/xplore-obsidian.mjs'),resolve(root,'_journal/xplore-obsidian.mjs'));
 write(resolve(root,'_journal/xplore-curriculum.mjs'),`
export function buildCurriculum(entries){
 const stages=['foundation'];
 const groups=[{id:'development',title:'개발 입문',description:'개발 도구와 기본 문법',stages}];
 const paths=[{id:'first-project',title:'첫 프로젝트',description:'작은 프로그램 만들기',prerequisite:'처음부터 시작',outcome:'프로그램 실행',stages}];
 return {groups,paths,entryByStage:new Map(entries.map(entry=>[entry.stage,entry]))};
}
`);
 write(resolve(root,'content/study/foundation.md'),original);
 write(resolve(root,'docs/web-pipeline.md'),'Pipeline guide\n');write(resolve(root,'docs/obsidian-blog-reader.css'),'body { color: blue; }\n');
 write(resolve(root,'.pipeline/obsidian/manifest.json'),JSON.stringify({projects:[{path:'Project/Archive.md',moc:'Project/MOC.md'}],hubPath:'Project/Hub.md'}));
 write(resolve(root,'.pipeline/obsidian/Project/Archive.md'),'Original project content\n');write(resolve(root,'.pipeline/obsidian/Project/Hub.md'),'Project hub\n');
 write(resolve(vault,'Project/MOC.md'),'# Existing MOC\n\nKeep my notes.\n');write(resolve(vault,'Wiki/Wiki MOC.md'),'# Existing Wiki\n');
 write(resolve(vault,'.obsidian/appearance.json'),JSON.stringify({theme:'moonstone',enabledCssSnippets:['user-snippet'],custom:42}));
 return {base,root,vault,outside,source:resolve(root,'content/study/foundation.md'),note:resolve(vault,target),state:resolve(root,'.pipeline/obsidian-sync.json')};
}
function run(f,mode,expected=0,pattern){const r=spawnSync(process.execPath,[resolve(f.root,'tools/sync-obsidian.mjs'),mode,'--vault='+f.vault],{cwd:f.root,encoding:'utf8',windowsHide:true});assert.equal(r.status,expected,r.stderr);if(pattern)assert.match(r.stderr,pattern);return expected===0?JSON.parse(r.stdout):r;}
function test(name,fn){fn();count++;console.log('PASS '+name);}
test('round trip, MOC preservation, appearance merge, and no-op',()=>{
 const f=fixture('roundtrip');run(f,'sync-out');assert.equal(read(f.note),original);assert.match(read(resolve(f.vault,'Project/MOC.md')),/Keep my notes\./);const appearance=JSON.parse(read(resolve(f.vault,'.obsidian/appearance.json')));assert.deepEqual(appearance.enabledCssSnippets,['user-snippet','lowshot-blog-reader']);assert.equal(appearance.custom,42);
 const studyHub=read(resolve(f.vault,'01. Projects/X-Plore/X-Plore MOC.md'));
 assert.match(studyHub,/### 첫 프로젝트 학습 경로[\s\S]*1\. \[\[01\. Projects\/X-Plore\/foundation\|Foundation\]\]/u);
 assert.match(studyHub,/### 개발 입문[\s\S]*- \[\[01\. Projects\/X-Plore\/foundation\|Foundation\]\]/u);
 const changed=original+'\nMy edited study paragraph.\n';write(f.note,changed);const result=run(f,'sync-in');assert.equal(read(f.source),changed);const m=JSON.parse(read(resolve(result.backups,'manifest.json')));const entry=m.entries.find(x=>x.target===f.source);assert.ok(entry?.existedBefore);assert.equal(read(resolve(result.backups,entry.backupFile)),original);assert.equal(entry.afterSha256,createHash('sha256').update(changed).digest('hex'));assert.ok(m.entries.some(x=>x.target===f.state));assert.equal(run(f,'sync-out').written,0);
});
test('workspace-only changes export normally',()=>{const f=fixture('workspace-only');run(f,'sync-out');const changed=original+'Workspace edit\n';write(f.source,changed);run(f,'sync-out');assert.equal(read(f.note),changed);});
test('both sides changed rejects sync-in without changing files or baseline',()=>{const f=fixture('both');run(f,'sync-out');const state=read(f.state);write(f.source,original+'Workspace\n');write(f.note,original+'Vault\n');run(f,'sync-in',1,/Both sides changed/);assert.equal(read(f.source),original+'Workspace\n');assert.equal(read(f.note),original+'Vault\n');assert.equal(read(f.state),state);});
test('vault-only edits reject sync-out',()=>{const f=fixture('vault-only');run(f,'sync-out');const state=read(f.state);write(f.note,original+'Vault\n');run(f,'sync-out',1,/Vault edit conflict/);assert.equal(read(f.note),original+'Vault\n');assert.equal(read(f.state),state);});
for(const [name,change]of [
 ['renamed-stage-with-old-stage-in-body',s=>s.replace('stage: foundation','stage: service')+'\nstage: foundation\n'],
 ['publish-false-with-true-in-body',s=>s.replace('publish: true','publish: false')+'\npublish: true\n'],
 ['duplicate-frontmatter-stage',s=>s.replace('stage: foundation','stage: service\nstage: foundation')],
 ['missing-frontmatter',s=>s.replace(/^---\n/,'')],
])test(name,()=>{const f=fixture(name);run(f,'sync-out');const state=read(f.state);write(f.note,change(original));run(f,'sync-in',1,/Publication metadata changed/);assert.equal(read(f.source),original);assert.equal(read(f.state),state);});
test('edited tracked CSS stops all pending output',()=>{const f=fixture('css-conflict');run(f,'sync-out');const state=read(f.state),personal='body { color: pink; }\n';write(resolve(f.vault,cssTarget),personal);write(f.source,original+'Pending update\n');run(f,'sync-out',1,/Vault edit conflict/);assert.equal(read(resolve(f.vault,cssTarget)),personal);assert.equal(read(f.note),original);assert.equal(read(f.state),state);});
test('unmanaged existing CSS is preserved before first sync',()=>{const f=fixture('css-unmanaged');write(resolve(f.vault,cssTarget),'User stylesheet\n');run(f,'sync-out',1,/Vault edit conflict/);assert.equal(read(resolve(f.vault,cssTarget)),'User stylesheet\n');assert.equal(existsSync(f.note),false);assert.equal(existsSync(f.state),false);});
test('missing new file below external junction is rejected',()=>{const f=fixture('junction');mkdirSync(resolve(f.vault,'01. Projects'),{recursive:true});symlinkSync(f.outside,resolve(f.vault,'01. Projects/X-Plore'),'junction');run(f,'sync-out',1,/Linked target outside root/);assert.equal(existsSync(resolve(f.outside,'foundation.md')),false);assert.equal(existsSync(f.state),false);});
test('export manifest traversal is rejected',()=>{const f=fixture('traversal');write(resolve(f.root,'.pipeline/escape.md'),'Do not copy\n');write(resolve(f.root,'.pipeline/obsidian/manifest.json'),JSON.stringify({projects:[{path:'../escape.md'}],hubPath:'Project/Hub.md'}));run(f,'sync-out',1,/Path outside allowed root/);assert.equal(existsSync(f.note),false);});
test('CSS upstream update with unchanged vault and backup mapping',()=>{const f=fixture('css-update');run(f,'sync-out');const old=read(resolve(f.vault,cssTarget));write(resolve(f.root,'docs/obsidian-blog-reader.css'),'body { color: green; }\n');const result=run(f,'sync-out');const manifest=JSON.parse(read(resolve(result.backups,'manifest.json')));const item=manifest.entries.find(x=>x.target===resolve(f.vault,cssTarget));assert.ok(item);assert.equal(read(resolve(result.backups,item.backupFile)),old);assert.equal(read(resolve(f.vault,cssTarget)),'body { color: green; }\n');});
console.log(JSON.stringify({passed:count,testRoot,production,scope:'isolated fixtures only; no external vault writes'},null,2));
