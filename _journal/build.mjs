import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { codexNotes } from './codex-notes.mjs';
import { queueNote } from './queue-note.mjs';
import { orchestraNote } from './orchestra-note.mjs';
import { articleBody } from './article.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const site = 'https://lowshot31.github.io';
const posts = [codexNotes[0], codexNotes[1], queueNote, orchestraNote];
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const arrow = '<span aria-hidden="true">↗</span>';
const symbols = [
  '<path d="M6 25v-7q0-5 5-5h9q4 0 4-5V5M6 18v-5q0-5 5-5h2"/><circle cx="6" cy="25" r="2"/><circle cx="24" cy="5" r="2"/><circle cx="13" cy="8" r="2"/>',
  '<path d="M3 16h5l4-8 6 16 4-10 2 2h5"/>',
  '<path d="M5 8h15M5 15h10M5 22h7M20 17l4-4 4 4M24 14v6q0 5-5 5h-3"/>',
  '<path d="m16 3 11 13-11 13L5 16Z"/><path d="m11 16 3 3 7-7"/>',
];
function motif(index) {
  return `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${symbols[index]}</svg>`;
}
const profile = 'https://github.com/lowshot31';
function header(base) {
  return `<a class="j-skip" href="#main">본문으로 건너뛰기</a>
  <header class="j-header"><div class="wrap-j j-header-in">
  <a class="j-brand" href="${base}" aria-label="Workbench Journal 홈"><span class="j-logo">${motif(0)}</span><span>Workbench <i>Journal</i></span></a>
  <nav aria-label="주 메뉴"><a href="${base}#notes" aria-label="개발 노트"><span class="j-nav-prefix">개발</span> 노트</a><a href="${base}lab/" aria-label="실행 데모"><span class="j-nav-prefix">실행</span> 데모</a><a class="j-git" href="${profile}">GitHub ${arrow}</a></nav></div></header>`;
}
function footer(base) {
  return `<footer class="j-footer"><div class="wrap-j"><div><a class="j-brand" href="${base}"><span class="j-logo">${motif(0)}</span>Workbench <i>Journal</i></a><p>lowshot31의 AX Workbench 개발 기록</p></div><nav aria-label="푸터"><a href="${base}#notes">개발 노트</a><a href="${profile}">GitHub ${arrow}</a><a href="#top">맨 위로 ↑</a></nav></div></footer>`;
}
const origins = ['openai/codex', 'openai/codex', 'github/docs · cli/cli', 'lowshot31/Orchestra-Game-Spec'];
const groups = ['실행', '실행', '복구', '복구'];
function noteRow(post, index) {
  return `<li data-topic="${groups[index]}"><a class="j-row" href="notes/${post.slug}/">
  <span class="j-glyph j-glyph-${index}">${motif(index)}</span>
  <span class="j-row-copy"><span class="j-topic">${escape(post.category)}</span><strong>${escape(post.title)}</strong><span class="j-deck">${escape(post.deck)}</span></span>
  <span class="j-repository">${origins[index]}</span><span class="j-row-arrow" aria-hidden="true">↗</span></a></li>`;
}
function home() {
  return `<main id="main" tabindex="-1">
  <section class="j-cover" aria-labelledby="j-title">
    <img class="j-cover-art" src="assets/parallel-glass.webp" width="1536" height="1024" alt="" fetchpriority="high">
    <div class="wrap-j j-cover-layout"><div class="j-cover-copy">
      <p class="j-kicker"><span></span> AX Workbench 개발 노트</p>
      <h1 id="j-title">두 리뷰어 중 <br>누가 끝났을까<i>?</i></h1>
      <p class="j-cover-intro">PR 하나를 두 에이전트에 맡기면 누가 일을 받았고, 누가 답을 냈는지 어떻게 알 수 있을까? Codex 소스에서 두 순간을 찾아봤다.</p>
      <a class="j-primary" href="notes/parallel-review/">첫 번째 노트 읽기 <span aria-hidden="true">↗</span></a>
    </div></div>
    <div class="j-cover-foot"><div class="wrap-j"><span><b>글</b> lowshot31</span><span>openai/codex <span class="j-slash">/</span> v0.137.0</span></div></div>
  </section>
  <section class="j-archive" id="notes" aria-labelledby="j-archive-title"><div class="wrap-j">
    <div class="j-archive-head"><h2 id="j-archive-title">개발 노트<sup>${String(posts.length).padStart(2,'0')}</sup></h2>
    <div class="j-filters" aria-label="노트 주제" role="group" hidden>${['전체','실행','복구'].map((name,i)=>`<button type="button" data-filter="${name}" aria-pressed="${i === 0}">${name}</button>`).join('')}</div></div>
    <span id="j-results" class="j-sr" aria-live="polite"></span><ul class="j-list">${posts.map(noteRow).join('')}</ul>
  </div></section>
  <section class="j-lab" aria-labelledby="j-lab-title"><div class="wrap-j j-lab-inner">
    <div><p class="j-kicker"><span></span> 브라우저 시뮬레이션</p><h2 id="j-lab-title">한 갈래만<br>다시 실행해 보기.</h2><p>테스트 검토를 다시 돌리면, 먼저 끝난 변경 검토는 어떻게 될까?</p><a class="j-primary" href="lab/#simulate">PR 검토 체험 ${arrow}</a></div>
    <figure class="j-trace" aria-label="선택 재시도 예시"><figcaption>PR 검토 <span>재시도 시나리오</span></figcaption><ol><li><i></i><b>변경 검토</b><span>결과 유지</span></li><li><i></i><b>테스트 검토</b><span>실패 → 재시도</span></li><li><i></i><b>종합 결과</b><span>두 검토 합류</span></li></ol></figure>
  </div></section></main>`;
}
function documentFor({ title, description, path = '', markup, article = false }) {
  const base = article ? '../../' : './';
  const canonical = site + '/' + path;
  return `<!doctype html>
<html lang="ko" id="top"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)}</title><meta name="description" content="${escape(description)}"><meta name="theme-color" content="#18171b">
<link rel="canonical" href="${canonical}"><meta property="og:url" content="${canonical}"><meta property="og:locale" content="ko_KR"><meta property="og:type" content="${article?'article':'website'}"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}"><meta property="og:image" content="${site}/assets/parallel-glass.webp">
<link rel="icon" href="${base}assets/mark.svg" type="image/svg+xml"><link rel="stylesheet" href="${base}assets/journal.css">${article?`<link rel="stylesheet" href="${base}assets/article.css">`:''}
<script defer src="${base}assets/journal.js"></script></head><body class="shell${article?' article-page':''}">${header(base)}${markup}${footer(base)}</body></html>\n`;
}
async function write(path, content) {
  const target = resolve(root, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, content);
}
await write('index.html', documentFor({title:'Workbench Journal · lowshot31의 개발 노트', description:'Codex 병렬 검토, 작업 대기열, 중단과 승인 복구를 GitHub 코드에서 살펴보는 AX Workbench 개발 블로그.', markup:home()}));
for (const post of posts) {
  const path = `notes/${post.slug}/`;
  await write(path + 'index.html', documentFor({title:post.title+' · Workbench Journal', description:post.deck, path, markup:articleBody(post,posts), article:true}));
}
console.log(`홈과 글 ${posts.length}편 생성`);
