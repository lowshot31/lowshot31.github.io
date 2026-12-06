import { caseFigures } from './visuals.mjs';
import { architectures, architectureSection, technologySection } from './architecture.mjs';
export const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const featured = ['note-pilot','orchestra','gidne'];
const themePicker = `<label class="theme-picker" hidden><span aria-hidden="true">◐</span><select data-theme-select aria-label="화면 테마"><option value="auto">시스템</option><option value="light">라이트</option><option value="dark">다크</option></select></label>`;
const brand = `<span class="folio-mark" aria-hidden="true"><b></b><b></b><b></b></span><span>lowshot <i>Journal</i></span>`;
export function header(base) {
  return `<a class="j-skip" href="#main">본문으로 건너뛰기</a><header class="folio-nav"><div class="wrap-j">
  <a class="folio-brand" href="${base}" aria-label="lowshot Journal 홈">${brand}</a>
  <nav aria-label="주 메뉴"><a href="${base}#projects">프로젝트</a><a href="${base}#notes">개발 노트</a>${themePicker}</nav></div></header>`;
}
export function footer(base) {
  return `<footer class="folio-footer"><div class="wrap-j"><a class="folio-brand" href="${base}">${brand}</a><nav aria-label="푸터"><a href="${base}#projects">프로젝트</a><a href="https://github.com/lowshot31">GitHub ↗</a><a href="#top">맨 위로 ↑</a></nav></div></footer>`;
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
function entry(p) {
  const sourceRepos = p.sources.map(s=>new URL(s.url).pathname.split('/')[2] || '');
  const choices = architectures[p.slug]?.technology?.map(choice=>choice.name) ?? [];
  return `<li class="index-entry tint-${esc(p.accent)}" data-search="${esc([p.slug,p.name,p.kind,p.headline,p.summary,...sourceRepos,...p.stack,...choices].join(' ').toLowerCase())}">
    <a class="index-story" href="${url(p)}"><span class="index-key" aria-hidden="true"></span><span class="index-main"><small>${esc(p.kind)}</small><strong>${esc(p.name)}</strong><span>${esc(p.headline)}</span></span><span class="index-stack">${esc(p.stack.slice(0,2).join(' / '))}</span></a><span class="index-shortcuts"><a class="index-design" href="${url(p)}#architecture" aria-label="${esc(p.name)} 아키텍처 설계">설계도 <span aria-hidden="true">↗</span></a><a class="index-design" href="${url(p)}#technology" aria-label="${esc(p.name)} 기술 선택과 검토">기술 선택 <span aria-hidden="true">↗</span></a></span></li>`;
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
  <section id="projects" class="project-index"><div class="wrap-j"><div class="index-heading">
    <h2>프로젝트 <sup>${pad(projects.length)}</sup></h2><label class="index-search" hidden><span aria-hidden="true">⌕</span><input type="search" placeholder="이름 또는 기술로 찾기" aria-label="프로젝트 이름 또는 기술 검색"></label></div>
    <p class="index-result j-sr" aria-live="polite"></p><ul class="index-grid">${projects.map(entry).join('')}</ul><p class="no-results" hidden>일치하는 프로젝트가 없습니다. 다른 이름이나 기술로 검색해 보세요.</p>
  </div></section>
  <section id="notes" class="secondary-notes wrap-j"><div class="index-heading"><h2>개발 노트 <sup>${pad(notes.length)}</sup></h2><a href="lab/">PR 검토 데모 ↗</a></div>
    <ul>${notes.map(n=>`<li><a href="notes/${esc(n.slug)}/"><small>${esc(n.category)}</small><strong>${esc(n.title)}</strong><span aria-hidden="true">↗</span></a></li>`).join('')}</ul></section></main>`;
}
function sourceItem(source) {
  const link = new URL(source.url);
  if (link.protocol !== 'https:') throw Error('공개 원문은 HTTPS 링크여야 합니다.');
  const parts = link.pathname.split('/').filter(Boolean);
  const rev = parts.find(p=>/^[a-f\d]{40}$/i.test(p));
  const target = link.hostname === 'github.com' ? parts.slice(0,2).join('/') : link.hostname;
  return `<li><a href="${esc(link.href)}"><span><small>${esc(target)}${rev?' · '+rev.slice(0,7):''}</small><b>${esc(source.label)}</b></span><i aria-hidden="true">↗</i></a></li>`;
}
export function casePage(p, next) {
  const {main,detail} = caseFigures(p.slug,esc);
  const anchors = p.sections.map((s,i)=>`<li><a href="#part-${i+1}">${esc(s.heading)}</a></li>`).join('');
  return `<main id="main" class="case-page tint-${esc(p.accent)}" tabindex="-1"><article>
    <div class="reading-line" aria-hidden="true" hidden></div>
    <header class="case-head wrap-j"><div><a class="back-link" href="../../#projects">← 프로젝트 목록</a><p class="case-category">${esc(p.kind)}</p>
    <h1>${esc(p.name)}</h1><h2>${esc(p.headline)}</h2><p class="case-summary">${esc(p.summary)}</p><ul class="stack-bits" aria-label="사용 기술">${p.stack.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>
    <div class="case-actions"><a class="design-link" href="#architecture">아키텍처 설계 <span aria-hidden="true">↓</span></a><a class="tech-jump" href="#technology">기술 선택과 검토 <span aria-hidden="true">↓</span></a>
    ${p.community?`<a class="community-link" href="${esc(p.community)}">Obsidian 커뮤니티에서 보기 <span aria-hidden="true">↗</span></a>`:''}</div></div>
    ${main}</header>
    <div class="case-layout wrap-j"><nav class="case-toc" aria-label="글 목차"><b>이 글에서</b><ol><li><a href="#architecture">아키텍처 설계</a></li><li><a href="#technology">기술 선택과 검토</a></li><li><a href="#project-story">${esc(p.story.heading)}</a></li>${anchors}<li><a href="#sources">확인한 원문</a></li></ol></nav>
    <div class="case-prose">${architectureSection(p,esc)}${technologySection(p,esc)}<section id="project-story" class="case-section"><h2>${esc(p.story.heading)}</h2>${p.story.body.map(t=>`<p>${esc(t)}</p>`).join('')}${detail}</section>
    ${p.sections.map((s,i)=>`<section id="part-${i+1}" class="case-section"><h2>${esc(s.heading)}</h2>${s.body.map(t=>`<p>${esc(t)}</p>`).join('')}</section>`).join('')}
    <aside class="verification"><b>검토 범위</b><p>${esc(p.limit)}</p></aside>
    <section class="case-sources" id="sources"><h2>확인한 원문</h2><ul>${p.sources.map(sourceItem).join('')}</ul></section>
    <a class="next-case" href="../${esc(next.slug)}/"><span>다음 프로젝트</span><strong>${esc(next.name)} ↗</strong></a></div></div></article></main>`;
}
