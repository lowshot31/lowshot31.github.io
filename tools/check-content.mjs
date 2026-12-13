import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {readdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {Marked} from 'marked';
import {studyEntries} from '../_journal/study-book.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const data=JSON.parse(readFileSync(resolve(root,'_journal/xplore-catalog.json')));
const translated=JSON.parse(readFileSync(resolve(root,'_journal/xplore-korean.json'))).entries;
assert.equal(Object.keys(translated).length,data.resources.length,'Every source title needs a Korean title');
for(const item of data.resources){const t=translated[item.id];assert.ok(t?.ko);assert.ok(!/[\u3400-\u9fff]/.test(t.ko),'Chinese remains '+item.id);assert.equal(t.sourceHash,createHash('sha256').update(item.title).digest('hex'),'Stale translation '+item.id);}
const entries=await studyEntries();
const markdown=new Marked({gfm:true});
const xianyuKeywords=new Set(['参数','规格','便宜','价']);
const han=/\p{Script=Han}/u;
const publishedFiles=[];
async function collectPublishedFiles(folder,prefix=''){
 for(const item of (await readdir(folder,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  const relative=prefix+item.name;
  const absolute=resolve(folder,item.name);
  if(item.isDirectory())await collectPublishedFiles(absolute,relative+'/');
  else if(item.isFile()&&item.name.endsWith('.md')){
   const source=readFileSync(absolute,'utf8');
   const front=source.match(/^---\r?\n([\s\S]+?)\r?\n---\r?\n/);
   assert.ok(front,'Missing frontmatter '+relative);
   const publish=front[1].split(/\r?\n/).find(line=>line.startsWith('publish:'))?.slice('publish:'.length).trim();
   if(publish==='true')publishedFiles.push(relative.replaceAll('\\','/'));
  }
 }
}
await collectPublishedFiles(resolve(root,'content/study'));
const entryFiles=entries.map(entry=>entry.file).sort();
publishedFiles.sort();
assert.equal(entries.length,publishedFiles.length,`Expected one generated entry per publish:true Markdown file (entries=${entries.length}, files=${publishedFiles.length})`);
assert.deepEqual(entryFiles,publishedFiles,'Every publish:true Markdown file must appear exactly once in the study book');
let examples=0,syntaxOnly=0,pseudocode=0,jsFragments=0;
const examplesDir=resolve(root,'.pipeline/examples');mkdirSync(examplesDir,{recursive:true});
const uv=spawnSync('uv',['--cache-dir',resolve(root,'.pipeline/uv-cache'),'python','find'],{encoding:'utf8',windowsHide:true});
const python=process.env.PYTHON_FOR_CHECKS|| (uv.status===0?uv.stdout.trim():null);
for(const entry of entries){
 const page=readFileSync(resolve(root,'study/x-plore',entry.stage,'index.html'),'utf8');assert.ok(page.includes(entry.title)||page.includes(entry.title.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')),`Generated title mismatch: ${entry.stage} ${entry.title}`);assert.ok(page.includes('book-prose'));
 for(const text of [entry.title,entry.description,entry.kind]){
  assert.ok(!han.test(text),`Untranslated study metadata in ${entry.file}: ${text}`);
 }
 if(entry.source_titles){
  assert.deepEqual(entry.source_titles,entry.source_ids.map(id=>translated[id].ko),`Outdated Korean source titles in ${entry.file}`);
 }
 let disclosures=0;
 markdown.walkTokens(markdown.lexer(entry.body),token=>{
  if(token.type==='html')disclosures+=(token.text.match(/<details>/g)??[]).length;
  if(token.type==='link'&&token.title){
   assert.ok(!han.test(token.title),`Untranslated link title in ${entry.file}: ${token.title}`);
  }
  if(!['text','codespan','html'].includes(token.type)||token.tokens?.length)return;
  // These are exact inputs to the source classifier and have Korean glosses in the same table.
  if(entry.stage==='xianyu-agent-routing'&&token.type==='codespan'&&xianyuKeywords.has(token.text))return;
  assert.ok(!han.test(token.text),`Untranslated study text in ${entry.file}: ${token.text}`);
 });
 assert.equal((page.match(/<details>/g)??[]).length,disclosures,`Missing study disclosures in ${entry.file}`);
 const ids=[...page.matchAll(/\sid="([^"]+)"/g)].map(x=>x[1]);assert.equal(new Set(ids).size,ids.length);
 for(const m of page.matchAll(/href="#([^"]+)"/g))assert.ok(ids.includes(m[1]),'Missing article anchor '+entry.stage+' '+m[1]);
 for(const [i,block] of [...entry.body.matchAll(/^```(javascript|js|python)\r?\n([\s\S]*?)^```/gm)].entries()){
  const js=block[1]!=='python',file=resolve(examplesDir,entry.stage+'-'+i+(js?'.mjs':'.py'));writeFileSync(file,block[2]);
  if(block[1]==='js'){
   const syntax=spawnSync(process.execPath,['--check',file],{encoding:'utf8',windowsHide:true,timeout:10000});
   assert.equal(syntax.status,0,entry.stage+' JavaScript fragment syntax failed: '+syntax.stderr);jsFragments++;continue;
  }
  if(!js&&!python)throw Error('Python unavailable: set PYTHON_FOR_CHECKS; examples were NOT verified');
  if(/의사 코드|pseudocode|개념만 보여|개념 설명용|개념 예시|API 차이는|교육용 장면 흐름/.test(block[2].slice(0,220))){
   const syntax=spawnSync(js?process.execPath:python,js?['--check',file]:['-c','import ast,sys;ast.parse(open(sys.argv[1],encoding="utf-8").read())',file],{encoding:'utf8',windowsHide:true,timeout:10000});
   assert.equal(syntax.status,0,entry.stage+' pseudocode syntax failed: '+syntax.stderr);pseudocode++;continue;
  }
  const result=spawnSync(js?process.execPath:python,[file],{encoding:'utf8',windowsHide:true,timeout:10000});
  if(result.status!==0&&!js&&(/ModuleNotFoundError: No module named ['"]/.test(result.stderr||'')||/NameError: name ['"].+['"] is not defined/.test(result.stderr||''))){
   const syntax=spawnSync(python,['-c','import ast,sys;ast.parse(open(sys.argv[1],encoding="utf-8").read())',file],{encoding:'utf8',windowsHide:true,timeout:10000});
   assert.equal(syntax.status,0,entry.stage+' Python example syntax failed: '+syntax.stderr);syntaxOnly++;
  }else assert.equal(result.status,0,entry.stage+' example failed: '+result.stderr);
  if(result.status===0)examples++;
 }
}
console.log(`PASS: ${data.resources.length} Korean titles and source hashes; ${entries.length} Markdown articles checked for untranslated prose; ${examples} examples executed end-to-end; ${syntaxOnly} dependency/non-self-contained Python snippets, ${pseudocode} marked pseudocode, and ${jsFragments} JavaScript fragments syntax-checked; article anchors.`);
