import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stages} from './xplore-plan.mjs';
const data=JSON.parse(await readFile(new URL('./xplore-catalog.json',import.meta.url),'utf8'));
const html=await readFile(new URL('../study/x-plore/index.html',import.meta.url),'utf8');
assert.equal(data.categories.length,82);assert.equal(data.resources.length,929);assert.equal(data.occurrences,1438);
assert.equal(new Set(data.resources.map(r=>r.url)).size,929);assert.equal(new Set(data.resources.map(r=>r.id)).size,929);
const categoryIds=new Set(data.categories.map(c=>c.id));
for(const r of data.resources){assert.match(r.url,/^https:\/\/lvynote\.blog\.csdn\.net\/article\/details\/\d+$/);assert.ok(r.title);assert.ok(r.categories.every(c=>categoryIds.has(c)));}
for(const c of data.categories)assert.equal(c.count,data.resources.filter(r=>r.categories.includes(c.id)).length,c.id);
assert.equal(data.categories.reduce((n,c)=>n+c.count,0),1438);
assert.ok(data.resources.find(r=>r.id==='149418311').categories.includes('c0'),'Malformed upstream multiline link must retain LLM membership');
const domIds=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(domIds).size,domIds.length);
for(const match of html.matchAll(/href="#([^"]+)"/g))assert.ok(domIds.includes(match[1]),'Broken anchor '+match[1]);
assert.equal([...html.matchAll(/data-resource="/g)].length,929);
for(const stage of stages){assert.ok(domIds.includes(stage.id));for(const [id]of stage.resources)assert.ok(data.resources.some(r=>r.id===id));}
if(process.argv[2]){
 const original=(await readFile(process.argv[2],'utf8')).split('# Map')[1];const blocks=original.split(/^### /m).slice(1);
 assert.equal(blocks.length,data.categories.length);
 let count=0;const urls=new Set();
 for(const [i,block]of blocks.entries()){const links=[...block.matchAll(/https:\/\/lvynote\.blog\.csdn\.net\/article\/details\/\d+/g)].map(m=>m[0]);assert.equal(links.length,data.categories[i].count);for(const url of links){urls.add(url);assert.ok(data.resources.find(r=>r.url===url)?.categories.includes('c'+i));}count+=links.length;}
 assert.equal(count,1438);assert.equal(urls.size,929);console.log('Pinned upstream snapshot reconciled, including malformed multiline RAG link.');
}
console.log('PASS: 82 categories, 1,438 memberships, 929 unique resources, 8 stages, internal anchors and selected readings.');
