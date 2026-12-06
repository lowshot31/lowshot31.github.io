import { productArchitecture } from './projects/architecture-products.mjs';
import { archiveArchitecture } from './projects/architecture-archive.mjs';
import { otherArchitecture } from './projects/architecture-other.mjs';
import { projectProof } from './reading.mjs';

export const architectures = {...productArchitecture, ...archiveArchitecture, ...otherArchitecture};

function evidenceNote(project,{label,url},esc) {
  if (!label || !/^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/[a-f0-9]{40}\//.test(url)) throw Error('설계 출처에 이름과 고정 리비전이 필요합니다: '+url);
  return projectProof(project,{label,url},esc);
}

export function technologySection(project,esc) {
  const choices = architectures[project.slug]?.technology;
  if (!choices?.length) throw Error('기술 선택과 검토가 없습니다: '+project.slug);
  const cards = choices.map(({name,reason,alternative,basis,ref,code}) => {
    if (!name || !reason || !alternative || !['설계 문서','구현 해석'].includes(basis) || !ref) {
      throw Error(project.slug+' 기술 선택에 이유·비교·근거가 필요합니다.');
    }
    return `<section class="tech-choice"><header><h3>${esc(name)}</h3><small>${basis === '설계 문서'?'당시 설계 문서':'코드 기반 검토'}</small></header>
      <dl><dt>선택 이유</dt><dd>${esc(reason)}</dd><dt>대안과 제약</dt><dd>${esc(alternative)}</dd></dl>
      <div class="tech-evidence">${[ref,code].filter(Boolean).map(source=>evidenceNote(project,source,esc)).join('')}</div></section>`;
  });
  return `<section class="case-section technology" id="technology" aria-labelledby="technology-heading"><h2 id="technology-heading">기술 선택과 검토</h2>${cards.join('')}</section>`;
}

export function architectureSection(project, esc) {
  const design = architectures[project.slug];
  if (!design) throw Error('설계 정보가 없습니다: ' + project.slug);
  const {layers, edges, decisions, refs} = design;
  const nodes = new Map();
  const rows = layers.map((layer,row) => {
    const cells = layer.map(([id,name,role],col) => {
      if (nodes.has(id)) throw Error('구성요소 ID 중복: ' + id);
      nodes.set(id,{name, x:1000*(col+.5)/layer.length, row});
      return `<div class="arch-node" data-node="${esc(id)}"><strong>${esc(name)}</strong><span>${esc(role)}</span></div>`;
    });
    return `<div class="arch-layer">${cells.join('')}</div>`;
  });
  const routes = edges.map(([from,to,data],i) => {
    const a = nodes.get(from);
    const b = nodes.get(to);
    if (!a || !b || b.row !== a.row+1) throw Error(project.slug+' 설계 연결을 확인하세요: '+from+' → '+to);
    // Each card is 64% of its row height. Separate the two ports of a fork or merge.
    const spread = Math.sign(b.x-a.x)*19;
    const x1 = a.x+spread, x2 = b.x-spread;
    const y1 = a.row*100+82, y2 = b.row*100+16, mid = (y1+y2)/2;
    const path = `M ${x1} ${y1} C ${x1} ${mid}, ${x2} ${mid}, ${x2} ${y2}`;
    return {
      wire:`<path class="arch-wire" data-wire="${i}" d="${path}" marker-end="url(#arch-arrow)"/><path class="arch-pulse" data-pulse="${i}" pathLength="1" d="${path}"/>`,
      label:`<li data-route="${i}" data-from="${esc(from)}" data-to="${esc(to)}"><span class="arch-route-names">${esc(a.name)} <span aria-hidden="true">→</span><span class="j-sr">에서 </span> ${esc(b.name)}<span class="j-sr">으로</span></span><span class="arch-payload">${esc(data)}</span></li>`,
    };
  });
  if (!layers.length || !routes.length || !decisions.length || !refs.length) throw Error('아키텍처 구성·연결·결정·출처가 필요합니다: '+project.slug);
  const sources = refs.map(source=>`<li>${evidenceNote(project,source,esc)}</li>`);
  return `<section class="case-section architecture" id="architecture" aria-labelledby="architecture-heading">
    <h2 id="architecture-heading">아키텍처 설계</h2>
    <figure class="arch-figure"><figcaption>${esc(design.title)}</figcaption>
      <div class="arch-visual"><div class="arch-board">
        <svg class="arch-wiring" aria-hidden="true" viewBox="0 0 1000 ${layers.length*100}" preserveAspectRatio="none">
          <defs><marker id="arch-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L8 4 L0 8Z"/></marker></defs>
          ${routes.map(r=>r.wire).join('')}</svg>
        ${rows.join('')}</div>
        <div class="arch-routes"><h3>연결과 데이터</h3><ol>${routes.map(r=>r.label).join('')}</ol></div>
      </div></figure>
${design.records ? `<table class="arch-records"><caption>배정 규칙이 사용하는 데이터 관계</caption><thead><tr><th scope="col">객체와 필드</th><th scope="col">연결되는 레코드</th></tr></thead><tbody>${design.records.map(([field,meaning])=>`<tr><th scope="row"><code>${esc(field)}</code></th><td>${esc(meaning)}</td></tr>`).join('')}</tbody></table>` : ''}
    <h3 class="arch-subtitle">주요 설계 결정</h3><dl class="arch-decisions">${decisions.map(([title,text])=>`<div><dt>${esc(title)}</dt><dd>${esc(text)}</dd></div>`).join('')}</dl>
    <div class="arch-refs"><h3>설계 근거</h3><ul>${sources.join('')}</ul></div>
    </section>`;
}
