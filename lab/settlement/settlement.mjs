// All keys, dates, amounts and the fee treatment below are local KRW fixtures.
export const transactions = [
  { order: 'ORD-101', payment: 'PAY-A', key: 'TX-A1', type: '승인', gross: 100000, fee: 3000 },
  { order: 'ORD-101', payment: 'PAY-A', key: 'TX-A2', type: '부분취소', gross: -20000, fee: -600 },
  { order: 'ORD-101', payment: 'PAY-A', key: 'TX-A3', type: '부분취소', gross: -10000, fee: -300 },
  { order: 'ORD-102', payment: 'PAY-B', key: 'TX-B1', type: '승인', gross: 50000, fee: 1500 },
];

export const deposit = { id: 'DEP-01', date: '2026-06-04', amount: 116400 };
const complete = [
  { key: 'TX-A1', net: 97000 }, { key: 'TX-A2', net: -19400 },
  { key: 'TX-A3', net: -9700 }, { key: 'TX-B1', net: 48500 },
];
export const cases = {
  missing: {
    label: '부분취소 누락', description: '첫 주문에서 2만 원과 1만 원을 따로 취소했다. 정산 명세에는 1만 원 부분취소만 있다. 같은 결제에 속한 두 취소를 거래 키로 구분한다.',
    initial: complete.filter(row=>row.key!=='TX-A2'), corrected: complete, correction: '누락된 2만 원 부분취소 TX-A2 행을 추가했다. 1만 원 부분취소 TX-A3은 원래 명세에도 있었다.',
  },
  amount: {
    label: '지급액 차이', description: '두 번째 주문의 내부 예상 지급액은 48,500원이다. 받은 정산 명세에는 48,000원이 적혀 있다.',
    initial: complete.map(row=>row.key==='TX-B1' ? {key:row.key,net:48000} : row), corrected: complete, correction: 'TX-B1의 명세 금액을 48,500원으로 정정했다.',
  },
  duplicate: {
    label: '중복 수신', description: '두 번째 주문의 거래 키와 금액이 같은 행을 두 번 받았다. 원본 행을 보존하고 중복을 검토한다.',
    initial: [...complete, {key:'TX-B1',net:48500}], corrected: complete, correction: '명세를 발행한 쪽에서 중복된 TX-B1 한 줄을 제거했다.',
  },
  matched: {
    label: '모두 일치', description: '승인 두 건과 부분취소 두 건을 담은 명세가 도착했다. 네 거래의 순지급액 합계와 모의 입금액도 일치한다.',
    initial: complete,
  },
};

export const statusNames = {
  matched: '일치', missing: '명세 누락', amount: '금액 차이', duplicate: '명세 중복', unexpected: '내부 거래 없음',
};

function requireMoney(value) {
  if (!Number.isSafeInteger(value)) throw new TypeError('금액은 원 단위의 정수여야 합니다.');
  return value;
}

function requireKey(row) {
  if (typeof row.key !== 'string' || !row.key.trim()) throw new TypeError('거래 키가 필요합니다.');
  return row.key;
}

export function reconcile(ledger, statement, depositAmount) {
  requireMoney(depositAmount);
  const grouped = new Map();
  for (const tx of ledger) {
    const key = requireKey(tx);
    if (grouped.has(key)) throw new TypeError('내부 거래 키가 중복되었습니다.');
    grouped.set(key, { key, tx, expected: requireMoney(requireMoney(tx.gross) - requireMoney(tx.fee)), entries: [] });
  }
  for (const entry of statement) {
    const key = requireKey(entry);
    if (!grouped.has(key)) grouped.set(key, { key, tx: null, expected: null, entries: [] });
    grouped.get(key).entries.push(requireMoney(entry.net));
  }
  const rows = [...grouped.values()].map(row => {
    const reported = row.entries.reduce((sum, n) => requireMoney(sum + n), 0);
    let status = 'matched';
    if (!row.tx) status = 'unexpected';
    else if (!row.entries.length) status = 'missing';
    else if (row.entries.length > 1) status = 'duplicate';
    else if (row.expected !== reported) status = 'amount';
    const token = JSON.stringify([row.key, status, row.expected, [...row.entries].sort((a,b)=>a-b)]);
    return { ...row, status, reported, difference: requireMoney(reported - (row.expected ?? 0)), token };
  });
  const expected = rows.reduce((sum, r) => requireMoney(sum + (r.expected ?? 0)), 0);
  const reported = rows.reduce((sum, r) => requireMoney(sum + r.reported), 0);
  return {
    rows, issues: rows.filter(r=>r.status !== 'matched'), expected, reported, depositAmount,
    variance: requireMoney(reported - expected), bankVariance: requireMoney(depositAmount - reported),
  };
}

function run(state, revision) {
  const scenario = cases[state.caseId];
  const statement = revision === 2 ? scenario.corrected : scenario.initial;
  const report = reconcile(transactions, statement, deposit.amount);
  const known = new Set(state.known);
  const priorCount = known.size;
  for (const row of report.issues) known.add(row.token);
  const runCount = state.runCount + 1;
  const event = {
    kind: 'run', run: runCount, revision, newCount: known.size - priorCount, issues: report.issues.length,
    corrected: revision !== state.revision,
  };
  return { ...state, revision, report, runCount, known: [...known], history: appendEvent(state.history, event) };
}

function appendEvent(history, event) {
  return [...history.slice(-19),event];
}

export function createCase(caseId = 'missing') {
  if (!Object.hasOwn(cases, caseId)) throw new TypeError('지원하지 않는 예시입니다.');
  return run({caseId, revision: 1, runCount: 0, known: [], acknowledged: [], history: []}, 1);
}

export function applyAction(state, action) {
  if (action.type === 'rerun') return run(state, state.revision);
  if (action.type === 'correct') {
    if (state.revision === 2 || !cases[state.caseId].corrected) return state;
    return run(state, 2);
  }
  if (action.type === 'acknowledge') {
    const row = state.report.issues.find(r => r.token === action.token);
    if (!row || state.acknowledged.includes(row.token)) return state;
    const event = {kind: 'acknowledge', key: row.key, run: state.runCount, revision: state.revision};
    return {...state, acknowledged: [...state.acknowledged,row.token], history: appendEvent(state.history,event)};
  }
  throw new TypeError('지원하지 않는 작업입니다.');
}
