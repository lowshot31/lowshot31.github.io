---
title: MLflow AI 게이트웨이와 Trace 관측성
description: 여러 모델 endpoint를 공통 API로 노출하는 게이트웨이 개념과 Trace/Span 계층을 읽고 운영 전 검증점을 정리한다.
stage: mlflow-serving-observability
order: 41
kind: 원문 기반 엔지니어링 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, mlflow, ai-gateway, tracing, observability, rate-limiting]
source_ids: [153530788]
coverage_status: complete
sources-read: [153530788]
---

# MLflow AI 게이트웨이와 Trace 관측성

모델을 호출하는 클라이언트가 공급자마다 다른 endpoint와 인증 방식을 직접 알게 되면, 모델을 바꾸거나 요청을 관찰하기 어렵다. 게이트웨이는 외부 호출 경로를 모으고, tracing은 하나의 요청이 내부 여러 단계에서 어떻게 처리됐는지 기록한다. 이 장은 CSDN 본문 하나를 끝까지 확인해 게이트웨이 구성, 제한 개념, Trace/Span과 오류 관찰 흐름을 재구성했다.

**선행 지식:** HTTP/REST 요청, Python 함수 호출, 환경변수로 secret을 설정하는 방식, 서비스의 latency/error 지표를 알고 있으면 좋다.

> **시대·검증 범위:** 원문은 MLflow AI Gateway 관련 endpoint 명칭, 설치 명령, CLI, YAML 스키마 및 Trace API 예시를 소개한다. 이들은 작성 당시의 설명일 수 있으므로 이 노트를 현재 MLflow API 문서나 실행 검증 결과로 보아서는 안 된다. 배포 전에 선택한 MLflow 버전의 공식 문서와 실제 CLI/schema를 확인한다.

## 1. 게이트웨이의 역할

