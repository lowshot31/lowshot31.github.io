import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {studyEntries,studyHeadingId} from './study-book.mjs';
import {stages, branches} from './xplore-plan.mjs';
import {buildCurriculum} from './xplore-curriculum.mjs';
const e = value => String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link = ([label,url]) => `<a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(label)}<span class="sr-only"> (새 탭)</span></a>`;

function bookShelf({groups,entryByStage}) {
  const shelves=groups.map(group=>{
    const lessons=group.stages.map(stage=>{
      const {title,description,tags,source_ids}=entryByStage.get(stage);
      const keywords=[stage,...(tags??[]),...(source_ids??[])].join(' ');
      return `<li data-study-keywords="${e(keywords)}"><a href="./${stage}/"><span class="topic-lesson-title">${e(title)}</span><span class="topic-lesson-description">${e(description)}</span></a></li>`;
    }).join('');
    return `<details class="study-topic" id="topic-${group.id}" data-study-topic>`
      + `<summary><span class="topic-name"><span>${e(group.title)}</span><small>${e(group.description)}</small></span><span class="topic-count" data-study-count>${group.stages.length}편</span></summary>`
      + `<ol class="topic-lessons" aria-label="${e(group.title)}의 글">${lessons}</ol></details>`;
  }).join('');
  return `<section class="book-shelf wrap" id="book" aria-labelledby="book-title">
    <div class="section-top"><div><h2 id="book-title">주제별 학습 글</h2><p>분류를 펼치거나 제목·기술·원문 ID로 찾으세요.</p></div><a class="text-link" href="#roadmap">추천 순서 보기</a></div>
    <form class="study-search glass" role="search" aria-label="학습 글 검색" hidden>
      <label for="book-query">학습 글 검색</label><div class="study-search-fields">
        <input id="book-query" type="search" name="study" placeholder="예: SQLite, CUDA, 투 포인터" autocomplete="off">
        <button type="reset" class="reset" aria-label="검색 지우기">지우기</button>
      </div>
    </form>
    <p class="study-results" role="status" aria-atomic="true" data-study-results>${groups.length}개 주제 · ${entryByStage.size}편</p>
    <div class="study-topics">${shelves}</div>
    <p class="empty" data-study-empty hidden>일치하는 학습 글이 없습니다. 검색어를 줄이거나 다른 기술 이름을 입력해 보세요.</p>
  </section>`;
}

