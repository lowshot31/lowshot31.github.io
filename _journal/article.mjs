import { noteEvidence } from './note-evidence.mjs';

const nextLinks = {
  'parallel-review': ['../../lab/#simulate', '모의 PR에서 두 리뷰어의 상태 보기'],
  'turn-timeline': ['#proof-interrupt-test', '중단 시점에 따라 달라지는 테스트 결과 읽기'],
  'retry-the-failed-branch': ['../../lab/#simulate', '모의 PR에서 실패한 검토 다시 실행하기'],
  'orchestra-approval': ['../../projects/orchestra/#architecture', 'Orchestra 프로젝트의 역할 분담과 승인 흐름 보기'],
};

const diagrams = {
  'parallel-review': {
    title: 'PR 한 건을 두 관점에서 검토하는 예',
    input: '부모 Codex', inputDetail: 'PR 변경 범위',
    branches: [['변경 영향 검토', '결과 도착'], ['테스트 검토', '진행 중']],
    result: '종합 검토', resultDetail: '두 결과를 기다림',
    caption: '자식 스레드가 생긴 시점과 검토 결과가 도착한 시점은 다르다.',
  },
  'turn-timeline': {
    title: '중단 요청 뒤 화면이 바뀌는 순서',
    stages: [['진행 중', 'turn/started'], ['중단 요청 중', '사용자가 중지 선택'], ['중단됨', 'interrupted 수신']],
    caption: '같은 실행 ID의 turn/completed에서 최종 상태를 확인한다.',
  },
  'retry-the-failed-branch': {
    title: '같은 커밋에서 실패한 검토를 재시도하는 예',
    input: '같은 커밋', inputDetail: '최초 실행과 같은 SHA',
    branches: [['변경 검토', '기존 결과 보존'], ['테스트 검토', '실패한 검토 재시도']],
    result: '요약 다시 작성', resultDetail: '두 결과 반영',
    caption: '실패한 검토와 그 결과를 읽는 후속 단계가 재실행 대상이다.',
  },
  'orchestra-approval': {
    title: 'Tutti의 높은 위험도 승인 흐름',
    input: '위험도 판정', inputDetail: '높음',
    branches: [['승인 선택', '추가 의견 없이 진행'], ['수정 의견 제출', '의견을 수정안에 반영']],
    result: '최종 명세 작성', resultDetail: '선택한 경로로 진행',
    caption: '사람이 선택한 경로로 이어진다. 봇의 대기 목록은 메모리에 보관된다.',
  },
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function formatParagraph(value) {
  const identifiers = /\b(?:[a-z]+\/[a-z]+|clientUserMessageId|expectedTurnId|receiverThreadIds?|collabAgentToolCall|collabToolCall|agentsStates|pending_stages|cancel-in-progress|turnId)\b/g;
  return escapeHtml(value).replace(identifiers, token => `<code>${token}</code>`);
}

function diagramNode(title, detail, className = '') {
  return `<div class="art-node ${className}"><strong>${escapeHtml(title)}</strong><span>${escapeHtml(detail)}</span></div>`;
}

function drawDiagram(slug) {
  const item = diagrams[slug];
  if (!item) return '';
  const flow = item.stages
    ? item.stages.map(([title, detail], i) => diagramNode(title, detail, i === 1 ? 'art-node-accent' : '')).join('')
    : [
        diagramNode(item.input, item.inputDetail),
        `<div class="art-lanes">${item.branches.map(([title, detail]) => diagramNode(title, detail)).join('')}</div>`,
        diagramNode(item.result, item.resultDetail),
      ].join('');

  return `<figure class="art-diagram">
    <figcaption><strong>${escapeHtml(item.title)}</strong></figcaption>
    <div class="art-flow ${item.stages ? 'art-linear' : 'art-branch'}">${flow}</div>
    <p>${formatParagraph(item.caption)}</p>
  </figure>`;
}

function sourceDetails(source) {
  const evidence = noteEvidence[source.url];
  if (!evidence) throw new Error('개발 노트의 원문 해설을 확인하세요. ' + source.url);
  const url = new URL(source.url);
  const [, owner, repo, , revision, ...path] = decodeURIComponent(url.pathname).split('/');
  const location = `${owner}/${repo} · ${path.join('/')}${decodeURIComponent(url.hash)} · ${revision}`;
  return {
    ...evidence,
    label: source.label,
    html: `<details class="proof"><summary>${escapeHtml(source.label)}</summary>
      <div class="proof-body" id="proof-${evidence.id}" tabindex="-1"><p>${formatParagraph(evidence.text)}</p>
      <small class="proof-path">${escapeHtml(location)}</small></div></details>`,
  };
}

export function articleBody(post, posts) {
  const proofs = post.sources.map(sourceDetails);
  const sectionList = post.sections.map((section, i) => ({
    ...section, id: `section-${i + 1}`, proof: proofs.find(proof => proof.section === i + 1),
  }));
  const toc = [...sectionList, { id: 'sources', heading: '코드와 문서에서 확인한 내용' }].map(section =>
    `<li><a href="#${section.id}">${escapeHtml(section.heading)}</a></li>`).join('');
  const sections = sectionList.map(section =>
    `<section id="${section.id}" class="art-section"><h2>${escapeHtml(section.heading)}</h2>
      ${section.body.map(paragraph => `<p>${formatParagraph(paragraph)}</p>`).join('')}
      ${section.proof ? `<a class="art-proof-link" href="#proof-${section.proof.id}">근거 읽기 · ${escapeHtml(section.proof.label)}</a>` : ''}
    </section>`).join('');
  const otherPosts = posts.filter(candidate => candidate.slug !== post.slug);
  const moreNotes = otherPosts.map(sibling =>
    `<li><a href="../${encodeURIComponent(sibling.slug)}/">
      <span class="art-related-cat">${escapeHtml(sibling.category)}</span>
      <strong>${escapeHtml(sibling.title)}</strong><span aria-hidden="true">→</span>
    </a></li>`).join('');
  const [nextHref, nextLabel] = nextLinks[post.slug];

  return `<main id="main" tabindex="-1" class="art-page">
    <article aria-labelledby="art-title" class="wrap-j">
      <header class="art-lead">
        <nav class="art-path" aria-label="현재 위치"><a href="../../">블로그 홈</a><span aria-hidden="true">/</span><span>${escapeHtml(post.category)}</span></nav>
        <h1 id="art-title">${escapeHtml(post.title)}</h1>
        <p>${escapeHtml(post.deck)}</p>
        <div class="art-byline">lowshot31 <span aria-hidden="true">·</span> <time datetime="${escapeHtml(post.published)}">${escapeHtml(post.published.replaceAll('-', '. '))}.</time></div>
      </header>
      <div class="art-layout">
        <nav aria-label="글 목차" class="art-toc"><h2>이 글의 목차</h2><ol>${toc}</ol></nav>
        <div class="art-reading">
          ${drawDiagram(post.slug)}
          ${sections}
          <aside class="art-next"><h2>다음 실험</h2><p>${formatParagraph(post.nextStep)}</p><a href="${escapeHtml(nextHref)}">${escapeHtml(nextLabel)} <span aria-hidden="true">→</span></a></aside>
          <section id="sources" class="art-sources"><h2>코드와 문서에서 확인한 내용</h2><div class="proof-list">${proofs.map(proof => proof.html).join('')}</div></section>
        </div>
      </div>
    </article>
    ${moreNotes ? `<section class="art-more wrap-j" aria-labelledby="art-more-title"><h2 id="art-more-title">다른 개발 노트</h2><ul>${moreNotes}</ul></section>` : ''}
  </main>`;
}
