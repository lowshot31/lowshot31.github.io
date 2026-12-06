import { caseFigures } from './visuals.mjs';
import { architectures, architectureSection, technologySection } from './architecture.mjs';
import { readerHome } from './reader-home.mjs';
import { projectSources, exampleSection } from './reading.mjs';
import { voryvePlayback } from './projects/voryve-playback.mjs';
import { features, featureView } from './feature.mjs';
export const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const featured = ['note-pilot','orchestra','gidne'];
const themePicker = `<label class="theme-picker" hidden><span aria-hidden="true">◐</span><select data-theme-select aria-label="화면 테마"><option value="auto">시스템</option><option value="light">라이트</option><option value="dark">다크</option></select></label>`;
const brand = `<span class="folio-mark" aria-hidden="true"><b></b><b></b><b></b></span><span>lowshot <i>Journal</i></span>`;
export function header(base) {
  return `<a class="j-skip" href="#main">본문으로 건너뛰기</a><header class="folio-nav"><div class="wrap-j">
  <a class="folio-brand" href="${base}" aria-label="lowshot Journal 홈">${brand}</a>
  <nav aria-label="주 메뉴"><a href="${base}#projects">프로젝트</a><a href="${base}#notes">개발 노트</a><a href="${base}study/x-plore/">학습 로드맵</a>${themePicker}</nav></div></header>`;
}
export function footer(base) {
  return `<footer class="folio-footer"><div class="wrap-j"><a class="folio-brand" href="${base}">${brand}</a><nav aria-label="푸터"><a href="${base}#projects">프로젝트</a><a href="${base}#notes">개발 노트</a><a href="#top">맨 위로 ↑</a></nav></div></footer>`;
}
const url = p => 'projects/' + encodeURIComponent(p.slug) + '/';
const pad = n => String(n).padStart(2,'0');
function lead(p,index) {
  const previews = {
    'note-pilot':['note-review',560,336],
    orchestra:['tutti-poster',780,990],
    gidne:['gidne-market',1274,717],
  };
  const [file,width,height] = previews[p.slug];
  return `<a class="lead-slide" data-slide href="${url(p)}"${index ? ' hidden' : ''}>
    <img class="lead-art" src="assets/covers/${p.slug}.webp" width="1200" height="800" alt="" ${index ? 'loading="lazy"' : 'fetchpriority="high"'}>
    <span class="lead-proof proof-${p.slug}"><img src="assets/projects/${file}.webp" width="${width}" height="${height}" alt="" ${index?'loading="lazy"':''}></span>
    <span class="lead-caption"><span><small>${esc(p.kind)}</small><strong>${esc(p.name)}</strong></span><i aria-hidden="true">↗</i></span></a>`;
}
export function atlasHome(projects, notes) {
  const covers = featured.map(slug=>projects.find(p=>p.slug===slug));
  return `<main id="main" tabindex="-1">
  <section class="archive-hero wrap-j" aria-labelledby="archive-title"><div class="archive-intro">
  <p class="folio-eyebrow"><span></span> lowshot31의 개발 블로그</p>
  <h1 id="archive-title" lang="en">Project<br><i>Archive<span>.</span></i></h1>
  <p class="intro-text">노트를 편집하고, 시세를 모으고, 게임 기획을 검토하는 도구들. 직접 만든 프로젝트의 구조와 기술을 선택한 이유를 코드와 함께 기록합니다.</p>
  <a class="archive-link" href="#projects">전체 프로젝트 <span aria-hidden="true">↓</span></a></div>
  <figure class="feature-cover" aria-label="대표 프로젝트"><div class="lead-viewport">${covers.map(lead).join('')}</div>
    <figcaption><span>대표 프로젝트</span><div class="lead-controls" hidden><button type="button" aria-label="이전 대표 프로젝트" data-dir="-1">←</button><output aria-live="polite" aria-label="현재 대표 프로젝트">01 / 03</output><button type="button" aria-label="다음 대표 프로젝트" data-dir="1">→</button></div></figcaption></figure></section>
  <aside class="enterprise-invite wrap-j" aria-label="학습 로드맵"><div><p>X-Plore 학습 아틀라스</p><h2>공부의 순서를 그리다.</h2><span>929개 자료를 탐색하고, 개발 기초부터 RAG와 에이전트까지 8단계로 연결합니다.</span></div><a href="study/x-plore/">학습 로드맵 열기</a></aside>
  ${readerHome(projects,esc)}
  <aside class="enterprise-invite wrap-j" aria-label="다음 프로젝트 실험"><div><p>기업 업무 오케스트레이션</p><h2>일별 정산 차이 검토함</h2><span>주문은 하나인데 부분취소는 두 건이다. 두 원장에서 어떤 거래가 빠졌는지 찾아보자.</span></div><a href="lab/settlement/">실험 열기 <span aria-hidden="true">→</span></a></aside>
  <section id="notes" class="secondary-notes wrap-j"><div class="index-heading"><h2>개발 노트 <sup>${pad(notes.length)}</sup></h2><a href="lab/">PR 검토 데모 ↗</a></div>
    <ul>${notes.map(n=>`<li><a href="notes/${esc(n.slug)}/"><small>${esc(n.category)}</small><strong>${esc(n.title)}</strong><span aria-hidden="true">↗</span></a></li>`).join('')}</ul></section></main>`;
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