function readingPaths({paths,entryByStage}) {
  const cards=paths.slice(1).map(path=>`<details class="reading-path" id="path-${path.id}">
    <summary><span class="topic-name"><span>${e(path.title)}</span><small>${e(path.description)}</small></span><span class="topic-count">${path.stages.length}편</span></summary>
    <div class="reading-path-body"><p><strong>시작 조건</strong> ${e(path.prerequisite)}</p>
    <ol>${path.stages.map(stage=>`<li><a href="./${stage}/">${e(entryByStage.get(stage).title)}</a></li>`).join('')}</ol>
    <p><strong>만들 결과물</strong> ${e(path.outcome)}</p></div>
  </details>`).join('');
  return `<section class="reading-paths wrap" id="paths" aria-labelledby="paths-title"><div class="section-top">
    <div><h2 id="paths-title">목표별 추천 순서</h2><p>기초를 익혔다면 만들고 싶은 결과물에 맞춰 한 경로를 고르세요.</p></div>
    <a class="text-link" href="#branches">심화 해설과 실습</a></div><div class="reading-path-grid">${cards}</div></section>`;
}
async function bodyCoverage(resources){
  const paths=['content/study/xplore-batches/a/coverage.json','content/study/xplore-batches/b/coverage.json','content/study/xplore-batches/c/coverage.json','content/study/xplore-batches/d/coverage.json'];
  const records=new Map();
  for(const path of paths){
    const batch=JSON.parse(await readFile(new URL('../'+path,import.meta.url),'utf8'));
    const add=(item,status)=>{if(!item?.id)return;const id=String(item.id);const prior=records.get(id);const rank=s=>s==='read' ? 4 : s==='partial' ? 3 : s==='short' ? 2 : s==='unavailable' ? 1 : 0;if(!prior||rank(status)>rank(prior))records.set(id,status);};
    for(const item of batch.resources||[]){const status=item.status==='read-body'?'read':item.status==='read-partial'?'partial':item.status==='read-short'?'short':'unread';add(item,status);}
    for(const item of batch.read||[]){const status=String(item.status||'').includes('partial')?'partial':'read';add(item,status);}
    for(const item of batch.notReviewed||[])add(item,'unread');
    for(const item of batch.bodyUnavailable||[])add(item,'unavailable');
    const recordStatus={body_read:'read',body_unavailable:'unavailable',body_short:'short',not_read_yet:'unread'};
    for(const item of batch.records||[])add(item,recordStatus[item.status]??'partial');
    for(const item of batch.bodyRead||[])add(item,'read');
    for(const item of batch.partial||[])add(item,'partial');
    for(const item of batch.notInspected||[])add(item,'unread');
  }
  const missing=resources.filter(resource=>!records.has(String(resource.id))).map(resource=>resource.id);
  if(missing.length)throw Error('Source body coverage is missing catalog IDs: '+missing.slice(0,12).join(', '));
  if(records.size!==resources.length)throw Error(`Source body coverage has ${records.size} unique IDs for ${resources.length} catalog resources`);
  return {read:[...records.values()].filter(x=>x==='read').length,partial:[...records.values()].filter(x=>x==='partial').length,short:[...records.values()].filter(x=>x==='short').length,unavailable:[...records.values()].filter(x=>x==='unavailable').length,unread:[...records.values()].filter(x=>x==='unread').length,statusById:records};
}
export async function buildXplore(root) {
  const script=await readFile(new URL('../study/x-plore/xplore.js',import.meta.url));
  const scriptVersion=createHash('sha256').update(script).digest('hex').slice(0,12);
  const styles=await readFile(new URL('../study/x-plore/xplore-lab.css',import.meta.url));
  const styleVersion=createHash('sha256').update(styles).digest('hex').slice(0,12);
  const data = JSON.parse(await readFile(new URL('./xplore-catalog.json', import.meta.url),'utf8'));
  const entries=await studyEntries();
  const curriculum=buildCurriculum(entries);
  const curriculumAssets=await Promise.all(['curriculum.css','curriculum.js'].map(async filename=>{
    const source=await readFile(new URL('../study/x-plore/'+filename,import.meta.url));
    return filename+'?v='+createHash('sha256').update(source).digest('hex').slice(0,12);
  }));
  const translations=JSON.parse(await readFile(new URL('./xplore-korean.json',import.meta.url),'utf8')).entries;
  const coverage=await bodyCoverage(data.resources);
  const chapterBySource=new Map();
  for(const entry of entries){
    for(const rawId of entry.source_ids??[]){
      const id=String(rawId);
      if(!coverage.statusById.has(id))throw Error(`Unknown source ${id} in ${entry.file}`);
      const stagesForId=chapterBySource.get(id)??new Set();
      stagesForId.add(entry.stage);
      chapterBySource.set(id,stagesForId);
    }
  }
  const unlinkedSources=data.resources.filter(resource=>!chapterBySource.has(String(resource.id)));
  if(unlinkedSources.length)throw Error('Catalog resources have no Korean study chapter: '+unlinkedSources.slice(0,12).map(r=>r.id).join(', '));
  const korean=r=>translations[r.id]?.ko||r.title;
  const branchTitles=new Map(branches.map(b=>[b.stage,b.title]));
  const byId = new Map(data.resources.map(r=>[r.id,r]));
  const catMap = new Map(data.categories.map(c=>[c.id,c]));
  const groups = [...new Set(data.categories.map(c=>c.group))];
  const num = n=>n.toLocaleString('ko-KR');
  const branchCards=branches.map(b=>{
    const path=`./${b.stage}/`;
    const steps=b.order.map((topic,i)=>`<li><a class="branch-step" href="${path}#${studyHeadingId(`${i+1}. ${topic}`)}">${e(topic)}</a></li>`).join('');
    return `<article class="branch" aria-labelledby="${b.stage}-title"><h3 id="${b.stage}-title">${e(b.title)}</h3><p class="branch-start">시작 조건 · ${e(b.start)}</p><ol>${steps}</ol><p>${e(b.reason)}</p><p class="branch-proof"><strong>남길 결과물</strong>${e(b.proof)}</p><a class="branch-read" href="${path}" aria-label="${e(b.title)} 심화 본문 읽기">한국어 본문과 실습 <span aria-hidden="true">↗</span></a></article>`;
  }).join('');
  const chapterLabel={read:'한국어 본문 읽기',partial:'부분 확인 해설과 실습',short:'짧은 원문 해설과 실습',unavailable:'공식 문서 보충 학습',unread:'보충 학습'};
  function studyLinks(resource){
    const id=String(resource.id);
    const chapters=[...chapterBySource.get(id)].sort((a,b)=>Number(branchTitles.has(a))-Number(branchTitles.has(b)));
    return chapters.map(stage=>{
      const label=branchTitles.has(stage)?`${branchTitles.get(stage)} 심화 경로`:chapterLabel[coverage.statusById.get(id)];
      return `<a class="resource-chapter" href="./${e(stage)}/">${e(label)} <span aria-hidden="true">↗</span></a>`;
    }).join(' ');
  }
  const chapters = stages.map((s,i)=>`<details class="chapter" id="${s.id}" ${i===0?'open':''}>
    <summary><span class="step-num">${String(i+1).padStart(2,'0')}</span><span><span class="chapter-title">${s.title}</span><span class="chapter-goal">${s.goal}</span></span><span class="expand" aria-hidden="true">+</span></summary>
    <div class="chapter-body"><div class="chapter-main"><a class="primary chapter-read" href="./${s.id}/">이 단계 본문 읽기 <span aria-hidden="true">↗</span></a><p class="prerequisite"><strong>먼저 알아야 할 것</strong>${s.prerequisite}</p><p>${s.why}</p><h3>이 순서로 익히기</h3><ol class="topic-list">${s.topics.map(t=>`<li>${t}</li>`).join('')}</ol><h3>직접 만들어 볼 것</h3><p>${s.exercise}</p><h3>다음 단계로 가는 기준</h3><ul class="criteria">${s.done.map(d=>`<li>${d}</li>`).join('')}</ul><label class="complete-control" hidden><input type="checkbox" data-complete="${s.id}"><span>완료 기준을 확인했어요</span></label><p class="next-copy">${s.next}</p></div>
    <aside class="chapter-reading"><h3>골라 읽을 자료</h3><ol>${s.resources.map(([id,label])=>{const r=byId.get(id);if(!r)throw Error('Missing resource '+id);return `<li><strong>${e(label)}</strong> ${studyLinks(r)}<details class="resource-original"><summary>원문 제목과 출처</summary><p lang="zh">${e(r.title)}</p>${link(['중국어 원문 확인',r.url])}</details></li>`;}).join('')}</ol><h3>함께 볼 문서</h3><ul>${s.supplement.map(l=>`<li>${link(l)}</li>`).join('')}</ul></aside></div></details>`).join('');
  const resources=data.resources.map(r=>{const cats=r.categories.map(id=>catMap.get(id));return `<li class="resource" data-resource="${e(r.id)}" data-categories="${r.categories.join(' ')}"><div><span class="resource-title">${e(korean(r))}</span><p>${cats.map(c=>e(c.ko)).join(' / ')}</p>${studyLinks(r)}<details class="resource-original"><summary>원문 제목과 출처</summary><p lang="zh">${e(r.title)}</p><a href="${e(r.url)}" target="_blank" rel="noopener noreferrer">중국어 원문 확인 <span class="sr-only">(새 탭)</span></a></details></div><button type="button" class="save" data-save="${e(r.id)}" aria-pressed="false" aria-label="${e(korean(r))} 담기" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v16l-5-3-5 3z"/></svg><span>담기</span></button></li>`;}).join('');
  const html=`<!doctype html>
<html lang="ko" id="top"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="theme-color" content="#101820">
<title>X-Plore 학습 아틀라스 | lowshot Journal</title><meta name="description" content="X-Plore 원본 자료 929개를 연결한 한국어 학습 본문과 예제. 개발 기초부터 RAG·에이전트·운영까지 8단계 로드맵."><link rel="canonical" href="https://lowshot31.github.io/study/x-plore/"><meta property="og:title" content="X-Plore 학습 아틀라스"><meta property="og:description" content="흩어진 학습 자료에 순서와 완료 기준을 더한 나의 공부 지도."><meta property="og:type" content="website"><meta property="og:url" content="https://lowshot31.github.io/study/x-plore/"><link rel="icon" href="../../assets/mark.svg" type="image/svg+xml"><script src="../../assets/theme-init.js"></script><link rel="stylesheet" href="./xplore.css"><link rel="stylesheet" href="./xplore-lab.css?v=${styleVersion}"><link rel="stylesheet" href="./book.css"><link rel="stylesheet" href="./${curriculumAssets[0]}"><link rel="stylesheet" href="../../assets/journal-motion.css"><script defer src="../../assets/journal-motion.js"></script><script defer src="../../assets/theme.js"></script><script defer src="./xplore.js?v=${scriptVersion}"></script><script defer src="./${curriculumAssets[1]}"></script></head>
<body><a class="skip" href="#main">본문으로 건너뛰기</a><div class="site-strip wrap"><a href="../../">← 프로젝트 블로그</a><a href="../../lab/">실행 흐름 실험실 ↗</a></div><header class="mast glass"><a class="brand" href="#top"><span class="atlas-mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M12 2v20M2 12h20M5 5l14 14M5 19L19 5"/></svg></span> X-Plore <span>학습실</span></a><nav aria-label="학습 아틀라스"><a href="#book">주제별 글</a><a href="#roadmap">추천 순서</a><a href="#library">원문 색인</a></nav><label class="theme-picker" hidden><span class="sr-only">화면 테마</span><select data-theme-select aria-label="화면 테마"><option value="auto">시스템</option><option value="light">라이트</option><option value="dark">다크</option></select></label></header>
<main id="main"><div class="learning-stage"><section class="intro wrap"><div class="intro-title"><h1>X-Plore 학습실</h1><p>한국어 학습 글 ${entries.length}편. 필요한 주제를 찾거나 목표별 순서대로 실습해 보세요.</p><div class="intro-actions"><a class="primary" href="#book">주제별 글 찾기</a><a class="secondary glass" href="#roadmap">추천 순서 보기</a></div></div></section></div>
${bookShelf(curriculum)}
<section class="roadmap wrap" id="roadmap" aria-labelledby="roadmap-title"><div class="section-top"><div><h2 id="roadmap-title">AX·LLM 서비스 기본 8단계</h2><p>작은 프로그램에서 시작해 API, 검색, RAG, 자동화와 에이전트를 차례로 연결합니다.</p></div><a class="text-link" href="#paths">목표별 추천 순서</a></div>
<div class="route-map"><div class="map-heading"><span><i aria-hidden="true"></i> 학습 경로</span><span>기초 → 응용 → 완성</span></div><div class="route-canvas"><svg class="route-lines" viewBox="0 0 1120 292" preserveAspectRatio="none" aria-hidden="true"><path class="route-base" d="M140 45H980Q1100 45 1100 118T980 191H140"/><path class="route-start" d="M140 45H420"/></svg><ol class="route-nodes">${stages.map((s,i)=>`<li><a href="#${s.id}" data-stage="${s.id}"><span class="route-number">${String(i+1).padStart(2,'0')}</span><span class="route-label">${s.title}</span><span class="route-caption">${s.short}</span></a></li>`).join('')}</ol></div></div>
<div class="journey-bar glass" hidden><div><span id="progress-label">완료한 단계 0 / 8</span><progress id="progress" max="8" value="0" aria-labelledby="progress-label"></progress></div><a href="#foundation" id="continue">이어서 공부하기</a><button id="export" type="button">기록 내보내기</button></div><p class="storage-note" id="storage-note">기간보다 완료 기준을 중심으로 설계했습니다. 순서·실습은 원저자의 공식 커리큘럼이 아닌 편집 제안입니다.</p></section>
${readingPaths(curriculum)}
<section class="curriculum wrap" aria-labelledby="curriculum-title"><div class="section-top"><div><h2 id="curriculum-title">읽고, 만들고, 설명하기</h2><p>단계별 선수 지식과 실습, 스스로 확인할 완료 기준.</p></div><span class="quiet">AX·LLM 응용 개발 중심</span></div>${chapters}</section>
<section class="branches wrap" id="branches" aria-labelledby="branches-title"><div class="section-top"><div><h2 id="branches-title">심화 학습 경로</h2><p>관심 분야를 고르고, 단계별 한국어 해설과 예제를 읽어 보세요.</p></div></div><div class="branch-grid">${branchCards}</div></section>
<section class="library wrap" id="library" aria-labelledby="library-title"><div class="section-top"><div><h2 id="library-title">원문 색인</h2><p>${num(data.resources.length)}개 자료를 한국어 학습 본문과 실습에 연결했습니다. 주제, 도구 이름, 원문 ID로 찾아보세요.</p></div><a class="text-link" href="#category-map">82개 분류 보기</a></div>
<form class="filters glass" id="filters" hidden role="search"><label class="query"><span>자료 검색</span><input type="search" id="search" placeholder="예: RAG, Python, 검색, 운영체제" autocomplete="off"></label><label><span>학습 분야</span><select id="group"><option value="">전체 분야</option>${groups.map(g=>`<option>${g}</option>`).join('')}</select></label><label><span>원본 분류</span><select id="category"><option value="">전체 분류</option>${data.categories.map(c=>`<option value="${c.id}">${c.ko} (${c.count})</option>`).join('')}</select></label><label class="saved-only"><input type="checkbox" id="saved-only"><span>담은 자료</span></label><button type="reset" class="reset">필터 초기화</button></form>
<div class="results-meta"><output id="result-count" aria-live="polite">${num(data.resources.length)}개 자료</output><span>같은 주제의 원문은 한 편에 묶여 있습니다.</span></div><p class="empty" id="empty" hidden>조건에 맞는 자료가 없습니다. 검색어를 줄이거나 필터를 초기화해 보세요.</p><ul class="resource-list" id="resource-list">${resources}</ul><nav class="pagination" aria-label="자료 목록 페이지" hidden><button type="button" id="prev">이전</button><span id="page-label"></span><button type="button" id="next">다음</button></nav>
<details class="category-map" id="category-map"><summary>원본 분류 전체와 한국어 안내</summary><p>분류별 숫자는 링크 등장 횟수입니다. 한 글이 여러 분류에 속하므로 합계는 고유 자료 수보다 큽니다. 비어 있는 분류도 그대로 남겼습니다.</p><div class="category-grid">${data.categories.map(c=>`<a href="?category=${c.id}#library"><span>${c.ko}<small lang="zh">${e(c.name)}</small></span><b>${c.count}</b></a>`).join('')}</div></details></section>
<section class="analysis wrap" id="analysis" aria-labelledby="analysis-title"><div class="section-top"><div><h2 id="analysis-title">이 목록을 어떻게 읽었는가</h2><p>풍부한 탐색 기록을, 따라갈 수 있는 학습 경로로 바꾸는 기준.</p></div></div><div class="analysis-grid"><article><h3>분류는 과목이 아니다</h3><p>82개 제목에는 언어, 제품, 프로젝트, 도구, 개인 메모가 섞여 있습니다. Python은 기초 문법보다 라이브러리와 성능 분석 사례가 많고, K8s·Java·모바일 항목은 개별 사례 중심입니다. 분류가 있다는 이유로 완결된 강의라고 판단하지 않았습니다.</p></article><article><h3>중복은 지식의 연결이다</h3><p>${num(data.occurrences)}건의 링크 등장을 URL로 합치면 ${num(data.resources.length)}개가 됩니다. 반복 등장 ${num(data.occurrences-data.resources.length)}건을 제거했지만, 여러 분야에 걸친 소속은 모두 보존했습니다. 링크 수를 학습량이나 난이도로 읽지 않습니다.</p></article><article><h3>최신 도구보다 남는 원리</h3><p>원본 README 색인의 마지막 갱신 표기는 2025년 12월 5일입니다. 저장소 전체의 갱신 시점과 같지 않습니다. 모델명·라이브러리 API·설정은 현재 공식 문서와 대조하고, 데이터 흐름·오류 처리·평가 같은 원리를 먼저 학습합니다.</p></article><article><h3>공부의 단위는 작은 결과물</h3><p>웹과 데이터, AI, 시스템, 알고리즘을 모두 동시에 시작하면 진도를 판단하기 어렵습니다. CLI→API→검색→RAG처럼 이전 결과물을 확장하고, 테스트와 설명이 가능한 시점에 다음 단계로 넘어갑니다.</p></article></div>
<details class="method"><summary>조사 범위, 자료의 빈틈과 최신 문서</summary><div><h3>무엇을 확인했나요?</h3><p>원문 본문 확인 ${num(coverage.read)}건, 짧은 글 ${num(coverage.short)}건, 부분 확인 ${num(coverage.partial)}건, 접근 불가 ${num(coverage.unavailable)}건, 미열람 ${num(coverage.unread)}건을 기록했습니다.</p><p>X-Plore의 고정 리비전 <code>${data.revision.slice(0,12)}</code>에서 전체 파일 트리, README의 Map 전체, 저장소 목록, Re:Algo 학습 글, data/link.md를 읽었습니다. GitHub Agent README는 별도로 확인했습니다. 저장소 목록의 총수·개인 프로젝트 수는 문서 내부에서도 표기가 달라 이 페이지의 통계에 섞지 않았습니다.</p><p>학습 원고의 출처에 원문 ID와 링크를 표시했습니다. 가까운 주제의 여러 원문을 한 장에 묶고 실습과 확인 문제를 새로 작성했습니다. 원문이 짧거나 일부만 확인된 곳에는 확인 범위를 표시했습니다. 원문이 열리지 않은 항목은 공식 문서 기반 보충 학습으로 표시합니다.</p><h3>보완해서 공부할 부분</h3><ul><li>언어 입문, HTTP 인증, SQL 기초는 공식 튜토리얼로 보완합니다.</li><li>RAG의 검색 평가, 근거 일치, 문서 권한과 버전 관리는 작은 실험으로 연결합니다.</li><li>MCP는 도구 연결뿐 아니라 인증·권한과 신뢰 경계를 함께 읽습니다.</li><li>평가 세트, 배포 확인, 관측과 롤백은 각 프로젝트에서 직접 만들어 봅니다.</li><li>원본의 특정 서비스 우회·비공식 계정 도구는 추천 학습 경로에 포함하지 않았습니다. 전체 색인은 원본 제목을 보존합니다.</li></ul><h3>2026년 12월 6일 확인한 공식 문서</h3><ul><li>${link(['Apple Materials','https://developer.apple.com/design/human-interface-guidelines/materials'])}: 글라스는 탐색·조작 계층에, 긴 내용은 안정된 읽기 표면에 적용했습니다.</li><li>${link(['Anthropic: Building effective agents','https://www.anthropic.com/research/building-effective-agents'])}: 고정 워크플로와 모델 주도 실행을 구분하는 개념 자료입니다. 본문이 2024년 글의 도구 변화도 명시하고 있어 최신 SDK 설명서로 취급하지 않습니다.</li><li>${link(['LangGraph Persistence','https://docs.langchain.com/oss/python/langgraph/persistence'])}: 체크포인터의 실행 상태와 장기 저장소의 역할을 나눠 읽습니다.</li><li>${link(['MCP Security Best Practices','https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices'])}: 현재 문서가 설명하는 인증 경계와 도구 연결 위험을 확인합니다.</li></ul><h3>갱신 방법</h3><p>이 페이지는 검토 시점의 정적 스냅샷입니다. 원본의 새 리비전으로 색인을 다시 생성할 때 URL 기준으로 중복을 합치고, 추천 자료의 존재와 단계별 연결을 다시 확인합니다. 자동으로 최신 자료를 가져오는 서비스는 아닙니다.</p></div></details></section>
</main><footer class="wrap"><div><a class="brand" href="../../">lowshot <span>Journal</span></a><p>탐색은 넓게. 이해는 한 단계씩.</p></div><div><p>원본 자료 ${link(['lvy010 / X-Plore',data.source])}<br>검토 기준 2026.12.06 / ${data.revision.slice(0,7)}</p><a href="#top">처음으로</a></div></footer><script type="application/json" id="catalog-meta">${JSON.stringify({categories:data.categories,stages:stages.map(s=>({id:s.id,title:s.title}))}).replace(/</g,'\\u003c')}</script></body></html>`;
  const dir=new URL('../study/x-plore/', import.meta.url);await mkdir(dir,{recursive:true});await writeFile(new URL('index.html',dir),html);
  console.log(`X-Plore: ${data.categories.length}개 분류, ${data.resources.length}개 자료, ${stages.length}단계`);
}
