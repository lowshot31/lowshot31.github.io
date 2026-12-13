import { caseFigures } from './visuals.mjs';
import { architectures, architectureSection, technologySection } from './architecture.mjs';
import { readerHome } from './reader-home.mjs';
import { projectSources, exampleSection } from './reading.mjs';
import { voryvePlayback } from './projects/voryve-playback.mjs';
import { features, featureView } from './feature.mjs';
export const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const featured = ['note-pilot','orchestra','gidne'];
const themePicker = base => `<label class="theme-picker night-theme" hidden><img src="${base}assets/icons/moon-fill.svg" width="18" height="18" alt=""><select data-theme-select aria-label="화면 테마"><option value="auto">시스템 설정</option><option value="light">라이트</option><option value="dark">다크</option></select></label>`;
const brand = `<span>lowshot <i>Journal</i></span>`;
export function header(base) {
  return `<a class="j-skip" href="#main">본문으로 건너뛰기</a><header class="folio-nav"><div class="wrap-j">
  <a class="folio-brand" href="${base}" aria-label="lowshot Journal 홈">${brand}</a>
  <nav aria-label="주 메뉴"><a href="${base}#projects">프로젝트</a><a href="${base}#notes">개발 노트</a><a href="${base}study/x-plore/">X-Plore</a></nav>${themePicker(base)}</div></header>`;
}
export function footer(base) {
  return `<footer class="folio-footer"><div class="wrap-j"><a class="folio-brand" href="${base}">${brand}</a><nav aria-label="푸터"><a href="${base}#projects">프로젝트</a><a href="${base}#notes">개발 노트</a><a href="#top">맨 위로 ↑</a></nav></div></footer>`;
}
export function atlasHome(projects, notes) {
  const [pilot] = projects;
  const previewProjects = projects.slice(0, 7);
  return `<main id="main" tabindex="-1">
  <section class="studio-hero" aria-labelledby="archive-title">
    <img class="studio-backdrop" src="assets/covers/night-studio.webp" width="1600" height="696" alt="" fetchpriority="high" decoding="async">
    <div class="studio-stage wrap-j">
      <div class="studio-intro">
        <h1 id="archive-title">코드가 동작하기까지.</h1>
        <p>직접 만든 프로젝트의 구조와 기술을 선택한 이유를 코드와 동작 예시로 기록합니다.</p>
        <a class="studio-cta" data-liquid="prominent" href="#projects">프로젝트 열람실 <img src="assets/icons/arrow-right.svg" width="18" height="18" alt=""></a>
      </div>
      <section class="studio-preview" aria-labelledby="studio-preview-title">
        <div class="studio-preview-head"><h2 id="studio-preview-title">프로젝트 미리보기</h2><a href="#projects">${projects.length}개 전체 보기</a></div>
        <div class="studio-preview-grid">
          <nav aria-label="미리보기 프로젝트"><ul>${previewProjects.map((project, index) => `<li><a${index === 0 ? ' class="studio-preview-selected"' : ''} href="?project=${encodeURIComponent(project.slug)}#projects">${esc(project.name)}</a></li>`).join('')}</ul></nav>
          <div class="studio-preview-body">
            <p>${esc(pilot.kind)}</p><h3>${esc(pilot.name)}</h3><p>${esc(pilot.headline)}</p>
            <nav class="studio-preview-views" aria-label="Note Pilot 열람 항목">
              <a href="?project=note-pilot&amp;view=feature#projects">노트 편집</a>
              <a href="?project=note-pilot&amp;view=diagram#projects">설계도</a>
              <a href="?project=note-pilot&amp;view=technology#projects">기술 선택</a>
              <a href="?project=note-pilot&amp;view=examples#projects">동작 예시</a>
            </nav>
            <div class="studio-preview-detail"><p>${esc(pilot.summary)}</p><figure><img src="assets/projects/note-review.webp" width="560" height="336" alt="Note Pilot의 파일 작업 검토 창" decoding="async"><figcaption>노트 변경 전 검토 화면</figcaption></figure></div>
          </div>
        </div>
      </section>
    </div>
  </section>
  ${readerHome(projects,esc)}
  <section id="notes" class="secondary-notes wrap-j"><div class="index-heading" data-home-reveal><h2>개발 노트</h2><a href="lab/">PR 검토 데모</a></div>
    <ul>${notes.map(n=>`<li><a href="notes/${esc(n.slug)}/"><small>${esc(n.category)}</small><strong>${esc(n.title)}</strong><span aria-hidden="true">↗</span></a></li>`).join('')}</ul></section>
  <section class="studio-paths wrap-j" aria-label="학습 및 실험">
    <article data-home-reveal><h2>X-Plore 학습 로드맵</h2><p>개발 기초부터 RAG와 에이전트까지 한국어 본문과 코드 실습으로 공부합니다.</p><a href="study/x-plore/">학습 본문 읽기</a></article>
    <article data-home-reveal><h2>일별 정산 차이 검토함</h2><p>주문 하나에 부분취소 두 건. 두 원장을 대조해 빠진 거래를 찾아보는 실험입니다.</p><a href="lab/settlement/">실험 열기</a></article>
  </section></main>`;
}
export function casePage(p, next) {
  const {main,detail} = caseFigures(p.slug,esc);
  const music = p.slug === 'voryve';
  const feature = features.get(p.slug);
  const featuredContent = feature ? featureView(feature,esc) : music ? voryvePlayback(esc) : '';
  const firstAction = feature ? ['#mechanism',feature.tab+' 흐름'] : music ? ['#recommendation','음악 추천과 재생'] : null;
  const featureLinks = feature ? [['mechanism',feature.tab+' 흐름'],['mechanism-example','조건별 동작 예시'],['core-code','핵심 코드'],['mechanism-decisions','설계 선택과 제약'],['improvements','개선안과 검증 방법']].map(([id,label])=>`<li><a href="#${id}">${esc(label)}</a></li>`).join('') : '';
  const musicLinks = music ? [['recommendation','음악 추천 알고리즘'],['core-code','핵심 코드'],['playback','음원 탐색과 재생'],['improvements','개선안과 검증 방법']].map(([id,label])=>`<li><a href="#${id}">${label}</a></li>`).join('') : '';
  const anchors = p.sections.map((s,i)=>`<li><a href="#part-${i+1}">${esc(s.heading)}</a></li>`).join('');
  return `<main id="main" class="case-page tint-${esc(p.accent)}" tabindex="-1"><article>
    <div class="reading-line" aria-hidden="true" hidden></div>
    <header class="case-head wrap-j"><div><a class="back-link" href="${feature?'../../?project='+encodeURIComponent(p.slug)+'&amp;view=feature#projects':'../../#projects'}">← 프로젝트 목록</a><p class="case-category">${esc(p.kind)}</p>
    <h1>${esc(p.name)}</h1><h2>${esc(p.headline)}</h2><p class="case-summary">${esc(p.summary)}</p><ul class="stack-bits" aria-label="사용 기술">${p.stack.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>
    <div class="case-actions">${firstAction?`<a class="design-link" href="${firstAction[0]}">${esc(firstAction[1])} ↓</a>`:''}<a class="${firstAction?'tech-jump':'design-link'}" href="#architecture">아키텍처 설계 <span aria-hidden="true">↓</span></a><a class="tech-jump" href="#technology">기술 선택과 검토 <span aria-hidden="true">↓</span></a>
    ${p.community?`<a class="community-link" href="${esc(p.community)}">Obsidian 커뮤니티에서 보기 <span aria-hidden="true">↗</span></a>`:''}</div></div>
    ${main}</header>
    <div class="case-layout wrap-j"><nav class="case-toc" aria-label="글 목차"><b>이 글에서</b><ol>${featureLinks}${musicLinks}<li><a href="#architecture">아키텍처 설계</a></li><li><a href="#technology">기술 선택과 검토</a></li><li><a href="#examples">동작 예시</a></li><li><a href="#project-story">${esc(p.story.heading)}</a></li>${anchors}<li><a href="#sources">구현 근거</a></li></ol></nav>
    <div class="case-prose">${featuredContent}${architectureSection(p,esc)}${technologySection(p,esc)}${exampleSection(p,esc)}<section id="project-story" class="case-section"><h2>${esc(p.story.heading)}</h2>${p.story.body.map(t=>`<p>${esc(t)}</p>`).join('')}${detail}</section>
    ${p.sections.map((s,i)=>`<section id="part-${i+1}" class="case-section"><h2>${esc(s.heading)}</h2>${s.body.map(t=>`<p>${esc(t)}</p>`).join('')}</section>`).join('')}
    <aside class="verification"><b>검토 범위</b><p>${esc(p.limit)}</p></aside>
    ${projectSources(p,architectures[p.slug],esc)}
    <a class="next-case" href="../${esc(next.slug)}/"><span>다음 프로젝트</span><strong>${esc(next.name)} ↗</strong></a></div></div></article></main>`;
}
