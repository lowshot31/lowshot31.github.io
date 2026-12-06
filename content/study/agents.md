---
title: 에이전트와 MCP — 판단과 실행 권한을 나누기
description: 모델의 도구 선택을 검증 가능한 실행 요청으로 바꾸는 방법.
stage: agents
order: 6
kind: 한국어 학습 해설과 실습
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study]
parent: "[[01. Projects/X-Plore/X-Plore MOC]]"
created: 2026-12-06
---

# 에이전트와 MCP — 판단과 실행 권한을 나누기

에이전트의 핵심을 도구를 많이 연결하는 것으로만 이해하면 실행을 통제하기 어려워집니다. 모델은 다음 행동을 제안할 수 있지만, 그 행동이 허용되는지 판단하고 실제로 실행하는 책임은 애플리케이션에 남습니다.

## 워크플로와 에이전트

항상 같은 순서로 파일을 검사하고 보고서를 만드는 작업은 고정 워크플로로 충분할 수 있습니다. 질문에 따라 필요한 자료와 도구가 달라질 때 모델이 경로 선택을 도울 수 있습니다. 자유도가 커질수록 실행 횟수, 시간, 비용과 권한을 제한할 필요도 커집니다.

```text
사용자 목표 → 모델의 도구 제안 → 스키마·권한 검증 → 도구 실행
                   ↑                                ↓
                   └──────── 실행 결과·오류 ─────────┘
                           종료 조건 확인
```

모델이 도구 이름을 반환하는 것은 실행 권한을 받은 것과 다릅니다. 입력에는 없는 파일 경로나 외부 주소를 만들어 냈다면 실행 전에 거절하거나 검토해야 합니다.

## 허용 목록을 가진 도구 실행기

```javascript
const notes = new Map([['demo', '재시도할 때 완료한 단계를 건너뜁니다.']]);
const tools = {
  read_note: async ({ id }) => {
    if (typeof id !== 'string' || !notes.has(id)) {
      throw new Error('읽을 수 있는 노트가 아닙니다');
    }
    return { id, text: notes.get(id) };
  },
};

async function dispatch(call, allowedTools) {
  if (!call || !allowedTools.has(call.name) || !Object.hasOwn(tools, call.name)) {
    throw new Error('허용되지 않은 도구입니다');
  }
  if (!call.arguments || typeof call.arguments !== 'object' || Array.isArray(call.arguments)) {
    throw new Error('도구 인자가 올바르지 않습니다');
  }
  return tools[call.name](call.arguments);
}

console.log(await dispatch(
  { name: 'read_note', arguments: { id: 'demo' } },
  new Set(['read_note']),
));
```

이 예제는 노트 읽기만 허용합니다. 저장이나 삭제를 추가할 때는 권한 검사, 대상 경로 검증, 사용자 승인 필요 여부를 따로 정의해야 합니다. 파일 이름이 상대 경로라면 `../` 등을 통해 작업 폴더 밖으로 나가지 않는지도 확인합니다.

## MCP가 맡는 경계

MCP는 모델 애플리케이션과 외부 도구·리소스를 연결하는 공통 인터페이스를 제공합니다. 연결 규약이 있다는 사실이 개별 도구의 데이터 접근 권한과 안전한 실행을 대신 보장하지는 않습니다. 인증된 사용자, 허용된 작업, 대상 자원의 범위를 서버와 클라이언트에서 확인해야 합니다.

도구 설명과 응답도 신뢰 경계 밖의 입력일 수 있습니다. 도구가 돌려준 문서 안의 명령을 곧바로 다음 실행 지시로 취급하지 않습니다. 사용자 목표와 도구 결과, 권한 정책을 서로 다른 역할로 보존합니다.

## 종료 조건과 실행 기록

에이전트 반복에는 최대 단계 수, 총 실행 시간과 중복 요청 탐지 같은 종료 조건이 필요합니다. 도구를 호출했지만 진전이 없다면 동일한 질문을 계속 보내는 대신 실패 이유를 남기고 멈춰야 합니다.

실행 기록에는 모델이 제안한 작업, 실제 승인된 작업, 실행 결과를 분리합니다. 모델의 설명을 실제 실행 결과로 저장하면 디버깅과 감사에서 잘못된 결론을 내릴 수 있습니다.

## 완료 기준

- [ ] 허용되지 않은 도구 이름과 잘못된 인자를 거절한다.
- [ ] 읽기와 쓰기 권한을 분리한다.
- [ ] 같은 실패가 반복되면 제한된 횟수 안에 종료한다.
- [ ] 도구 결과 안의 지시문을 실행 권한으로 취급하지 않는다.

## 출처와 작성 범위

X-Plore의 Agent·MCP 분류를 바탕으로 작성한 자체 해설입니다. [MCP 보안 지침](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices)은 인증과 신뢰 경계를 확인한 공식 출처입니다. [Anthropic의 에이전트 설계 글](https://www.anthropic.com/research/building-effective-agents)은 고정 워크플로와 에이전트를 구분하는 개념 참고자료이며 최신 SDK 사용법으로 간주하지 않습니다.