원문은 MLflow AI Gateway를 OpenAI 같은 외부 공급자와 자체 모델을 공통 REST 입구 뒤에 연결하는 구성으로 설명한다. 중심 개념은 Provider(모델 제공자), Endpoint(호출자가 사용하는 경로와 요청 유형), Route(어떤 처리기로 요청을 보낼지 정하는 라우팅)다. 게이트웨이에 인증정보 관리와 호출 제한을 모으는 구성을 제시한다. [153530788](https://lvynote.blog.csdn.net/article/details/153530788)

```mermaid
flowchart LR
  CLIENT[내부 클라이언트] --> GW[공통 AI 게이트웨이]
  GW --> AUTH[인증정보·접근 정책]
  GW --> LIMIT[요청량 정책]
  GW --> ROUTE[endpoint 유형별 라우팅]
  ROUTE --> OA[외부 모델 공급자]
  ROUTE --> SELF[자체 모델 서비스]
  GW --> OBS[요청·오류·지연 관찰]
```

공통 API가 제공하는 것은 클라이언트 연결 방식을 단순하게 하는 추상화다. 모델별 기능 차이, 응답 스키마 차이, 오류 특성이 사라지는 것은 아니다. 호출자가 의존하는 공통 request/response 계약과 provider 고유 옵션을 명확히 나눠야 한다. [153530788](https://lvynote.blog.csdn.net/article/details/153530788)

## 2. endpoint 설정과 최소 요청 흐름

원문은 endpoint 이름, `llm/v1/chat` 유형, provider와 모델 이름, 환경변수에서 읽는 API key, 호출 제한을 YAML로 선언한 뒤 gateway 프로세스를 시작하고 endpoint 경로로 POST 요청을 보내는 예를 보여준다. 이는 원문 예제의 구조를 요약한 것이며 아래 코드는 실행 확인용이 아니다. [153530788](https://lvynote.blog.csdn.net/article/details/153530788)

```yaml
# 원문 개념을 위한 축약 예. 실제 필드 이름과 지원 여부는 설치 버전에서 확인.
endpoints:
  - name: assistant
    endpoint_type: llm/v1/chat
    model:
      provider: openai
      name: model-name
      config:
        api_key: ${OPENAI_API_KEY}
```

```bash
# 원문은 localhost의 endpoint에 messages를 POST하는 예를 제시한다.
curl -X POST http://localhost:8000/endpoints/assistant/invocations \
  -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"요약해줘"}]}'
```

**직접 만든 예시의 안전 점검:** secret은 소스 저장소의 YAML에 실제 값을 쓰지 말고 secret manager나 배포 플랫폼의 안전한 환경변수 주입을 사용한다. 프로세스가 시작될 때 필수 secret이 없으면 빠르게 실패시키며, 로그·예외·trace에 credential을 남기지 않는다. 내부 endpoint의 인증·네트워크 경계·사용자별 권한은 gateway 내부 인증과 별개로 설계한다.

### 버전 계약 체크

원문은 `mlflow[genai]` 설치와 `mlflow gateway start` CLI, 특정 endpoint URL/YAML을 예로 든다. 패키지 extra, gateway 기능, OpenAI 호환 route, 모델 명칭은 버전에 따라 달라질 수 있다. 아래를 선택한 버전에서 직접 확인한다. [153530788](https://lvynote.blog.csdn.net/article/details/153530788)

1. 설치하려는 MLflow 버전에서 gateway 기능과 provider가 지원되는가?
2. CLI의 명령과 인자, config schema가 해당 릴리스 문서와 일치하는가?
3. endpoint가 받는 request/response가 사용하는 SDK와 일치하는가?
4. 인증과 rate limit이 실제 요청에서 적용되며 실패 시 fail-closed 하는가?

## 3. 제한 정책과 토큰 버킷

원문은 `calls`와 `renewal_period` 형식의 제한 예를 소개하고, 일정한 속도로 토큰을 채우며 요청마다 토큰을 소비하는 Token Bucket 직관을 설명한다. 버킷이 가득 차면 잠깐의 burst를 허용하고, 빈 상태에서는 회복 속도까지 추가 요청을 제한한다. [153530788](https://lvynote.blog.csdn.net/article/details/153530788)

원문의 설정 예시와 토큰 버킷은 **동일 구현이라는 보장이 없다.** 요청 수/시간 창 설정은 고정 창 또는 공급자별 quota 표현일 수 있고, token bucket은 별도의 알고리즘이다. 실제 limiter에서 지원하는 정책, burst 의미, 동시성, 저장소 범위(프로세스 단위인지 클러스터 공유인지), clock drift와 재시도 처리 방식을 확인한다.

운영 제한은 최소한 세 축으로 나누어 생각한다.

| 정책 | 목적 | 확인할 점 |
| --- | --- | --- |
| 요청량 제한 | 계정/사용자/endpoint당 호출 속도 관리 | 분산 인스턴스 간 합산, 짧은 burst, 응답 코드 |
| 비용/토큰 예산 | 비용 폭주 방지 | 요청 전 추정과 완료 후 실제 사용량 보정 |
| 동시성 제한 | 공급자나 모델에 가해지는 병렬 부하 억제 | timeout, queue, 재시도와 중복 요청 |

## 4. 관측성: Trace와 Span을 구분하기

원문은 Trace를 단일 요청의 end-to-end 실행 과정, Span을 그 과정 안의 개별 작업 구간으로 정의한다. 예시 속 `trace_id`, `span_id`, `parent_id`, 시작 시각, 실행 시간, 입력/출력, 상태, 이벤트 등을 이용해 부모-자식 실행 관계와 오류 지점을 표현한다. [153530788](https://lvynote.blog.csdn.net/article/details/153530788)

```text
Trace: 사용자의 한 번의 질문 처리
├── Span: 요청 검증
├── Span: 검색
└── Span: LLM 호출
    ├── Event: provider 요청 시작
    └── Event: provider 응답 수신
```

원문은 `@mlflow.trace`로 함수 단계를 계측하고 `start_span` 문맥 안에서 입력/출력을 설정하는 예를 소개한다. 함수 단위 Span을 붙이면 검색과 생성 중 어느 단계가 느리거나 실패하는지 구분할 수 있다. 정확한 decorator/parent context API와 status·exception 기록 API는 MLflow 버전에서 다시 확인해야 한다. [153530788](https://lvynote.blog.csdn.net/article/details/153530788)

```python
# 개념 예제: import/API 이름은 대상 MLflow 버전 문서에서 확인한다.
@trace_function
def retrieve(query):
    return search_index(query)

@trace_function
def answer(query):
    docs = retrieve(query)
    return call_model(query, docs)
```

이 코드는 **교재가 새로 쓴 의사 코드**다. 원문에는 별도 구현 예시가 있지만 이를 최신 API로 옮겼다고 주장하지 않는다. 실제 계측 시 모델 prompt, 개인 정보, 검색 문서, token, 응답 본문을 무심코 수집하지 않도록 기록 범위와 보존 기간을 설계한다.

## 5. Trace를 이용해 병목과 실패를 찾기

원문은 Trace의 전체 지연, Span의 구간별 소요 시간, 시간 창 내 Span 개수, ERROR 상태와 예외 기록, 사용자 정의 event, sampling 설정을 소개한다. 이런 데이터로 “전체 요청이 느린가?”와 “검색·외부 모델·내부 후처리 중 어느 구간이 문제인가?”를 다른 수준에서 분석할 수 있다. [153530788](https://lvynote.blog.csdn.net/article/details/153530788)

### 지표 설계

- **End-to-end latency:** 사용자가 요청한 순간부터 응답이 끝날 때까지. p50·p95·p99를 나누어 tail latency를 확인한다.
- **Span latency:** 개별 작업 시간. parent와 child의 중첩 구간을 합산할 때 두 번 세지 않도록 주의한다.
- **Error rate:** 상태가 실패인 요청 비율과 오류 유형. timeout·rate limit·validation error를 구분한다.
- **Throughput:** 시간 창당 요청/Span 수. 성공/실패와 batch·retry를 분리해 해석한다.
- **Sampling:** 저장 비용을 줄이는 대신 놓치는 사건이 생긴다. 느린 요청이나 오류를 별도 보존하는 정책은 실제 backend가 지원하는지 검증한다.

원문은 20% sampling과 임계시간을 넘는 요청 강제 기록 예시를 든다. 이 설정이 어떤 tracer에 적용되고 오류가 항상 보존되는지는 설명만으로 확정할 수 없으므로 설치 버전의 기능을 확인한다. 특히 trace 데이터의 입력/출력에 민감한 사용자 정보가 들어가는지 먼저 검토한다. [153530788](https://lvynote.blog.csdn.net/article/details/153530788)

## 6. 실습: 계측 설계표 작성하기

실제 API를 호출하기 전 아래 표를 작성한다. 각 행의 span은 질문에 답할 수 있을 만큼 세분화하되, 의미 없는 함수마다 만들지 않는다.

| 단계 | Span 이름 | 입력/출력 수집 여부 | 민감 데이터 처리 | 성공/오류 기준 |
| --- | --- | --- | --- | --- |
| 요청 검증 | `request.validate` | 길이·schema 요약만 | 원문 메시지 제외 | 잘못된 schema는 validation error |
| 검색 | `retrieval.search` | 결과 수, 지연시간 | 문서 원문 제외 | timeout과 빈 결과 구분 |
| 모델 호출 | `model.generate` | token 수·모델명 | prompt/응답 본문 제외 기본 | provider error와 limit 구분 |
| 응답 조립 | `response.build` | output 길이 | 사용자 데이터 제거 | schema 위반 기록 |

이 표는 **교재에서 새로 만든 실습 자료**다. 서비스 성격과 규정에 맞게 보존 기간·접근 권한·삭제 요구도 정한다. [153530788](https://lvynote.blog.csdn.net/article/details/153530788)

## 연습 문제

1. Provider와 Endpoint의 역할 차이를 설명하라.
2. 설정이 “분당 30회”라고 되어 있을 때 이를 token bucket이라 단정할 수 없는 이유는 무엇인가?
3. 한 사용자의 질문에서 검색은 40ms, 모델 호출은 1.8초 걸렸다. 어느 종류의 span이 원인 진단에 필요한가?
4. Trace에 prompt와 출력 전체를 남길 때 발생할 수 있는 위험을 두 가지 적어라.
5. 20% sampling이면 모든 오류가 20% 확률로만 보존되는가? 답을 뒷받침하려면 무엇을 확인해야 하는가?

### 답안

1. Provider는 호출 대상 공급자/모델 서비스 쪽을 나타내며, Endpoint는 클라이언트가 호출하는 명명된 API 경로와 요청 유형을 나타낸다. 실제 gateway의 구체 계약은 버전 문서를 확인한다. [153530788](https://lvynote.blog.csdn.net/article/details/153530788)
2. 호출 횟수와 갱신 구간만으로 limiter 알고리즘은 특정되지 않는다. fixed window, sliding window, token bucket 등 구현과 burst 정책이 다를 수 있다. [153530788](https://lvynote.blog.csdn.net/article/details/153530788)
3. 검색과 모델 호출을 각각 별도 Span으로 계측하고 부모 Trace에 묶어야 구간별 지연이 구분된다. [153530788](https://lvynote.blog.csdn.net/article/details/153530788)
4. 개인 정보·기밀 prompt 노출, 자격 증명·검색 문서 유출, 저장 비용 및 보존 정책 위반 등이 있다. 기록 필드를 최소화하고 접근 제어·마스킹·보존 기간을 설계한다.
5. 아니다. sampling 방식과 오류/지연 예외 보존 규칙에 따라 달라진다. 어떤 tracer/backend가 sampling을 수행하는지, 오류 강제 기록이 실제로 지원되는지 문서와 테스트로 확인해야 한다. [153530788](https://lvynote.blog.csdn.net/article/details/153530788)

## 용어집

| 용어 | 뜻 |
| --- | --- |
| AI gateway | 여러 모델 공급자/서비스 호출을 공통 API와 정책 계층 뒤에 모으는 구성 |
| Provider | gateway가 요청을 전달하는 모델 제공자 또는 서비스 |
| Endpoint | 클라이언트가 호출하는 이름 있는 API 경로·요청 유형 |
| Rate limit | 일정 시간 동안 허용할 요청량을 제한하는 정책 |
| Token bucket | 정해진 속도로 토큰을 보충하고 요청 때 소비해 burst와 평균 속도를 조절하는 limiter 모델 |
| Trace | 한 요청이 여러 작업을 거치는 전체 실행 기록 |
| Span | Trace 안의 개별 작업 구간 및 그 입력/출력·상태·시간 정보 |
| Event | Span 도중 발생한 특정 이벤트를 남기는 기록 |
| Sampling | 모든 요청 대신 일부 Trace를 선택해 수집하는 정책 |
| Tail latency | 지연시간 분포의 느린 구간, 예를 들어 p95/p99 |

## 원문 출처, 저작권 및 검토 범위

ID 153530788의 CSDN 본문 전체를 Chrome 렌더링 페이지에서 읽고 이 장으로 재구성했다. 원문은 게이트웨이 배포 예시 뒤에 Trace/Span 및 관측성 내용을 함께 담는다. 설명과 코드 예시는 이 글의 본문을 바탕으로 요약했으며, 현재 MLflow 버전에서 CLI·YAML·API를 실행해 보지 않았다. 원문 페이지의 라이선스 표기는 본문 확인 범위에서 판독하지 못해 재배포 전 해당 페이지의 저작권 조건을 확인해야 한다. 긴 원문 문장은 복사하지 않았다.

- [CSDN 원문 153530788 — MLflow AI 게이트웨이 배포/추적](https://lvynote.blog.csdn.net/article/details/153530788)
