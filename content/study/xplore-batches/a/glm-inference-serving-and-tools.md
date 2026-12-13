---
title: "GLM-4.5 서빙 구조: 추론 서버·라우터·도구 호출 경계"
description: GLM 모델 서버와 클라이언트 라우터의 역할을 나누고, SGLang/vLLM·프로토콜 파서·도구 실행 흐름과 운영 검증을 공부한다.
stage: glm-serving
order: 32
kind: 원문 기반 시스템 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, llm, inference, sglang, vllm, tool-calling, api]
source_ids: [150469083, 150469687]
coverage_status: complete
sources-read: [150469083, 150469687]
---

# GLM-4.5 서빙 구조: 추론 서버·라우터·도구 호출 경계

## 학습 목표와 범위

모델을 애플리케이션에서 쓰려면 가중치를 로드하는 것 외에도 요청을 받는 서버, 네트워크 API, 모델/요청 라우팅, 응답 형식, 필요하다면 외부 도구 실행 흐름이 필요하다. 이 장은 실제로 읽은 GLM-4.5 소개/Claude Code 연동 글과 SGLang/vLLM·tool/reasoning parser 글의 범위에서 이 구성요소를 설명한다. 제품 버전, 지원 체크포인트, API 옵션과 가격/성능은 바뀔 수 있으므로 원문의 명령을 최신 기준으로 보증하지 않는다. [150469083](https://lvynote.blog.csdn.net/article/details/150469083), [150469687](https://lvynote.blog.csdn.net/article/details/150469687)

**선행 지식:** HTTP 요청/응답, JSON, GPU 메모리, shell 명령과 환경 설정 파일의 기초.

## 1. 아키텍처를 네 개의 책임으로 분리한다

원문은 GLM-4.5 같은 모델을 “두뇌”, SGLang/vLLM을 추론 서버, 로컬의 Claude Code Router를 중계기처럼 비유한다. 기술적으로는 다음처럼 책임을 분리해 이해할 수 있다. [150469083](https://lvynote.blog.csdn.net/article/details/150469083), [150469687](https://lvynote.blog.csdn.net/article/details/150469687)

```mermaid
flowchart LR
  U[개발자 / 앱] --> C[클라이언트 또는 라우터]
  C -->|HTTP API 요청| S[추론 서버: SGLang 또는 vLLM]
  S --> M[로드된 모델 + tokenizer]
  M --> S
  S -->|텍스트 또는 구조화된 tool call| C
  C --> O[도구 실행기 / 서비스]
  O -->|도구 결과| C
  C -->|결과를 포함한 후속 요청| S
  S --> U
```

1. **모델:** 다음 token 분포를 계산한다.
2. **추론 서버:** 모델과 tokenizer를 로드하고 생성 요청을 스케줄링하며 API 응답을 만든다.
3. **클라이언트/라우터:** 요청을 적절한 provider/model endpoint로 보내고 프로토콜을 맞춘다.
4. **도구 실행기:** 서버/애플리케이션이 허용한 함수만 실제 실행하고 결과를 대화에 전달한다.

이 구분을 놓치면 “모델이 도구를 언급했다”를 “도구가 실행됐다”로 잘못 판단할 수 있다.

## 2. 추론 서버는 생성 작업과 자원을 관리한다

원문은 SGLang과 vLLM을 GPU에 모델을 올리고 여러 요청을 처리하는 서빙 프레임워크로 소개한다. batching, 메모리 관리, KV cache와 여러 최적화가 동시 요청 처리량과 지연 시간에 영향을 준다는 큰 방향은 이해할 수 있다. 한편 “한쪽은 구조화 생성에 우수, 한쪽은 항상 throughput 우수” 같은 표의 일반화는 버전·모델·워크로드에 따라 달라지므로 최신 벤치마크로 받아들이지 않는다. [150469687](https://lvynote.blog.csdn.net/article/details/150469687)

서버가 대략 수행하는 일은 모델/토크나이저 로드, 요청 검증, 토큰화, prefill과 decode 스케줄링, GPU 메모리 관리, stop 조건 처리, 응답 반환이다. 서빙 프레임워크가 “load balancing” 자체라고 단순화하기 어렵다. 멀티서버 load balancer와 추론 런타임은 다른 계층에 놓일 수 있다. 원문은 추론 서버를 요청을 효율적으로 처리하는 관리 계층으로 소개한다. [150469687](https://lvynote.blog.csdn.net/article/details/150469687)

### 설치/실행 명령을 읽을 때의 질문

원문은 `sglang.launch_server` 또는 `vllm serve`로 GLM 계열 체크포인트를 올리고, 서버 이름/port와 tensor parallel size를 지정하는 예를 든다. 실행 명령은 해당 시점의 예시다. 최신 프레임워크 버전에서 모델 아키텍처, 체크포인트 revision, quantization, GPU 수, tokenizer template, max context, tool-call schema가 실제로 호환되는지 검증해야 한다. [150469083](https://lvynote.blog.csdn.net/article/details/150469083), [150469687](https://lvynote.blog.csdn.net/article/details/150469687)

실행 전에 확인할 체크리스트:

- 현재 프레임워크 버전과 설치 문서의 launch 옵션
- 체크포인트 id와 고정한 revision
- GPU 총 메모리와 모델/context 동시 요청 시 예상 사용량
- API endpoint가 기대하는 OpenAI-compatible 요청 필드인지
- max context, stop tokens, chat template
- 기본 인증, 방화벽, TLS, 요청 rate limit과 로그의 민감정보 처리

## 3. 모델 API와 로컬 개발 라우터

두 번째 본문은 GLM 서버를 실행한 다음 Claude Code Router 같은 로컬 프로세스가 서버의 HTTP endpoint를 provider로 등록하고, CLI가 라우터를 통해 요청을 보내는 흐름을 설명한다. 이 문서는 특정 시점의 도구 통합 예이며, 현재 제품의 지원 상태나 공식 호환성 보증은 아니다. 패키지 설치 명령과 config schema는 설치된 router 버전의 문서를 기준으로 다시 확인한다. [150469083](https://lvynote.blog.csdn.net/article/details/150469083)

```json
{
  "provider": "example-local-model",
  "base_url": "https://model.example.internal/v1",
  "model": "model-alias",
  "credential_source": "환경변수 또는 비밀 저장소"
}
```

위는 설정 필드의 목적을 보여주기 위한 **새로 쓴 가상 예시**다. 원문의 JSON 스키마를 그대로 복사하지 않았다. 실제 router가 기대하는 키와 endpoint path, API key 의미를 해당 버전 문서에서 확인한다. 민감한 키는 파일이나 코드에 평문으로 넣지 않고, 접근권한을 제한한 secret manager/환경 변수 등 운영 정책에 맞게 관리한다.

## 4. Tool parser는 도구 실행기와 다르다

원문은 `--tool-call-parser glm45`와 `--reasoning-parser glm45` 같은 서버 설정을 소개하고, tool parser가 모델의 구조화된 출력에서 도구 호출 신호를 읽는다고 설명한다. [150469687](https://lvynote.blog.csdn.net/article/details/150469687)

중요한 경계: **파서는 형식을 해석하고 구조화할 수 있지만, 그 사실만으로 외부 도구를 안전하게 실행하지는 않는다.** 실제 호출에는 허용목록, 인자 스키마 검증, 실행 격리/권한, timeout, audit log, 결과를 모델에 되돌리는 orchestration이 필요하다.

```text
사용자 요청
  → 모델의 구조화된 tool-call 출력
  → parser가 이름과 JSON 인자를 추출
  → 애플리케이션이 허용목록과 스키마 검사
  → 격리된 실행기가 도구 수행
  → 결과를 대화에 넣어 모델에 후속 요청
  → 최종 응답
```

예를 들어 모델이 `weather.lookup(city="Seoul")`를 출력했다면, 서버는 이름/인자 형식을 이해할 뿐이다. 실제 날씨 조회를 하려면 애플리케이션이 이 함수가 허용된 도구인지 확인하고, API 호출을 직접 수행해야 한다. 모델의 텍스트를 임의 shell 명령으로 실행해서는 안 된다. (교육용 합성 예시)

원문은 reasoning parser가 모델의 reasoning과 final answer를 나눈다는 설명을 덧붙인다. 이를 “파서가 모델에 추론 능력을 추가한다”거나 애플리케이션 사용자에게 내부 사고를 반드시 노출해야 한다는 뜻으로 읽지 않는다. parser는 출력 형식을 구분하는 레이어다. 사용자에게 보이는 답변/로그 범위는 모델 프로토콜과 제품 정책에 따라 명확히 결정해야 한다. [150469687](https://lvynote.blog.csdn.net/article/details/150469687)

## 5. 네트워크 노출은 모델 성능 설정과 별개로 설계한다

원문 명령에는 `--host 0.0.0.0` 예가 나온다. 이는 서버가 모든 인터페이스에서 연결을 받도록 할 수 있다는 의미이며, 공개 인터넷에 인증 없이 노출하라는 권고가 아니다. 실습을 로컬에서만 할 때는 loopback에 바인딩하고, 원격 접속이 필요하면 private network/VPN, 인증, TLS, 방화벽, rate limit와 자원 사용 한도를 설정한다. 원문의 `api_key: "EMPTY"` 예도 로컬 테스트용 편의 설정으로만 취급하고 신뢰할 수 없는 네트워크에 노출하지 않는다. [150469083](https://lvynote.blog.csdn.net/article/details/150469083), [150469687](https://lvynote.blog.csdn.net/article/details/150469687)

## 6. 서비스 확인을 위한 최소 검증

| 계층 | 검증 방법 | 성공으로 오해하면 안 되는 것 |
| --- | --- | --- |
| 프로세스 | 서버 health endpoint/로그와 종료 코드 확인 | 프로세스가 떠도 모델 로드가 완료됐다고 단정할 수 없음 |
| API | 최소 prompt, 예상 response schema 확인 | 200 OK가 모델 품질/올바른 답을 보장하지 않음 |
| 동시성 | 동시 요청 수를 단계적으로 올리고 대기/오류/메모리 측정 | 단일 요청 속도만으로 운영 처리량을 판단할 수 없음 |
| tool call | 허용/거부 함수, 잘못된 JSON, timeout, 실패 응답 시험 | parser가 호출을 추출했다고 도구 실행이 성공한 것은 아님 |
| 접근 제어 | 인증 없는 접근을 거부하는지 점검 | 포트 번호를 바꿔도 인증이 생기는 것은 아님 |
| 재현성 | 모델/서버 버전, GPU, 설정, workload 기록 | 원문 비교표나 예시 수치가 현재 결과와 같다고 가정할 수 없음 |

### 교육용 API smoke test 흐름

```python
# 개념 의사 코드: 실제 endpoint와 SDK는 설치한 서버 문서 기준
response = client.chat.completions.create(
    model="model-alias",
    messages=[{"role": "user", "content": "한 문장으로 답해줘: 2+2는?"}],
    max_tokens=32,
)

assert response.choices
assert response.choices[0].message.content
```

실제 테스트에서는 timeout을 주고, 실패 응답·빈 응답·잘못된 JSON·서버 중단을 확인한다. 키나 민감한 사용자 요청을 테스트 로그에 기록하지 않는다.

## 확인 문제와 답

1. SGLang/vLLM 서버가 모델의 도구 호출을 자동으로 안전 실행한다고 단정할 수 없는 이유는?
   - parser는 구조화된 출력을 해석하는 계층이고, 실행기·권한 검사·격리·timeout 정책은 별도 orchestration 책임이다. [150469687]
2. `0.0.0.0`과 `127.0.0.1` 설정을 어떻게 구분해야 하는가?
   - 전자는 호스트 인터페이스 전체에서 연결을 받도록 할 수 있고, 후자는 로컬 호스트 접근에 한정하는 용도다. 원격 서비스에는 인증/네트워크 보호가 추가로 필요하다. [150469687]
3. 로컬 라우터를 두는 이유는?
   - 클라이언트와 모델 서버의 API 설정/라우팅을 중계하는 구성요소로 쓸 수 있다. 실제 지원과 schema는 버전별 확인이 필요하다. [150469083]
4. 원문 성능 비교표를 지금 선택 기준으로 직접 사용할 수 없는 까닭은?
   - 모델 버전, 프레임워크 버전, 하드웨어, batch/workload와 측정 방법이 같은지 확인하지 않은 숫자이기 때문이다. [150469687]

## 용어집

| 용어 | 뜻 |
| --- | --- |
| inference server | 학습된 모델에 요청을 받아 생성을 수행하는 서빙 런타임 |
| throughput | 단위 시간에 완료하는 요청/토큰 양 |
| latency | 요청을 보낸 시점부터 응답이 도착할 때까지 걸리는 시간 |
| batching | 여러 요청/sequence를 함께 처리해 GPU 활용을 높이는 방식 |
| KV cache | 생성 중 이전 attention key/value를 저장해 반복 계산을 줄이는 메모리 |
| router/provider | 클라이언트 요청을 특정 모델 API와 설정으로 연결하는 중계 구성 |
| tool-call parser | 모델 출력에서 구조화된 도구 호출 이름/인자를 해석하는 모듈 |
| orchestration | 모델·도구·결과 전달을 통제하는 응용 흐름 |
| tensor parallelism | 모델 계산/가중치를 여러 GPU에 나누는 병렬화 방식 |

## 원문 출처와 저작권

아래 두 CSDN 본문을 Chrome에서 렌더링한 전체 글로 확인했다. 모델 성능/순위와 설치 명령, tool parser 설명은 원문 시점의 서술로만 인용하며 최신 호환성이나 성능 보장으로 제시하지 않는다. [150469083](https://lvynote.blog.csdn.net/article/details/150469083), [150469687](https://lvynote.blog.csdn.net/article/details/150469687)

| ID | 읽은 범위 | URL |
| --- | --- | --- |
| 150469083 | GLM-4.5 모델 계열 소개와 Claude Code Router 통합 흐름 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/150469083) |
| 150469687 | SGLang/vLLM 서버, tool/reasoning parser 구성 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/150469687) |

두 원문은 **CC BY-SA 4.0**을 표시한다. 재사용할 때 저자·출처·라이선스 및 변경 사실 표시와 동일조건변경허락 요건을 지킨다. 이 노트는 한국어 재구성·비판·새로운 합성 예제를 추가했고, 장문의 원문 문구는 복제하지 않았다.
