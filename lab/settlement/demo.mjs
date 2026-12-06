import { cases, createCase, applyAction, statusNames, deposit } from './settlement.mjs';

const digits = new Intl.NumberFormat('ko-KR');
const money = value => digits.format(value) + '원';
const signed = value => (value > 0 ? '+' : '') + money(value);
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function historyLine(event) {
  if (event.kind === 'acknowledge') return `검토자가 ${esc(event.key)} 차이를 확인함 · 금액 유지`;
  return `${event.run}차 대사 · 명세 v${event.revision}${event.corrected ? ' 정정본' : ''} · 차이 ${event.issues}건 · 새 검토 ${event.newCount}건`;
}

function transactionRow(row, state) {
  const tx = row.tx;
  const firstLine = tx ? `${esc(tx.order)} · ${esc(tx.payment)} · ${esc(tx.type)}` : '정산 명세에만 존재';
  const acknowledged = row.status !== 'matched' && state.acknowledged.includes(row.token);
  const entries = row.entries.map(money).join(' + ');
  const note = row.status === 'duplicate' ? `같은 키로 ${row.entries.length}행 수신 · ${entries}` : '';
  const noteHtml = note ? `<small class="recon-row-note">${esc(note)}</small>` : '';
  const reviewHtml = row.status !== 'matched' ? `<p class="recon-review-mark">${acknowledged ? '검토자 확인됨 · 차이 남음' : '검토 대기'}</p>` : '';
  return `<li class="recon-row" data-recon-status="${row.status}" data-recon-key="${esc(row.key)}">
    <div class="recon-transaction"><b>${esc(row.key)}</b><small>${firstLine}</small></div>
    <dl class="recon-amounts">
      <div><dt>내부 예상</dt><dd>${tx ? money(row.expected) : '거래 없음'}</dd></div>
      <div><dt>정산 명세</dt><dd>${row.entries.length ? money(row.reported) : '행 없음'}</dd></div>
    </dl>
    <div class="recon-verdict"><strong>${esc(statusNames[row.status])}</strong><span>${signed(row.difference)}</span></div>
    ${noteHtml}${reviewHtml}</li>`;
}

export function renderReport(state) {
  const scenario = cases[state.caseId];
  const { report } = state;
  const stat = (label, value, attr='') => `<div><dt>${label}</dt><dd ${attr}>${value}</dd></div>`;
  return `<div class="recon-view-head"><div><span class="recon-revision">정산 명세 v${state.revision}</span>
      <h3>${esc(scenario.label)} <small>· 차이 ${report.issues.length}건</small></h3></div>
      <span class="recon-run" data-recon-run>${state.runCount}차 대사</span></div>
    <p class="recon-description">${esc(state.revision===2 ? scenario.correction : scenario.description)}</p>
    <dl class="recon-metrics">
      ${stat('내부 예상 합계', money(report.expected))}
      ${stat('받은 명세 합계', money(report.reported))}
      ${stat('명세 − 내부 예상', signed(report.variance),'data-recon-variance')}
    </dl>
    <div class="recon-rows-heading"><h4>거래별 대조</h4><small>원 단위 · 차이 = 명세 − 예상</small></div>
    <ol class="recon-rows">${report.rows.map(r=>transactionRow(r,state)).join('')}</ol>
    <p class="recon-bank" data-recon-bank><b>모의 계좌 입금</b> ${esc(deposit.date)} · ${esc(deposit.id)} · ${money(report.depositAmount)}<br>
      ${report.bankVariance === 0 ? '명세 합계와 입금액이 일치합니다.' : '입금액에서 명세 합계를 뺀 차이는 '+signed(report.bankVariance)+'입니다.'}</p>
    <details class="recon-source"><summary>모의 원장과 금액 계산 보기</summary>
      <p>상점에서 예상한 순지급액은 거래 금액에서 수수료를 뺀 값입니다. 이 예시에서는 부분취소 때 해당 금액에 대응하는 수수료도 돌려받습니다. 지급일은 모든 행에서 같습니다.</p>
      <ul>${report.rows.filter(r=>r.tx).map(r=>`<li><b>${esc(r.key)}</b> 거래 ${signed(r.tx.gross)} · 수수료 ${signed(r.tx.fee)} · 예상 ${signed(r.expected)}</li>`).join('')}</ul>
    </details>`;
}

export function renderHistory(state) {
  const items = state.history.slice(-5).reverse();
  return `<div class="recon-rows-heading"><h4>실행 이력</h4><small data-recon-known>누적 검토 ${state.known.length}건 · 확인 ${state.acknowledged.length}건</small></div>
    <ol class="recon-log">${items.map(e=>`<li>${historyLine(e)}</li>`).join('')}</ol>`;
}

function mount(root) {
  const states = new Map();
  let state = createCase('missing');
  states.set(state.caseId,state);
  const report = root.querySelector('[data-recon-report]');
  const log = root.querySelector('[data-recon-history]');
  const live = root.querySelector('[data-recon-live]');
  const error = root.querySelector('[data-recon-error]') || live;
  const confirm = root.querySelector('[data-recon-action="acknowledge"]');
  const correct = root.querySelector('[data-recon-action="correct"]');
  const rerun = root.querySelector('[data-recon-action="rerun"]');
  const firstUnseen = () => state.report.issues.find(row=>!state.acknowledged.includes(row.token));

  function draw(message) {
    if (error !== live) error.hidden = true;
    error.textContent = '';
    report.innerHTML = renderReport(state);
    log.innerHTML = renderHistory(state);
    const unseen = firstUnseen();
    confirm.disabled = !unseen;
    confirm.textContent = unseen ? unseen.key+' 차이 확인' : state.report.issues.length ? '차이 확인됨' : '확인할 차이 없음';
    correct.disabled = !cases[state.caseId].corrected || state.revision===2;
    rerun.disabled = false;
    root.querySelector('[data-recon-help]').textContent = state.revision===2 ? '정정 명세를 반영했습니다. 같은 자료로 다시 실행해 결과를 비교할 수 있습니다.'
      : state.report.issues.length ? '확인은 담당자가 차이를 읽었다는 기록입니다. 금액은 정정 명세로 다시 대사할 때 갱신됩니다.'
      : '모든 거래가 일치합니다. 같은 자료로 다시 실행해도 검토 건수는 늘지 않습니다.';
    live.textContent = message;
  }

  for (const control of root.querySelectorAll('[data-recon-controls]')) control.hidden = false;
  for (const input of root.querySelectorAll('input[name="recon-case"]')) {
    input.addEventListener('change',()=>{
      if (!input.checked) return;
      state = states.get(input.value) || createCase(input.value);
      states.set(state.caseId,state);
      draw(cases[state.caseId].label+' 예시를 열었습니다. 차이 '+state.report.issues.length+'건.');
    });
  }
  for (const button of root.querySelectorAll('[data-recon-action]')) {
    button.addEventListener('click',()=>{
      if (button.disabled) return;
      const action = {type:button.dataset.reconAction};
      if(action.type==='acknowledge') action.token = firstUnseen()?.token;
      try {
        const updated = applyAction(state,action);
        if(updated === state) return;
        state = updated;
        states.set(state.caseId,state);
        draw(historyLine(state.history.at(-1)));
        if(button.disabled) (correct.disabled ? rerun : correct).focus();
      } catch {
        error.hidden = false;
        error.textContent = '대사 작업을 완료하지 못했습니다. 현재 자료로 다시 실행해 주세요.';
      }
    });
  }
  draw('');
}

if (typeof document !== 'undefined') {
  for(const root of document.querySelectorAll('[data-settlement-demo]')) mount(root);
}
