import { architectures } from './architecture.mjs';
import { projectProof, readings } from './reading.mjs';
import { voryveQueueDemo } from './projects/voryve-queue.mjs';
import { features, featureView } from './feature.mjs';
import { voryveCode } from './source-code.mjs';

const views = [['diagram', '설계도'], ['technology', '기술 선택'], ['examples', '동작 예시']];
const projectUrl = project => 'projects/' + encodeURIComponent(project.slug) + '/';

function diagram(design, esc) {
  const nodes = new Map();
  const ranks = design.layers.map((layer, rank) => {
    const columns = layer.map(([id, name, role], position) => {
      nodes.set(id, { name, rank, lane: (position + .5) / layer.length });
      return `<div class="rd-node"><strong>${esc(name)}</strong><span>${esc(role)}</span></div>`;
    });
    return `<div class="rd-rank">${columns.join('')}</div>`;
  });
  const horizontal = [];
  const vertical = [];
  const routes = design.edges.map(([from, to, action]) => {
    const a = nodes.get(from), b = nodes.get(to);
    const x1 = a.rank * 100 + 93, x2 = b.rank * 100 + 7;
    const y1 = a.lane * 200, y2 = b.lane * 200;
    const xm = (x1 + x2) / 2;
    horizontal.push(`<path d="M${x1} ${y1} C${xm} ${y1},${xm} ${y2},${x2} ${y2}"/>`);
    const start = a.rank * 100 + 85, end = b.rank * 100 + 15, mid = (start + end) / 2;
    vertical.push(`<path d="M${y1} ${start} C${y1} ${mid},${y2} ${mid},${y2} ${end}"/>`);
    return `<li><strong>${esc(a.name)} <i aria-hidden="true">→</i><span class="j-sr">에서</span> ${esc(b.name)}</strong><span>${esc(action)}</span></li>`;
  });
  const extent = design.layers.length * 100;
  return `<figure class="rd-figure"><figcaption>${esc(design.title)}</figcaption>
    <div class="rd-board" style="--rd-levels:${design.layers.length}">
      <svg class="rd-wires rd-wires-wide" aria-hidden="true" viewBox="0 0 ${extent} 200" preserveAspectRatio="none">${horizontal.join('')}</svg>
      <svg class="rd-wires rd-wires-tall" aria-hidden="true" viewBox="0 0 200 ${extent}" preserveAspectRatio="none">${vertical.join('')}</svg>
      ${ranks.join('')}
    </div></figure>
    <details class="rd-routes"><summary>연결별 데이터 흐름 <span>${routes.length}개</span></summary><ul>${routes.join('')}</ul></details>`;
}

function choices(project, design, esc) {
  return `<div class="rd-choice-list">${design.technology.map((item) => `<section class="rd-choice">
    <div><small>${esc(item.basis)}</small><h4>${esc(item.name)}</h4></div>
    <dl><dt>선택 이유</dt><dd>${esc(item.reason)}</dd><dt>대안과 제약</dt><dd>${esc(item.alternative)}</dd></dl>
    <div class="rd-evidence">${[item.ref,item.code].filter(Boolean).map(ref=>projectProof(project,ref,esc)).join('')}</div>
  </section>`).join('')}</div>`;
}

function examples(reading, esc) {
  return `<h4 class="rd-question">${esc(reading.title)}</h4><div class="rd-scenarios">${reading.examples.map(example=>
    `<section class="rd-scenario"><h5>${esc(example.label)}</h5><dl><dt>입력</dt><dd>${esc(example.input)}</dd><dt>판정</dt><dd>${esc(example.rule)}</dd><dt>결과</dt><dd>${esc(example.result)}</dd></dl></section>`).join('')}</div>`;
}

function voryvePlayback(url, esc) {
  return `<section class="rd-playback"><h4 class="rd-question">다음 곡은 어디서 올까?</h4>
    <div class="rd-music-paths"><div><h5>지금 듣는 곡에서 자동재생</h5><p>Android는 현재 곡의 YouTube ID로 라디오 후보를 요청합니다. 다른 카탈로그의 곡은 제목과 가수로 기준 곡을 먼저 찾습니다. 후보 중 기존 대기열과 겹치는 곡을 거르고 가수별 한도를 적용해 다음 곡을 채웁니다.</p></div>
    <div><h5>한국 차트에서 곡 선택</h5><p>한국 차트에서 곡을 누르면 Apple Music 차트에 적힌 제목과 가수로 음악 검색을 엽니다. 검색 결과에서 곡을 고르면 재생 단계에서 음원 URL을 따로 찾습니다.</p></div></div>
    ${voryveQueueDemo(esc)}${voryveCode(esc,true)}
    <nav class="rd-related" aria-label="Voryve 기술 글에서 자세히 읽기"><h5>기술 글에서 더 읽기</h5><div>
      <a href="${url}#recommendation">추천과 대기열</a><a href="${url}#playback">음원 재생 경로</a><a href="${url}#improvements">개선 과제</a>
    </div></nav></section>`;
}

