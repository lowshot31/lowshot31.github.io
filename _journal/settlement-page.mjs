import { enterpriseResearch } from './enterprise-research.mjs';
import { settlementDemo } from './settlement-demo.mjs';
import { readFile } from 'node:fs/promises';

export async function settlementPage(esc) {
  const code = await readFile(new URL('../lab/settlement/settlement.mjs',import.meta.url),'utf8');
  const lines = code.split(/\r?\n/);
  const start = lines.findIndex(line=>line.includes("let status = 'matched'"));
  const end = lines.findIndex((line,i)=>i>start && line.includes("status = 'amount'"));
  if (start<0 || end<=start) throw Error('정산 판정 분기의 발췌 범위를 확인하세요.');
  return `<main id="main" class="enterprise-page wrap-j tint-blue" tabindex="-1">
    <header class="enterprise-hero"><a class="back-link" href="../../#projects">← 프로젝트 열람실</a>
    <p>기업 업무 오케스트레이션 실험</p><h1>일별 정산 차이 검토함</h1>
    <div>주문서에는 두 번의 부분취소가 남았는데 결제사의 정산표에는 한 번만 보인다. 합성 원장 두 벌을 대조하고, 어느 거래를 담당자가 다시 봐야 하는지 확인해 보자.</div>
    <nav aria-label="실험 목차"><a href="#workbench">원장 대조 실행 ↓</a><a href="#research">기업 사례 3가지 비교</a><a href="#roadmap">다음 구현 단계</a></nav></header>
    <div id="workbench">${settlementDemo()}</div>
    <section class="source-gallery" id="decision-code"><h2>차이를 분류하는 코드</h2><p>원장의 승인과 부분취소를 거래 키로 묶은 뒤 명세 행의 개수부터 확인한다. 두 줄의 합계가 우연히 예상 금액과 같아도 중복 거래로 남기는 이유다.</p>
    <details class="source-block" open><summary>누락·중복·금액 차이의 판정 순서</summary><div class="source-inside"><div class="source-caption"><b>JavaScript</b><span>settlement.mjs · L${start+1}–${end+1}</span></div><pre tabindex="0" aria-label="정산 거래 분류 코드"><code>${esc(lines.slice(start,end+1).join('\n'))}</code></pre></div></details></section>
    ${enterpriseResearch()}</main>`;
}
