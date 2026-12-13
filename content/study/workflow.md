---
title: 업무 자동화 — 실패한 단계부터 다시 시작하기
description: 상태, 재시도, 멱등성과 사람 승인을 연결하는 작은 워크플로.
stage: workflow
order: 5
kind: 한국어 학습 해설과 실습
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study]
parent: "[[01. Projects/X-Plore/X-Plore MOC]]"
created: 2026-12-06
---

# 업무 자동화 — 실패한 단계부터 다시 시작하기

자동화의 어려움은 성공 경로보다 중간 실패에 있습니다. 파일을 읽고, 결과를 저장하고, 알림을 보내는 작업에서 마지막 단계만 실패했는데 전체를 다시 실행하면 같은 결과와 알림이 중복될 수 있습니다.

## 먼저 상태를 정의하기

한 번의 실행에는 실행 ID가 있고, 각 단계에는 단계 ID가 있습니다. 실행 전체의 상태와 단계 하나의 상태를 섞지 않습니다. 사용자가 중지를 요청했다는 사실도 실제 처리가 중단됐다는 사실과 다릅니다.

| 상태 | 의미 | 다음 상태의 예 |
| --- | --- | --- |
| pending | 아직 시작하지 않음 | running |
| running | 처리 중 | succeeded, failed |
| waiting_approval | 사람의 결정을 기다림 | running, cancelled |
| succeeded | 결과 저장까지 완료 | 유지 |
| failed | 실패 기록이 남음 | running |
| cancelled | 취소 처리를 완료 | 유지 |

상태를 바꾸는 주체도 정합니다. 브라우저의 버튼이 곧바로 성공 상태를 쓰는 대신 실행기가 결과를 확인한 뒤 상태를 갱신해야 합니다.

## 재시도와 멱등성

읽기 요청은 대체로 재시도하기 쉽지만, 이메일 발송이나 결제처럼 외부 상태를 바꾸는 작업은 중복 실행의 영향을 따져야 합니다. 요청 ID를 붙여도 상대 서비스가 이를 지원하지 않으면 동일한 보장을 얻지 못합니다.

일시적인 실패는 제한된 횟수와 간격을 두고 재시도할 수 있습니다. 입력 형식 오류처럼 같은 요청을 다시 보내도 고쳐지지 않는 문제는 즉시 실패로 남깁니다. 마지막 오류 메시지만 저장하지 말고 시도 횟수와 실패 단계를 함께 기록합니다.

## 실행 흐름을 코드로 관찰하기

아래 예제는 같은 프로세스 안에서 실행 ID와 단계 ID를 함께 사용합니다. 완료 결과는 같은 실행의 재시도에서만 재사용됩니다. 프로세스가 종료되어도 상태가 필요하면 실행 기록을 영속 저장소에 기록해야 합니다.

```javascript
const stepsByRun = new Map();
const events = [];

async function runStep(runId, stepId, operation) {
  if (!stepsByRun.has(runId)) stepsByRun.set(runId, new Map());
  const steps = stepsByRun.get(runId);
  const prior = steps.get(stepId);
  if (prior?.status === 'succeeded') return prior.result;
  steps.set(stepId, { status: 'running' });
  events.push({ runId, stepId, status: 'running' });
  try {
    const result = await operation();
    steps.set(stepId, { status: 'succeeded', result });
    events.push({ runId, stepId, status: 'succeeded' });
    return result;
  } catch (error) {
    steps.set(stepId, { status: 'failed', reason: error.message });
    events.push({ runId, stepId, status: 'failed' });
    throw error;
  }
}

let writes = 0;
const save = async () => ++writes;

const firstSave = await runStep('run-1', 'save', save);
const retriedSave = await runStep('run-1', 'save', save);
if (writes !== 1 || firstSave !== retriedSave) {
  throw new Error('같은 실행에서 이미 완료된 저장을 다시 수행했습니다');
}

await runStep('run-2', 'save', save);
if (writes !== 2) throw new Error('새 실행의 저장을 수행하지 않았습니다');
console.log(events);
```

이 코드는 동시에 들어온 두 요청을 조정하지 않습니다. 둘 다 첫 실행을 시작할 수 있으므로 분산 환경에서는 잠금, 고유 제약, 작업 임대 같은 별도 설계가 필요합니다. 학습 예제의 보장 범위를 정확히 말하는 것이 구현 자체만큼 중요합니다.

## 사람 승인도 입력의 일부

사람이 “승인”을 누른 뒤 원본 데이터가 바뀌면 무엇을 실행해야 할까요? 승인한 입력의 버전과 실행할 작업의 버전을 연결해야 합니다. 승인 버튼의 클릭 기록만 남기면 어떤 내용을 승인했는지 재현할 수 없습니다.

승인 기록에는 작업 ID, 제안 리비전, 입력 해시, 결정과 시간을 연결합니다. 실행 직전 버전이 일치하는지 확인하고, 일치하지 않으면 다시 검토하도록 돌려보냅니다.

## 완료 기준

- [ ] 마지막 단계 실패 후 이미 끝난 저장 단계가 다시 실행되지 않는다.
- [ ] 일시적인 오류와 입력 오류의 재시도 정책이 다르다.
- [ ] 중지 요청과 중지 완료를 화면에서 구분한다.
- [ ] 승인한 버전이 바뀌면 예전 승인을 재사용하지 않는다.

## 출처와 작성 범위

[X-Plore](https://github.com/lvy010/X-Plore/tree/d45d18d05ac57df4050e87bbc1f5eeeb227c27c8)의 테스트·자동화·n8n 및 Coflux 관련 주제를 응용한 자체 해설입니다. 코드와 보장 범위는 이 글의 작은 예제를 기준으로 합니다.
