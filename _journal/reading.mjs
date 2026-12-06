import { productReading } from './projects/reading-products.mjs';
import { archiveReading } from './projects/reading-archive.mjs';
import { otherReading } from './projects/reading-other.mjs';

export const readings = {...productReading, ...archiveReading, ...otherReading};

function sourceInfo(raw) {
  const url = new URL(raw);
  if (url.protocol !== 'https:') throw Error('근거 주소를 확인하세요: '+raw);
  const path = decodeURIComponent(url.pathname);
  if (url.hostname !== 'github.com') return {key:url.hostname+path, location:url.hostname+path};
  const [, owner, repo, type, rev, ...file] = path.split('/');
  const pinned = type === 'blob' && /^[a-f0-9]{40}$/i.test(rev);
  const key = path.slice(1).replace(/\/blob\/[a-f0-9]{40}\//i,'/');
  const location = pinned
    ? [repo, file.join('/') + url.hash, rev.slice(0,7)].join(' · ')
    : owner+'/'+repo+' · '+[type,rev,...file].filter(Boolean).join('/');
  return {key,location};
}

export function projectProof(project,source,esc) {
  const {key,location} = sourceInfo(source.url);
  const note = readings[project.slug]?.evidence[key];
  if (!note || !source.label) throw Error(project.slug+'의 원문 해설이 없습니다: '+key);
  return `<details class="proof"><summary>${esc(source.label)}</summary><div class="proof-body"><p>${esc(note)}</p><small class="proof-path">${esc(location)}</small></div></details>`;
}

export function projectSources(project,design,esc) {
  const sources = [...project.sources, ...design.refs, ...design.technology.flatMap(({ref,code})=>[ref,code].filter(Boolean))];
  const files = new Map();
  for (const source of sources) {
    const url = new URL(source.url);
    url.hash = '';
    if (!files.has(url.href)) files.set(url.href,source);
  }
  return `<section class="case-section" id="sources"><h2>구현 근거</h2><div class="proof-list">${[...files.values()].map(source=>projectProof(project,source,esc)).join('')}</div></section>`;
}

export function exampleSection(project,esc) {
  const reading = readings[project.slug];
  if (reading?.examples?.length !== 2) throw Error('두 가지 동작 예시가 필요합니다: '+project.slug);
  const scenarios = reading.examples.map(({label,input,rule,result},i)=>{
    if (![label,input,rule,result].every(Boolean)) throw Error(project.slug+'의 예시 항목을 확인하세요.');
    return `<details class="scenario" name="case-example" ${i===0?'open':''}><summary>${esc(label)}</summary><dl>${[['입력',input],['처리',rule],['결과',result]].map(([key,text])=>`<div><dt>${key}</dt><dd>${esc(text)}</dd></div>`).join('')}</dl></details>`;
  });
  return `<section class="case-section examples" id="examples"><h2>동작 예시</h2><p>${esc(reading.title)}</p><div class="scenario-group">${scenarios.join('')}</div><small class="example-caption">공개 구현의 조건과 분기를 따라 구성한 예시입니다.</small></section>`;
}
