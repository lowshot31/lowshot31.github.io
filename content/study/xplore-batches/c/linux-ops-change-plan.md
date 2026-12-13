---
title: "리눅스 운영 자동화의 변경 계획 작성하기"
description: "원문의 짧은 조언을 확인하고, 실행 전 관찰값과 목표값을 비교하는 실습으로 확장한다."
stage: linux-ops-change-plan
order: 126
kind: 원문 짧은 메모와 자체 실습
publish: true
coverage_status: authored_from_short_body
source_ids: ["150959124"]
---

# 리눅스 운영 자동화의 변경 계획 작성하기

## 원문에서 확인한 내용

원저자 lvy-는 리눅스 운영 자동화 프로젝트에서 문제를 명료하게 정리하는 일과 복잡한 문제를 해결하는 능력을 짧게 적었다. 본문은 한 문장이며 구체적인 시스템 구성이나 도구 사용법은 제시하지 않는다. [CSDN 원문](https://lvynote.blog.csdn.net/article/details/150959124) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

## 실습으로 재구성한 문제

세 서버에서 로그 수집 간격을 30초로 맞춰야 한다고 하자. 처음부터 일괄 변경하면 관찰에 실패한 서버도 정상적으로 확인한 것처럼 처리할 수 있다. 작업을 현재 설정 읽기, 목표값과 비교, 변경 계획 출력, 실행 후 재확인으로 나눈다. 계획에는 동작과 이유를 함께 넣는다. 읽기에 실패한 경우는 다시 확인한다.

실제 구성 관리 도구에도 비슷한 검토 단계가 있다. Ansible의 체크 모드는 지원하는 모듈이 예상 변경을 보고하게 하고, 차이 모드는 지원하는 모듈에서 변경 전후 내용을 표시한다. 모듈 지원 여부와 조건에 따라 정보가 제한될 수 있고, 차이 출력은 민감한 값을 노출할 수 있다. [Ansible의 체크·차이 모드 문서](https://docs.ansible.com/projects/ansible/latest/playbook_guide/playbooks_checkmode.html)

## 실행 예제

세 서버의 값은 예제 데이터다. 코드가 출력하는 것은 변경 계획이며 서버 연결이나 설정 저장은 일어나지 않는다.

```javascript
import assert from "node:assert/strict";

function planInterval(current, desired) {
  if (!Number.isInteger(desired) || desired < 1) {
    throw new Error("목표 간격은 양의 정수여야 합니다.");
  }
  if (!Number.isInteger(current) || current < 1) {
    return { action: "보류", reason: "현재 간격을 확인할 수 없음" };
  }
  if (current === desired) {
    return { action: "유지", reason: "이미 목표값과 동일" };
  }
  return { action: "변경 예정", reason: current + "초 → " + desired + "초" };
}

const observed = { "log-a": 30, "log-b": 60, "log-c": null };
const plan = Object.entries(observed).map(([host, current]) => ({
  host,
  ...planInterval(current, 30),
}));

console.table(plan);
assert.deepEqual(plan.map((entry) => entry.action), ["유지", "변경 예정", "보류"]);
```

`log-a`는 그대로 두고 `log-b`에는 60초에서 30초로 바꾸는 계획을 남긴다. `log-c`는 관찰이 실패했으므로 작업자가 원인을 확인할 때까지 보류한다. 변경을 적용하는 코드가 추가되면 계획 작성 시점의 값이 계속 유효한지 확인하고, 적용 후 목표값을 다시 읽는다.

## 연습과 답

검토가 끝나 `log-b`를 30초로 변경했다. 현재 설정을 다시 읽어 같은 함수를 실행하면 어떤 계획이 나와야 할까?

**답.** 새 관찰값이 30이라면 `유지`가 나온다. 이 상태에서 다시 설정을 쓰지 않으므로 동일한 목표를 재실행할 때 부작용을 줄인다. 변경 후 수집 서비스가 실제로 동작하는지는 별도의 상태 점검으로 확인한다.
