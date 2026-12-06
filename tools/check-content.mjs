import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {studyEntries} from '../_journal/study-book.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const data=JSON.parse(readFileSync(resolve(root,'_journal/xplore-catalog.json')));
const translated=JSON.parse(readFileSync(resolve(root,'_journal/xplore-korean.json'))).entries;
assert.equal(Object.keys(translated).length,data.resources.length,'Every source title needs a Korean title');
for(const item of data.resources){const t=translated[item.id];assert.ok(t?.ko);assert.ok(!/[\u3400-\u9fff]/.test(t.ko),'Chinese remains '+item.id);assert.equal(t.sourceHash,createHash('sha256').update(item.title).digest('hex'),'Stale translation '+item.id);}
const entries=await studyEntries();assert.equal(entries.length,10);let examples=0;
const examplesDir=resolve(root,'.pipeline/examples');mkdirSync(examplesDir,{recursive:true});
const uv=spawnSync('uv',['--cache-dir',resolve(root,'.pipeline/uv-cache'),'python','find'],{encoding:'utf8',windowsHide:true});
const python=process.env.PYTHON_FOR_CHECKS|| (uv.status===0?uv.stdout.trim():null);
for(const entry of entries){
 const page=readFileSync(resolve(root,'study/x-plore',entry.stage,'index.html'),'utf8');assert.ok(page.includes(entry.title));assert.ok(page.includes('book-prose'));
 const ids=[...page.matchAll(/\sid="([^"]+)"/g)].map(x=>x[1]);assert.equal(new Set(ids).size,ids.length);
 for(const m of page.matchAll(/href="#([^"]+)"/g))assert.ok(ids.includes(m[1]),'Missing article anchor '+entry.stage+' '+m[1]);
 for(const [i,block] of [...entry.body.matchAll(/```(javascript|python)\r?\n([\s\S]*?)```/g)].entries()){
  const js=block[1]==='javascript',file=resolve(examplesDir,entry.stage+'-'+i+(js?'.mjs':'.py'));writeFileSync(file,block[2]);
  if(!js&&!python)throw Error('Python unavailable: set PYTHON_FOR_CHECKS; examples were NOT verified');
  const result=spawnSync(js?process.execPath:python,[file],{encoding:'utf8',windowsHide:true,timeout:10000});assert.equal(result.status,0,entry.stage+' example failed: '+result.stderr);examples++;
 }
}
console.log(`PASS: ${data.resources.length} Korean titles and source hashes; ${entries.length} Markdown articles; ${examples} runnable examples; article anchors.`);