function dossier(project, first, esc) {
  const id = 'rd-' + project.slug, url = projectUrl(project);
  const design = architectures[project.slug], reading = readings[project.slug];
  if (!design || !reading) throw Error('열람실 자료를 확인하세요: ' + project.slug);
  const content = { diagram: diagram(design,esc), technology: choices(project,design,esc), examples: examples(reading,esc) };
  const feature = features.get(project.slug);
  const projectViews = [...views];
  if (feature) {
    projectViews.unshift(['feature',feature.tab]);
    content.feature = featureView(feature,esc,true);
  }
  if (project.slug === 'voryve') {
    projectViews.push(['playback','추천·재생']);
    content.playback = voryvePlayback(url, esc);
  }
  return `<article class="rd-dossier tint-${esc(project.accent)}" data-dossier="${esc(project.slug)}" aria-labelledby="${id}-name"${first?'':' hidden'}>
    <header class="rd-cover"><div><p class="rd-kind">${esc(project.kind)}</p><h3 id="${id}-name" tabindex="-1">${esc(project.name)}</h3>
      <p class="rd-headline">${esc(project.headline)}</p></div><a class="rd-deep" href="${url}">전체 글 <span aria-hidden="true">↗</span></a></header>
    <div class="rd-tabs" role="tablist" aria-label="${esc(project.name)} 읽기 항목" hidden>${projectViews.map(([view,label],i)=>
      `<button type="button" role="tab" id="${id}-tab-${view}" aria-controls="${id}-panel-${view}" aria-selected="${i===0}" tabindex="${i===0?'0':'-1'}" data-rd-view="${view}">${label}</button>`).join('')}</div>
    ${projectViews.map(([view,label],i)=>`<div class="rd-pane" id="${id}-panel-${view}" data-rd-pane="${view}" aria-label="${label}"${i===0?'':' hidden'}>${content[view]}</div>`).join('')}
  </article>`;
}

export function readerHome(projects, esc) {
  const index = projects.map((p,i) => {
    const choices = architectures[p.slug].technology.map(x=>x.name);
    const repos = p.sources.map(s=>new URL(s.url).pathname.split('/')[2] || '');
    const search = [p.slug,p.name,p.kind,p.headline,p.summary,...p.stack,...choices,...repos].join(' ').normalize('NFKC').toLowerCase();
    return `<li class="tint-${esc(p.accent)}" data-reader-text="${esc(search)}"><a href="${projectUrl(p)}" data-rd-project="${esc(p.slug)}"${i===0?' aria-current="true"':''}><span class="rd-swatch" aria-hidden="true"></span><span>${esc(p.name)}</span></a></li>`;
  });
  return `<section id="projects" class="home-reader" aria-labelledby="rd-title"><div class="wrap-j">
    <header class="rd-top"><h2 id="rd-title">프로젝트 열람실</h2><span>프로젝트 ${projects.length}개</span></header>
    <div class="rd-grid"><details class="rd-picker" open>
      <summary><span>프로젝트 선택</span><b data-rd-selected>${esc(projects[0].name)}</b></summary>
      <label class="rd-search" for="reader-find" hidden><span aria-hidden="true"></span><input id="reader-find" type="search" placeholder="이름 또는 기술 검색" autocomplete="off" aria-label="프로젝트 이름 또는 기술 검색"></label>
      <nav aria-label="열람할 프로젝트"><ul class="rd-index">${index.join('')}</ul></nav>
      <p class="j-sr" aria-live="polite" data-rd-status></p></details>
      <div class="rd-workspace">${projects.map((project,i)=>dossier(project,i===0,esc)).join('')}
      <p class="rd-empty" data-rd-empty hidden>일치하는 프로젝트가 없습니다. 다른 이름이나 기술로 검색해 보세요.</p></div>
    </div></div></section>`;
}
