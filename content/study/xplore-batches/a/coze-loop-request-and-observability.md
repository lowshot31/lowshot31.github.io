---
title: Coze Loop의 요청 경로와 관측 가능성
description: 프런트엔드에서 API 게이트웨이와 업무 계층, 추적·지표까지 요청 흐름을 학습한다.
stage: coze-loop-request-observability
order: 106
kind: 원문 기반 아키텍처 학습 노트
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, coze-loop, frontend, api, observability]
source_ids: [149750471, 149773997, 149807268]
coverage_status: complete
sources-read: [149750471, 149773997, 149807268]
---

# Coze Loop의 요청 경로와 관측 가능성

## 학습 목표와 선수 지식

화면 라우팅, HTTP 요청 진입점, 업무 로직, 데이터 형식, 운영 관측을 한 흐름으로 연결한다. React와 HTTP의 기초를 알면 좋다.

세 원문의 공개 본문을 열람했다. 149807268의 추적·지표 장과 Wire 장에서 함께 공개된 발췌 코드를 읽었다. 원문의 구조 설명을 학습용 사례로 다루고, 실제 적용 시에는 사용하는 저장소 버전과 생성 코드를 확인한다.

## 1. 화면에서 서버까지

149750471은 Coze Loop 화면에서 프롬프트 작성, 평가, 활동 관찰 작업을 하고 API 게이트웨이를 통해 백엔드와 통신한다고 설명한다. React 라우터의 지연 로딩, Suspense, 공통 레이아웃의 Outlet과 오류 경계가 본문 예로 나온다. 라우트별 화면 코드를 필요할 때 가져오고, 로딩 중 표시와 오류 처리를 화면 경계에 배치하는 방식이다. [원문 149750471](https://lvynote.blog.csdn.net/article/details/149750471)

    브라우저 화면 → API 요청 → 게이트웨이 미들웨어 → URL 라우트 → 핸들러
                 → 업무 애플리케이션 → 저장소 또는 외부 서비스 → DTO 응답

149773997은 Hertz 기반 Go 게이트웨이, 세션·접근 로그 미들웨어, URL 라우팅, LLM 관리 핸들러를 예로 든다. 게이트웨이는 인증·입력 점검·로그·트래픽 제어처럼 여러 요청에 공통인 처리를 맡고, 핸들러는 특정 엔드포인트를 업무 애플리케이션에 연결한다. 정책을 분산 구현하면 중복과 누락이 생긴다. 반대로 미들웨어 적용 범위를 잘못 정하면 보호할 경로가 빠질 수 있다. [원문 149773997](https://lvynote.blog.csdn.net/article/details/149773997)

원문은 Prompt, LLM, Evaluation, Data, Foundation, Observability를 업무 모듈 예로 든다. 이것은 글이 제시한 구조이며 현재 공개 저장소 구현의 검증 결과는 아니다. [원문 149773997](https://lvynote.blog.csdn.net/article/details/149773997)

## 2. DTO와 페이지 토큰

DTO(Data Transfer Object)는 모듈 사이에 데이터를 전달하는 구조다. 내부 DB 엔티티를 그대로 노출하는 대신 API 경계에 필요한 필드를 골라 응답 계약을 만들 수 있다. 원문은 JSON, XML, Protocol Buffers 등을 예로 든다. 웹 호환성, 내부 서비스 통신, 기존 시스템 연동 등 조건에 따라 형식을 선택한다. [원문 149773997](https://lvynote.blog.csdn.net/article/details/149773997)

아래는 본문 복사가 아닌 새 페이지네이션 예다.

    { "items": [{ "id": "m-101", "name": "demo-model" }], "nextPageToken": "next-cursor" }

다음 요청은 서버가 돌려준 토큰을 그대로 전달한다. 토큰이 비면 종료한다. 원문은 토큰에 커서 ID나 시간 같은 정보를 담을 수 있다고 설명한다. 토큰 내부를 클라이언트가 해석하지 않도록 하고, 정렬 기준이 안정적인지 확인해야 페이지 사이 중복과 누락을 줄일 수 있다. [원문 149773997](https://lvynote.blog.csdn.net/article/details/149773997)

## 3. 추적·지표·의존성 주입

원문은 추적이 특정 요청의 경로와 구간별 시간을, 지표가 요청량·오류·지연의 시간에 따른 추세를 보여 준다고 설명한다. Go 코드의 `StartSpan`은 새 span과 그 span을 이어갈 context를 반환한다. 원문 예의 태그에 모델 ID와 상태가 있으며, 완료된 span은 수집 서비스가 검증한 뒤 저장하고 나중에 질의한다. 서비스가 여러 사용자의 데이터를 저장하면 쓰기와 조회 양쪽에서 작업 공간 접근 권한을 확인한다. [원문 149807268](https://lvynote.blog.csdn.net/article/details/149807268)

    전체 오류율이 올랐나?       → 지표로 시간대와 추세를 확인
    요청 하나가 느린 이유는?   → trace의 span별 시간과 오류를 확인

원문의 Wire 장에서 `wire.NewSet`은 핸들러와 관리·실행 서비스의 생성자를 모으고, `wire.Build`가 어떤 조합으로 초기화할지 선언한다. 결과 파일 `wire_gen.go`는 실행할 Go 초기화 코드를 담는다. 생성 단계에서 구성 누락을 잡을 수 있지만, 초기화 순간의 연결 실패나 준비되지 않은 구성은 반환 오류로 처리해야 한다. [원문 149807268](https://lvynote.blog.csdn.net/article/details/149807268), [Coze Loop의 구조 문서](https://github.com/coze-dev/coze-loop/blob/main/ARCHITECTURE.md)

### 학습 예제 · 호출부에서 추적 기록을 주입하기

호스트가 모델 호출 함수와 기록 함수를 전달한다. 먼저 네트워크를 쓰지 않는 모델로 테스트하고, 같은 방식으로 실제 모델 연결을 주입할 수 있다.

```python
def build_handler(model, record_span):
    def handle(prompt):
        try:
            text = model(prompt)
        except TimeoutError:
            record_span("model_call", "timeout")
            raise
        record_span("model_call", "ok")
        return text
    return handle


spans = []


def collect_span(name, status):
    spans.append((name, status))


def unavailable_model(prompt):
    raise TimeoutError("실습용 모델 시간 초과")


handle = build_handler(str.upper, collect_span)
assert handle("hello") == "HELLO"
assert spans == [("model_call", "ok")]

try:
    build_handler(unavailable_model, collect_span)("hello")
except TimeoutError:
    assert spans[-1] == ("model_call", "timeout")
else:
    raise AssertionError("timeout was not propagated")
```

실제 추적 기록에는 같은 요청의 하위 호출을 묶을 식별자와 시간을 넣는다. 지표에는 요청 ID처럼 요청마다 달라지는 값을 레이블로 넣기보다 제한된 수의 작업 유형과 결과 코드로 집계한다. 지연에는 평균과 분포가 다른 정보를 주므로 지연이 길어진 일부 요청은 높은 백분위수와 개별 span을 함께 확인한다.

## 실습과 답

1. 공통 인증을 미들웨어에 두면 무엇이 좋아지고 무엇을 점검해야 할까?  
   **답:** 중복과 누락을 줄일 수 있다. 경로 적용 범위와 예외 라우트가 보호되는지 확인한다.
2. 페이지 토큰을 보내도 첫 페이지가 반복된다. 어디를 확인할까?  
   **답:** 토큰 전달·파싱, 응답의 새 토큰, 안정적인 서버 정렬을 점검한다.
3. 전체 오류율 추세와 단일 요청의 느린 구간은 각각 무엇으로 조사할까?  
   **답:** 전자는 지표, 후자는 추적 span을 본다.
4. 저장소 인터페이스를 주입하면 테스트에 어떤 이점이 있나?  
   **답:** 실제 DB 대신 가짜 구현을 제공해 외부 서비스 없이 핸들러를 검증할 수 있다.

## 용어·출처·라이선스

- 게이트웨이: 외부 요청의 공통 진입점.
- DTO: 경계 사이 데이터 전달용 구조.
- Trace/Span: 요청 경로와 그 내부의 작업 구간.
- Metrics: 시간에 따라 집계한 상태 수치.
- 의존성 주입: 필요한 구현을 외부 조립 지점에서 전달하는 방식.

- [149750471 — Coze Loop 프런트엔드 구조](https://lvynote.blog.csdn.net/article/details/149750471) — 본문 열람
- [149773997 — API 게이트웨이·업무 도메인·DTO·페이지 토큰](https://lvynote.blog.csdn.net/article/details/149773997) — 본문 열람
- [149807268 — 추적·지표·Wire](https://lvynote.blog.csdn.net/article/details/149807268) — 공개 본문 5·6장 전체 열람

세 원문 페이지에는 CC BY-SA 4.0 표시가 있었다. 장문 복사 없이 한국어로 재구성했고, 실습 예제는 새로 작성했다.
