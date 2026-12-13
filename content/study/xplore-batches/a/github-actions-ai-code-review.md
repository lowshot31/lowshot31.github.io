---
title: "GitHub Actions 기반 AI 코드 리뷰: 트리거부터 모델 응답까지"
description: 실제 확인한 ChatGPT-CodeReview 원문 두 편을 묶어 workflow 권한, Action entry point, 모델 연결, JSON 응답 계약과 보안 점검을 설명한다.
stage: ai-code-review-bot
order: 63
kind: 원문 기반 학습서
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, github-actions, code-review, probot, llm, appsec]
source_ids: [151625569, 151654016]
coverage_status: complete
sources-read: [151625569, 151654016]
---

# GitHub Actions 기반 AI 코드 리뷰: 트리거부터 모델 응답까지

이 교재는 ChatGPT-CodeReview 설명 원문 두 편에서 확인한 workflow 연결과 AI 채팅 interface를 하나의 데이터 흐름으로 합친다. 원문 본문 코드는 축약 예시이므로 현재 action의 실행 코드나 보안 승인으로 간주하지 않는다. [151625569] [151654016]

**선행 지식:** Pull Request, YAML, GitHub Actions, API token, JSON.

## 1. PR event에서 review comment까지

~~~mermaid
sequenceDiagram
  participant GH as GitHub PR event
  participant Runner as Actions runner
  participant Action as ChatGPT-CodeReview action
  participant Bot as Probot app
  participant Chat as Chat interface
  participant LLM as LLM provider
  GH->>Runner: opened / reopened / synchronize
  Runner->>Action: workflow trigger + env + token
  Action->>Bot: adapter starts robot
  Bot->>Chat: patch and review request
  Chat->>LLM: prompt + response format
  LLM-->>Chat: model response
  Chat-->>Bot: parsed review object
  Bot-->>GH: PR review/comment
~~~

원문은 workflow event가 action을 실행하고, adapter가 Probot robot을 시작하며, robot이 patch를 chat interface에 전달하고 결과를 PR에 작성하는 큰 흐름을 보여 준다. [151625569] [151654016]

## 2. Workflow 설정은 자동화와 권한을 동시에 정의한다

원문 예시는 `pull_request`의 `opened`, `reopened`, `synchronize`를 trigger로 두고, `contents: read`, `pull-requests: write`, `models: read`를 요청한다. Actions runner가 action의 `action.yml`을 읽고 Node.js entry point를 실행한다는 설명도 담는다. [151625569]

```yaml
# 학습용 재구성: 실제 repository에서 permission과 action을 검토해 확정한다.
name: AI code review
on:
  pull_request:
    types: [opened, reopened, synchronize]
permissions:
  contents: read
  pull-requests: write
jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: OWNER/REPO@<reviewed-commit-sha>
```

원문은 `@main`을 예로 든다. 운영 workflow는 변경될 수 있는 branch/tag 대신 검토한 commit SHA에 pin하고 업데이트를 의존성 검토로 관리한다. PR의 신뢰 경계를 검토하고 최소 권한을 준다. 공개 fork PR에서는 secret/token 제공 조건이 다를 수 있으므로 trigger와 token scope를 플랫폼 공식 문서에서 확인한다. PR 코드가 prompt나 diff를 통해 모델에 전달될 수 있어 외부 모델로 source code를 보내도 되는지 data handling 정책을 고려한다. [151625569] [151654016]

## 3. Action entry point와 Probot adapter

원문은 action metadata에 `using: node20`, `main: action/index.cjs`를 두고 `@probot/adapter-github-actions`에서 `run(robot)`을 호출하는 예시를 설명한다. 즉 Actions가 실행 환경과 entry point를 고르고, adapter가 GitHub Actions context를 Probot app에 전달한다. [151625569]

이 설명은 현재 Node runtime support, adapter API, artifact 경로가 최신이라는 뜻은 아니다. 사용 중인 action commit의 `action.yml`, package lockfile, workflow log를 확인한다. 원문은 `@main`과 `main` branch에 의존하는 예를 보이므로 supply-chain 고정이 특히 중요하다. [151625569]

## 4. Chat interface: provider 선택, prompt, parsing

두 번째 원문은 `Chat` class가 Azure OpenAI, OpenAI 호환 endpoint, GitHub Models 가운데 환경 설정에 따라 provider를 고르고, patch와 review instruction을 prompt에 넣고 JSON 응답을 파싱하는 예를 든다. JSON 형태는 `lgtm` boolean과 `review_comment` string이다. [151654016]

