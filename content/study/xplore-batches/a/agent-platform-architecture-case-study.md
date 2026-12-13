---
title: "AI 에이전트 플랫폼 설계 사례: 워크플로·정책·격리·기억·관측"
description: Shannon을 다룬 원문 시리즈의 아키텍처 주장을 검토하며 Go orchestration, Python LLM/tools, Rust sandbox, OPA, session, config와 observability 책임을 학습한다.
stage: agent-platform-case-study
order: 35
kind: 원문 기반 비판적 설계 사례
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, ai-agent, orchestration, temporal, opa, wasi, observability]
source_ids: [153630430, 153633113, 153634985, 153635370, 153741077, 153741260, 153741395, 153742017]
coverage_status: complete
sources-read: [153630430, 153633113, 153634985, 153635370, 153741077, 153741260, 153741395, 153742017]
---

# AI 에이전트 플랫폼 설계 사례: 워크플로·정책·격리·기억·관측

## 이 장에서 공부할 것

여덟 편의 CSDN 자료는 Shannon이라는 AI agent 플랫폼을 Go orchestration, Python LLM/tool service, Rust agent core, OPA policy, Temporal workflow, Redis/PostgreSQL session store, configuration과 observability로 설명한다. 이 장은 각 계층의 역할을 연결해 공부하되, 자료가 저장소 구현을 실제 조사한 보고서라고 가정하지 않는다. 원문에는 추상 설계와 의사 코드, API가 맞지 않을 수 있는 스케치가 섞여 있다. 소스에 나온 구조는 “원문이 설명하는 설계”로 인용하고, 검증된 구현 사실로 부풀리지 않는다. [153630430](https://lvynote.blog.csdn.net/article/details/153630430)

**선행 지식:** HTTP/gRPC, workflow, LLM과 tool call, policy-as-code, Redis/PostgreSQL 기초.

## 1. 구성요소의 책임부터 분리한다

원문은 Go가 전체 workflow를 orchestration하고, Python이 LLM·도구 provider를 다루며, Rust가 제한된 환경에서 실행을 맡고, OPA가 정책을 평가하는 다언어 구조를 제시한다. Temporal, WASI, HTTP/gRPC, Redis, PostgreSQL, Qdrant, OpenTelemetry가 상호 연결 수단의 예로 나온다. [153630430](https://lvynote.blog.csdn.net/article/details/153630430)

```mermaid
flowchart LR
  U[클라이언트] --> G[Go API / orchestrator]
  G -->|정책 평가 요청| P[OPA policy decision]
  P -->|허용 또는 거부 결정| G
  G -->|허용된 경우에 실행| W[Temporal workflow]
  W --> L[Python LLM / tool service]
  W --> R[Rust 실행 core / sandbox]
  W --> S[session + context]
  C[Configuration] --> G
  C --> L
  C --> R
  G --> O[Metrics / tracing / logs]
  L --> O
  R --> O
  S --> D[(Redis / persistent DB)]
```

이것은 여덟 원문에서 그린 책임 관계를 정리한 그림이다. 실제 서비스 사이 통신 방식, 기술 선택, 데이터베이스 사용 여부가 해당 공개 저장소에서 확인됐다는 뜻은 아니다. 153630430은 Shannon 저장소 링크를 걸지만 본문 코드 예는 설명용 스케치다. [153630430](https://lvynote.blog.csdn.net/article/details/153630430)

| 계층 | 이 자료가 설명하는 책임 | 리뷰에서 물을 질문 |
| --- | --- | --- |
| Config | 모델 계층·우선순위·기능·정책 설정 | 변경을 원자적으로 검증/롤백하는가? |
| Python LLM/tool | 모델 제공자 선택, completion, tool 연동, token 사용량 | 도구 이름과 인자를 허용목록/스키마로 검증하는가? |
| OPA policy | 사용자·모델·도구·예산의 허용/거부 판단 | 평가 장애 때 fail-open인가, fail-closed인가? |
| Rust agent core | 제한된 실행/도구 라우팅 | WASI capability, timeout, memory/fuel 한도는 실제 적용됐는가? |
| Go workflow | 단계 의존성, 재시도와 결과 조합 | workflow 내 nondeterministic 작업을 activity로 분리했는가? |
| Session | 메시지·문맥·사용량의 단기/장기 저장 | TTL, 동시 갱신, 삭제/복구와 PII 보호가 있는가? |
| Observability | 지표·trace·대시보드 | 고카디널리티/민감 데이터 노출을 통제하는가? |

## 2. Config는 운영 동작을 조정하지만 hot reload 자체가 안전성을 보장하진 않는다

원문은 YAML 파일에 모델 tier/provider 우선순위, feature, resource 제한과 OPA 정책 경로를 두고 fsnotify 기반으로 변경을 감지한다고 설명한다. 환경변수 override와 Python Pydantic Settings 예도 포함한다. [153633113](https://lvynote.blog.csdn.net/article/details/153633113)

운영에서 config reload를 허용한다면 watcher 이벤트를 곧바로 적용하는 것만으로 충분하지 않다. 파일 쓰기 중간 상태를 읽지 않게 atomic replace를 사용하고, 새 설정을 schema 검증한 뒤 완전한 snapshot으로 바꾸며, 실패하면 기존 설정을 유지하는 정책이 필요하다. secret 값은 로그나 일반 YAML에 노출하지 않는다. 이 권고는 원문의 “hot reload” 주장을 운영 관점에서 보완한 것이다.

## 3. LLM/tool service는 제안과 실행의 연결을 관리한다

원문은 Python service가 OpenAI/Anthropic 등 모델 provider를 추상화하고, 설정에 따라 모델 tier를 선택하며, web search·calculator·WASI code execution·MCP 도구를 연결한다고 설명한다. API endpoint에서 tier와 messages를 받아 provider manager에 위임하는 예도 나온다. [153634985](https://lvynote.blog.csdn.net/article/details/153634985)

중요한 설계 분리는 모델이 만든 tool-call JSON/텍스트와 실제 tool side effect다. 실행 전에 tool allowlist, 인자 schema, user authorization, rate/timeout/quota를 검사한다. shell·filesystem·database 같은 권한 있는 도구는 격리와 audit이 추가로 필요하다. 모델이 tool을 “선택했다”는 사실은 실행 승인 근거가 아니다.

## 4. OPA policy는 승인 판단이며 enforcement는 호출부가 구현한다

원문은 사용자/team·모델 tier·token budget·도구 종류를 입력으로 받아 Rego 정책으로 허용/거부하는 예를 든다. 또 `off`, `dry-run`, `enforce` 세 모드를 소개하고, policy 변경의 hot reload를 설명한다. [153635370](https://lvynote.blog.csdn.net/article/details/153635370)

정책 시스템을 설계할 때는 평가 결과를 실행 경계에서 실제 적용해야 한다. `dry-run`은 관측/검증용으로 사용할 수 있지만, 판단 결과를 기록하지 않거나 enforcement code에서 무시하면 보안 통제가 되지 않는다. 원문 설정 예에는 `fail_closed: false`가 나온다. 인증/권한 같은 보안 경계에서 policy를 읽을 수 없을 때 요청을 허용하는 fail-open 동작은 위험하다. 예외 정책을 명시하고 실패 시 동작을 테스트해야 한다. [153635370](https://lvynote.blog.csdn.net/article/details/153635370)

원문 Rego 문법은 구버전 스타일의 규칙 예를 포함한다. 버전에 맞는 syntax, decision document, default deny와 누락 입력 처리를 검사한다. 본문 Go 함수 스니펫은 결과를 항상 `Allow: true`로 반환하는 placeholder도 포함하므로 실제 enforcement 구현 증거로 볼 수 없다. [153635370](https://lvynote.blog.csdn.net/article/details/153635370)

## 5. Rust/WASI 샌드박스는 “절대 격리”가 아니다

원문은 Rust 기반 agent core, WASI sandbox, memory/fuel budget, rate limit·timeout·circuit breaker, calculator와 Python wasm execution을 예로 든다. [153741077](https://lvynote.blog.csdn.net/article/details/153741077)

샌드박스는 운영체제 capability, runtime 설정, WASI version, mount/stdio 권한, 네트워크 노출과 자원 관리에 따라 격리 수준이 달라진다. “절대 격리” 또는 “무조건 안전”으로 표현하면 안 된다. 원문 예시의 `inherit_stderr()` 주석에는 오류 로그 유출 가능성이 표시되어 있다. 출력·로그에 secret이나 사용자 데이터가 들어가는지 확인하고, 실행시간/메모리 제한이 실제 runtime에서 강제되는지 검증해야 한다. [153741077](https://lvynote.blog.csdn.net/article/details/153741077)

이 글의 Rust/WASI 코드는 API가 실행 가능한 완성본이라고 검증하지 않았다. 특히 C ABI/WASM 함수의 pointer/length 메모리 전달, 반환값, guest memory 접근 방식과 host resource binding을 구체적으로 정의하지 않은 스니펫은 그대로 배포할 수 없다. [153630430](https://lvynote.blog.csdn.net/article/details/153630430), [153741077](https://lvynote.blog.csdn.net/article/details/153741077)

## 6. Temporal workflow는 결정적 흐름과 외부 부작용을 구분한다

원문은 복잡한 일을 research → summary → report처럼 subtask로 분리하고, Temporal workflow/activity를 통해 재시도·상태 기록·재개를 제공하는 구조를 보여준다. ReAct/Tree-of-Thought 같은 task pattern도 설명한다. [153741260](https://lvynote.blog.csdn.net/article/details/153741260)

Temporal workflow의 목적은 외부 호출을 모두 workflow 함수 안에서 직접 실행하게 하는 것이 아니다. 네트워크 요청, LLM 호출, DB write 같은 부작용은 일반적으로 activity 경계와 retry/idempotency 정책을 둔다. 원문 코드는 `Get()` 결과 처리와 변수 이름, 오류 전파 등이 축약된 pseudocode이며 재시도 안전성과 deterministic replay를 보여주는 구현 증거가 아니다. [153741260](https://lvynote.blog.csdn.net/article/details/153741260)

### 교육용 단계 설계

```text
workflow 시작
  1) policy activity: user/task 허용 판단
  2) planning activity: LLM이 제안한 작업 계획 검증
  3) research activity: 허용된 검색 도구 호출
  4) synthesis activity: 결과를 응답으로 구성
  5) audit activity: 요청/도구/결정 metadata 기록
workflow 완료 또는 사람이 승인할 작업 대기
```

여기서 LLM의 계획은 proposal이며, workflow가 스키마와 권한을 검사한 후에만 도구 작업으로 전환한다. (새로 만든 교육용 설계)

## 7. Session 저장은 “기억”이 아니라 데이터 수명주기 설계다

원문은 Redis를 현재 대화/history/cache, PostgreSQL을 영구 session metadata와 token 통계에 쓰는 이중 저장 구조를 제안한다. Session struct에는 ID, context map, history와 TokenUsage가 예로 나온다. context handler는 최근 50개 메시지를 유지하고 location 같은 entity를 추출한다고 설명한다. [153741395](https://lvynote.blog.csdn.net/article/details/153741395)

대화 기록은 개인정보·비밀정보를 포함할 수 있으므로 TTL, encryption, tenant isolation, 삭제 요청, 보존 기간과 로그 필터링이 필요하다. 단순히 Redis에 넣는다고 “기억”의 정확성·일관성이 생기지는 않는다. 최근 메시지만 유지하면 초반 정보는 잘릴 수 있고, entity extraction 오류가 이후 답변에 전파될 수 있다. 요약/기억을 별도로 검증한다.

원문 token usage 코드에서 `go func()`로 비동기 DB write를 하면서 요청 context를 넘긴다. 요청이 끝나면 context가 취소될 수 있고, error를 버리면 usage 손실이 조용히 발생할 수 있다. 지속 작업은 queue/outbox와 재시도/모니터링을 포함해 설계한다. [153741395](https://lvynote.blog.csdn.net/article/details/153741395)

## 8. Observability는 요청 단위의 인과관계를 남긴다

원문은 Prometheus metric, OpenTelemetry trace, Grafana dashboard를 세 기둥으로 제시한다. workflow duration, P95/P99 latency, token 비용, error rate를 지표로 모으고 trace ID로 Go/Python/Rust의 호출 경로를 연결하는 예를 든다. [153742017](https://lvynote.blog.csdn.net/article/details/153742017)

기본적으로 다음 키를 일관되게 연결하면 원인 조사에 도움이 된다.

- request/session/workflow ID (가능하면 비식별/내부 전용)
- 모델/provider 및 latency/token usage
- policy decision과 tool 이름 (민감 인자/본문은 제외 또는 마스킹)
- workflow/activity retry 횟수와 오류 종류
- trace/span context across services

metric label에 user ID, prompt 원문, 세션 ID처럼 종류가 무한한 값을 넣으면 cardinality와 비용이 폭발할 수 있다. 개인정보가 있는 trace/log는 access와 retention 정책을 두고, 원문 PromQL 예제는 지표 정의/단위가 확인된 뒤 사용한다. [153742017](https://lvynote.blog.csdn.net/article/details/153742017)

## 9. 확인 문제와 답안

1. 정책 엔진이 allow를 반환하면 왜 별도의 enforcement test가 필요한가?
   - 정책 결과를 API나 workflow가 실제 실행 차단 지점에서 적용하는지 별도 확인해야 한다. [153635370]
2. tool parser/LLM service와 tool executor는 왜 분리하는가?
   - 모델 출력은 신뢰할 수 없는 제안이므로, 권한·스키마·자원 검증 후 승인된 실행기만 side effect를 수행해야 한다. [153634985]
3. WASI sandbox를 “완전히 안전하다”고 말할 수 있는가?
   - 아니며, runtime 권한과 host binding, resource limit, 출력 처리에 따라 보안 속성이 달라진다. [153741077]
4. Temporal activity에서 LLM 호출을 재시도할 때 고려할 점은?
   - 외부 호출 비용/중복, idempotency, timeout, 결과 저장, 재시도 정책과 workflow replay 경계를 설계해야 한다. [153741260]
5. 세션 token 통계 비동기 저장이 실패할 때 어떻게 발견할 것인가?
   - queue/outbox를 이용하고 retry/dead letter, 지연/실패 metric과 정합성 reconciliation을 둔다. [153741395]
6. trace에는 모든 prompt를 저장하는 것이 좋은가?
   - 아니다. 민감 정보와 비용·접근 위험을 고려해 최소 metadata/마스킹을 적용하고 보존 기간을 제한한다. [153742017]

## 용어집

| 용어 | 뜻 |
| --- | --- |
| orchestration | 여러 서비스/도구/단계를 순서와 조건에 따라 조정하는 일 |
| Temporal Workflow | 재시작·재생 가능한 업무 흐름 정의 |
| Activity | workflow가 실행하는 외부 부작용/작업 경계 |
| WASI | WebAssembly 모듈에 시스템 기능 접근을 제공하는 인터페이스 계층 |
| dry-run | 정책 결정 결과를 관측하지만 실행을 막지 않는 검증 모드 |
| fail-closed | 정책 평가/의존성 오류 시 기본적으로 거부하는 동작 |
| session context | 이어지는 요청에 필요한 대화/업무 상태 |
| trace/span | 한 요청의 분산 서비스 호출 관계와 개별 작업 구간 기록 |
| cardinality | metric label 조합의 수; 지나치게 커지면 저장·조회 비용이 증가 |
| outbox | DB 변경과 외부 메시지 발행을 재시도 가능하게 연결하는 패턴 |

## 원문 출처와 검토 상태

여덟 CSDN 본문을 Chrome에서 렌더링해 전체 읽었다. Shannon 저장소 링크는 원문에 있지만, 이 장에서는 그 저장소 checkout이나 해당 revision 코드를 audit하지 않았다. 따라서 아키텍처·기술 스택은 원문이 제시하는 구조로 인용하고, 코드/API/운영 동작이 실제 구현되어 있다고 추정하지 않는다.

| ID | 읽은 범위 | URL |
| --- | --- | --- |
| 153630430 | Shannon 개요, Go/Rust/Python 연결 방식과 전체 구조 주장 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153630430) |
| 153633113 | YAML 모델 설정과 fsnotify hot reload 설명 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153633113) |
| 153634985 | LLM provider manager, 도구 호출 및 token/cost tracking | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153634985) |
| 153635370 | OPA/Rego, off/dry-run/enforce와 정책 예 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153635370) |
| 153741077 | Rust agent core, WASI sandbox와 제한 예 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153741077) |
| 153741260 | Temporal workflow, DAG/React 패턴 스케치 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153741260) |
| 153741395 | Redis/PostgreSQL session, context와 token tracking | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153741395) |
| 153742017 | Prometheus, OpenTelemetry, Grafana 및 trace 예 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153742017) |

각 원문은 **CC BY-SA 4.0**을 표시한다. 재사용 시 저자·출처·라이선스와 변경 사실을 표시하고 동일조건변경허락 요건을 확인한다. 본문을 길게 복제하지 않고 설계 검토와 새 학습 체크리스트를 추가했다.
