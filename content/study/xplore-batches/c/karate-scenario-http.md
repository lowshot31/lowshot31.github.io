---
title: "Karate 시나리오 엔진과 HTTP 요청 구성"
description: "ScenarioEngine의 시나리오별 상태와 변수, 요청 빌더의 단계적 구성을 통해 API 테스트가 실행되는 흐름을 배운다."
stage: karate-scenario-http
order: 86
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["151792773", "151794382"]
---

# Karate 시나리오 엔진과 HTTP 요청 구성

Karate의 `.feature` 파일은 사람이 읽는 단계 표현이고, 실제 실행은 시나리오별 런타임이 맡는다. `ScenarioEngine`은 현재 시나리오 변수·설정·JavaScript 실행 환경을 관리하고, HTTP 키워드를 요청 구성기로 연결한다. 이 구조를 이해하면 단계 사이 변수 공유, 요청 조립 시점, 실패의 범위를 구분할 수 있다.

## 학습 목표

- ScenarioEngine과 ScenarioRuntime의 역할을 구별한다.
- 한 Scenario 안에서 `def`로 만든 값이 다음 단계에 전달되는 원리를 설명한다.
- URL·path·param·header·request·method로 HTTP 요청을 구성한다.
- 시나리오 간 상태 누출을 막는 격리의 의미를 이해한다.

## 1. ScenarioEngine은 현재 시나리오의 실행 상태다

테스트가 시작되면 시나리오별 실행 컨텍스트와 엔진이 만들어진다. 엔진은 변수를 map 형태로 보관하고, 설정과 JS 평가기를 준비하며, Gherkin 키워드를 실제 기능에 연결한다. `response`, `responseStatus`처럼 실행 중 생기는 값과 `def`로 정의한 변수가 현재 시나리오 안에서 다음 단계에 사용된다. 독립 시나리오는 새로운 상태 공간에서 시작해 한 시나리오의 임시 값이 다른 시나리오의 결과에 섞이지 않게 한다.

```gherkin
Scenario: 상품을 만든 뒤 조회한다
  Given url baseUrl
  And path 'items'
  And request { name: 'notebook', quantity: 2 }
  When method post
  Then status 201
  And match response.name == 'notebook'
  * def itemId = response.id

  Given path 'items', itemId
  When method get
  Then status 200
  And match response.id == itemId
```

예시에서는 첫 요청의 `response.id`를 `itemId`로 저장해 두 번째 요청 경로에 사용한다. 실제 서버 계약에 맞춰 생성 성공 상태, ID 타입, 조회 경로를 수정한다. 외부 상태를 공유하는 테스트라면 데이터 정리와 병렬 실행 충돌도 다뤄야 한다.

## 2. HTTP 요청 빌더는 단계 입력을 요청 객체로 모은다

Karate의 `url`, `path`, `param`, `header`, `form field`, `request`는 각각 URL의 기반, 경로 구간, 쿼리, 헤더, 폼 필드, 본문을 구성한다. 키워드는 요청을 조각별로 기록하며, `method` 단계에서 완성된 요청을 만들고 HTTP 클라이언트에 넘긴다. 즉 `.feature`의 단계와 네트워크 전송은 같은 동작이 아니다.

```gherkin
Scenario: 검색 API
  Given url baseUrl
  And path 'v1', 'search'
  And param q = 'C++ & networking'
  And param limit = 10
  And header Authorization = 'Bearer ' + token
  When method get
  Then status 200
  And match response.items == '#array'
```

URI 인코딩, 헤더 인증 방식, 응답 스키마는 실제 API 계약에 맡긴다. 토큰을 소스나 로그에 남기지 말고 CI secret에서 주입한다. 재사용 가능한 기본 URL·timeout 설정과 시나리오별 요청 값을 구분하면 환경 변경이 쉬워진다.

## 요청 흐름을 점검하기

요청 단계에서 URL과 본문을 설정한 뒤 `method post`를 실행했다. 서버 오류가 났을 때 점검 순서를 적어 보라.

**답 예시:** 기반 URL과 경로 결합, 쿼리 인코딩, 인증·Content-Type 헤더, 요청 본문 직렬화, 실제 응답 상태·본문 순으로 확인한다. 로그에는 민감한 헤더와 개인정보를 마스킹한다.

## 용어

- **ScenarioRuntime**: 개별 시나리오 실행을 조직하는 런타임.
- **ScenarioEngine**: 현재 시나리오의 변수·설정·키워드 동작을 관리하는 엔진.
- **요청 빌더**: 각 테스트 단계에서 받은 정보를 모아 최종 HTTP 요청을 만드는 객체.
- **격리**: 한 테스트 실행의 임시 상태가 다른 실행으로 새지 않게 하는 경계.

## 원문에서 확인한 범위

- [ScenarioEngine 변수 관리](https://lvynote.blog.csdn.net/article/details/151792773)
- [HttpRequestBuilder](https://lvynote.blog.csdn.net/article/details/151794382)