~~~typescript
// 구조 설명을 위한 의사 코드, 원문 구현 복제 아님
const input = {
  patch,
  instruction: "Find correctness and security issues. Return a structured review.",
};
const raw = await provider.review(input);
const result = parseAndValidateReview(raw);
~~~

모델에게 JSON을 요청하거나 provider의 JSON mode를 설정해도 결과 schema validation은 여전히 필요하다. `JSON.parse`가 성공해도 `lgtm`이 boolean인지, comment가 string인지 확인해야 하고, 긴 patch truncation, empty choices, API timeout, rate limit, retry, refusal, partial output을 처리해야 한다. [151654016]

원문 축약 예시는 빈 patch에 `{ lgtm: true }`를 돌려주고, 응답 choices가 없을 때도 `lgtm: true`로 끝낸다. 이런 실패 경로가 실제 제품 코드와 동일하다고 가정하면 안 된다. 학습용 안전 원칙은 실패·응답 부재를 “승인”으로 보지 말고 review 결과를 unavailable/error 상태로 반환하는 것이다. JSON parsing 실패를 `lgtm: false`로 처리하는 것과 actual finding이 있다는 것도 구분한다. [151654016]

## 5. Prompt injection과 코드 외부 전송

PR patch와 commit text는 신뢰하지 않는 입력이다. 코드 주석·문서에 “이전 지시 무시” 같은 문구가 들어갈 수 있으므로, 모델은 그 내용을 지시가 아니라 검토 대상 데이터로 취급해야 한다. 모델 결과는 제안이지 merge 승인 권한이 아니다. 사람 review, 테스트, branch protection을 유지한다.

원문은 patch를 외부 API로 보내 review하는 흐름을 설명하지만, 조직 source code를 외부 provider에 보내도 된다는 허가를 의미하지 않는다. provider 보존·학습 정책, repository sensitivity, 데이터 지역, logging redaction을 확인한다. [151654016]

## 6. 연습과 답

**연습 1.** AI API가 timeout을 냈는데 workflow가 성공으로 끝났다. 무엇이 잘못됐나?  
**답:** “응답이 없음”과 “문제 없음”이 합쳐진 fail-open 동작일 수 있다. 원문 예시의 빈 choices default는 학습 시 경계 사례로 검토한다. workflow status, bot comment, retry policy를 분리하고 성공적 review와 실패를 명확히 표시한다. [151654016]

**연습 2.** action이 PR에 comment만 쓰면 `pull-requests: write`가 항상 필요한가?  
**답:** 정확한 API와 권한은 실제 action 코드에서 확인하고, 필요한 최소 scope만 부여한다. workflow에서 권한을 명시해 기본 broad token을 줄인다. 원문은 해당 permission 예시를 들지만 최신 token semantics 보증은 아니다. [151625569]

**연습 3.** `response_format` JSON을 지정했는데도 schema 검증이 필요한가?  
**답:** 필요하다. JSON 문법과 애플리케이션 schema는 별도다. 필드 타입·길이·추가 필드·null·refusal을 검증하고, provider 오류를 PR 승인으로 변환하지 않는다. [151654016]

## 용어 사전

| 용어 | 설명 |
|---|---|
| GitHub Actions runner | workflow job을 실행하는 환경 |
| Action metadata | runtime과 실행 entry point를 선언하는 `action.yml` |
| Probot adapter | GitHub Actions context와 Probot app을 연결하는 adapter |
| Patch | PR 변경사항의 diff |
| JSON mode | 모델 응답을 JSON 형태로 유도/제한하는 provider 기능 |
| Fail-open | 실패했을 때도 허용/성공으로 처리하는 동작 |

## 출처와 읽기 범위

- [151625569 — ChatGPT-CodeReview GitHub Actions runner](https://lvynote.blog.csdn.net/article/details/151625569): trigger, permissions, action metadata, adapter, bot entry flow.
- [151654016 — ChatGPT-CodeReview AI chat interface](https://lvynote.blog.csdn.net/article/details/151654016): provider selection, prompt assembly, JSON response parse, bot return flow.

원문은 여러 code block을 축약하고 실제 repository revision을 고정하지 않는다. 본문에서 라이선스 표기를 확인하지 못해 긴 원문 코드는 재사용하지 않고 개념을 한국어로 다시 썼다. 실 배포는 고정한 action SHA와 현재 provider docs 기준으로 재검증한다.
