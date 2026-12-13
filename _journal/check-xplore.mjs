import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {branches,stages} from './xplore-plan.mjs';
import {studyEntries,studyHeadingId} from './study-book.mjs';
import {buildCurriculum} from './xplore-curriculum.mjs';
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
const {groups,paths,entryByStage}=buildCurriculum(await studyEntries());
const lessonLinks=markup=>[...markup.matchAll(/href="\.\/([a-z0-9-]+)\/"/g)].map(match=>match[1]);
const topicRows=[...html.matchAll(/<details class="study-topic" id="topic-([^"]+)"[^>]*>([\s\S]*?)<\/details>/g)];
assert.deepEqual(topicRows.map(row=>row[1]),groups.map(group=>group.id),'Topic order differs from the curriculum');
for(const [i,[,id,markup]] of topicRows.entries()){
 assert.deepEqual(lessonLinks(markup),groups[i].stages,'Topic lessons differ from '+id);
}
const pathRows=[...html.matchAll(/<details class="reading-path" id="path-([^"]+)">([\s\S]*?)<\/details>/g)];
assert.deepEqual(pathRows.map(row=>row[1]),paths.slice(1).map(path=>path.id),'Recommended paths differ from the curriculum');
for(const [i,[,id,markup]] of pathRows.entries()){
 assert.deepEqual(lessonLinks(markup),paths[i+1].stages,'Recommended reading order differs from '+id);
}
assert.deepEqual(paths[0].stages,stages.map(stage=>stage.id),'The core curriculum must follow the roadmap');
assert.equal(topicRows.flatMap(row=>lessonLinks(row[2])).length,entryByStage.size);
const rows=[...html.matchAll(/<li class="resource" data-resource="(\d+)"[^>]*>([\s\S]*?)<\/li>/g)];
assert.deepEqual(rows.map(row=>row[1]),data.resources.map(resource=>resource.id),'Resource IDs must match the catalog in order');
const chapterPaths=new Set();
for(const [,id,row] of rows){
 const links=[...row.matchAll(/<a class="resource-chapter" href="\.\/([a-z0-9-]+)\/"/g)];
 assert.ok(links.length,'No internal chapter for '+id);
 for(const [,stage] of links)chapterPaths.add(stage);
}
await Promise.all([...chapterPaths].map(async stage=>{
 const article=await readFile(new URL('../study/x-plore/'+stage+'/index.html',import.meta.url),'utf8');
 assert.ok(article.includes('class="book-prose"'),'Empty or invalid study chapter '+stage);
}));
for(const stage of stages){assert.ok(domIds.includes(stage.id));for(const [id]of stage.resources)assert.ok(data.resources.some(r=>r.id===id));}
for(const branch of branches){
 const href=`./${branch.stage}/`;
 assert.ok(html.includes(`class="branch-read" href="${href}"`),'Missing path to '+branch.stage);
 const page=await readFile(new URL(`../study/x-plore/${branch.stage}/index.html`,import.meta.url),'utf8');
 const sections=[...page.matchAll(/<h2 id="([^"]+)">[\s\S]*?<\/h2>([\s\S]*?)(?=<h2 |<\/div><nav|$)/g)];
 for(const [i,topic] of branch.order.entries()){
  const id=studyHeadingId(`${i+1}. ${topic}`);
  assert.ok(html.includes(`class="branch-step" href="${href}#${id}"`),'Missing branch step link '+id);
  const section=sections.find(s=>s[1]===id);
  assert.ok(section?.[2].includes('class="code-block"'),`Missing section or exercise in ${branch.stage}#${id}`);
 }
 const body=page.split('<div class="book-prose">')[1].split('<nav class="book-next"')[0];
 for(const [,chapter,anchor] of body.matchAll(/href="\.\.\/([a-z0-9-]+)\/(?:#([^"]+))?"/g)){
  const lesson=await readFile(new URL(`../study/x-plore/${chapter}/index.html`,import.meta.url),'utf8');
  if(anchor)assert.ok(lesson.includes(`id="${anchor}"`),`Broken lesson anchor ${chapter}#${anchor}`);
 }
}
if(process.argv[2]){
 const original=(await readFile(process.argv[2],'utf8')).split('# Map')[1];const blocks=original.split(/^### /m).slice(1);
 assert.equal(blocks.length,data.categories.length);
 let count=0;const urls=new Set();
 for(const [i,block]of blocks.entries()){const links=[...block.matchAll(/https:\/\/lvynote\.blog\.csdn\.net\/article\/details\/\d+/g)].map(m=>m[0]);assert.equal(links.length,data.categories[i].count);for(const url of links){urls.add(url);assert.ok(data.resources.find(r=>r.url===url)?.categories.includes('c'+i));}count+=links.length;}
 assert.equal(count,1438);assert.equal(urls.size,929);console.log('Pinned upstream snapshot reconciled, including malformed multiline RAG link.');
}
console.log(`PASS: ${entryByStage.size} lessons grouped in ${groups.length} study topics with ${paths.length} recommended orders; 82 source categories, all 929 resources linked, and ${branches.length} deep pathways with ${branches.reduce((sum,branch)=>sum+branch.order.length,0)} implemented steps.`);
