import { cases, createCase } from '../lab/settlement/settlement.mjs';
import { renderReport, renderHistory } from '../lab/settlement/demo.mjs';

export function settlementDemo() {
  const state = createCase();
  return `<section id="settlement-demo" class="settlement-demo" data-settlement-demo aria-labelledby="settlement-demo-title">
    <h2 id="settlement-demo-title">두 원장 대조하기</h2>
    <p class="recon-intro">주문 두 건의 승인과 부분취소 네 줄을 정산 명세와 맞춰 보세요. 기업의 공개 정산 자료를 참고해 독립적으로 설계한 가상 예시입니다. 새로고침하면 실행 이력이 초기화됩니다.</p>
    <fieldset class="recon-picker" data-recon-controls hidden><legend>확인할 정산 자료</legend><div>${Object.entries(cases).map(([id,s])=>
      `<label><input type="radio" name="recon-case" autocomplete="off" value="${id}" ${id===state.caseId?'checked':''}><span>${s.label}</span></label>`).join('')}</div></fieldset>
    <div class="recon-frame"><div data-recon-report>${renderReport(state)}</div>
      <div class="recon-actions" data-recon-controls hidden>
        <h4>검토 작업</h4><p data-recon-help></p>
        <div><button type="button" data-recon-action="acknowledge">차이 확인</button>
          <button type="button" data-recon-action="correct">정정 명세로 다시 대사</button>
          <button type="button" data-recon-action="rerun">같은 자료로 다시 대사</button></div>
        <p class="recon-error" role="alert" data-recon-error hidden></p>
      </div><div class="recon-history" data-recon-history>${renderHistory(state)}</div>
    </div><p class="recon-live" role="status" aria-live="polite" aria-atomic="true" data-recon-live></p>
  </section>`;
}
