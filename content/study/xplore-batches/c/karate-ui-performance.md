---
title: "Karate UI 자동화와 Gatling 부하 테스트 연결"
description: "브라우저 UI 상호작용을 기다림·검증 중심으로 설계하고 기존 Karate API 시나리오를 성능 테스트로 재사용한다."
stage: karate-ui-performance
order: 87
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["151820811", "151821541"]
---

# Karate UI 자동화와 Gatling 부하 테스트 연결

Karate는 API 시나리오와 UI 동작을 테스트하며, 원문은 Playwright 기반 `Driver` 인터페이스와 Gatling 연결을 설명한다. UI 테스트는 요소를 찾고 조작한 뒤 비동기 렌더링을 기다려 검증한다. 부하 테스트는 이와 다른 목적이다. 사용자 수와 요청률을 제어하고 요청을 의미 있는 이름으로 집계해 시스템의 응답 특성을 측정한다.

## 학습 목표

- 브라우저 Driver의 탐색·조작·대기·검증 흐름을 작성한다.
- 고정 대기보다 조건 대기를 우선하는 이유를 설명한다.
- KarateProtocol이 동적 URL을 통계에서 묶는 이유를 이해한다.
- 기능 테스트 결과와 부하 테스트 결과를 구분한다.

## 1. UI 테스트는 조건이 만족될 때까지 기다린다

Driver는 페이지 이동, 요소 입력, 클릭, 상태 확인 등을 맡는다. `configure driver`로 브라우저 종류를 정한 뒤 `driver` 키워드에 테스트 서버의 이동 URL을 전달한다. [Karate UI 테스트 문서](https://docs.karatelabs.io/ui-testing/quick-start/)

```gherkin
Scenario: 로그인 성공 메시지 표시
  * configure driver = { type: 'chrome' }
  * driver baseUrl + '/login'
  * driver.input('#username', username)
  * driver.input('#password', password)
  * driver.click('#loginButton')
  * driver.waitForText('#welcomeMessage', 'Welcome')
  * match driver.text('#welcomeMessage') contains username
```

하드코딩 `sleep`은 빠른 환경에선 느리고 느린 환경에선 부족해 테스트를 불안정하게 한다. 조건 대기와 적절한 제한 시간을 두고, 요소 식별자는 안정적인 접근성 이름이나 명확한 테스트 ID를 우선한다. 로그인 비밀번호는 코드에 저장하지 않는다. 원문의 예시는 Karate/Playwright 버전별 API가 있을 수 있으므로 사용 중인 버전 문서와 일치하는지 확인한다.

## 2. Gatling에서 요청을 일관되게 집계한다

API 테스트를 성능 시나리오로 재사용하면 테스트와 부하 모델 사이 중복을 줄일 수 있다. 그러나 `/users/100`, `/users/101`처럼 동적 경로를 개별 요청으로 집계하면 리포트가 수많은 항목으로 쪼개진다. KarateProtocol은 URI 패턴을 `/users/{id}`처럼 정규화하고, 필요하면 `nameResolver`로 의미 있는 요청명을 선택한다. 프로토콜 설정에는 endpoint별 pause와 대상 Karate 환경도 포함될 수 있다.

```java
KarateProtocolBuilder protocol = karateProtocol(
    uri("/users/{id}").nil(),
    uri("/users").pauseFor(method("get", 15), method("post", 25))
);
protocol.runner.karateEnv("perf");

ScenarioBuilder getUser = scenario("사용자 조회").exec(
    karateFeature("classpath:perf/users.feature")
);
setUp(getUser.injectOpen(rampUsers(10).during(5)).protocols(protocol));
```

위 설정은 API 설명용이며 실제 트래픽 생성 전에 목표 사용자 수, 도착률, think time, 테스트 데이터, 환경 격리를 정한다. 기능 테스트 통과는 부하 테스트의 성공을 보장하지 않는다. 응답시간 분포, 오류율, 서버 자원과 요청 집계명을 함께 읽는다.

## 연습

1. UI 테스트에 `sleep(5000)`을 넣는 대신 조건 대기를 쓰면 무엇이 개선되는가?
2. 동적 사용자 ID를 요청 그룹 이름으로 정규화하지 않았을 때 리포트에서 생길 수 있는 문제는?

**답:** 1) 필요한 조건이 빨리 충족되면 바로 진행하고, 지연되면 제한 시간까지 기다려 실행시간과 안정성을 모두 개선한다. 2) 같은 endpoint가 ID마다 별도 항목으로 분산돼 표본이 쪼개지고 성능 경향을 알아보기 어려워진다.

## 용어

- **Driver**: 테스트 코드와 브라우저 조작 구현 사이의 인터페이스.
- **조건 대기**: 특정 UI 상태가 나타날 때까지 제한 시간 내 반복 확인하는 동작.
- **가상 사용자**: 부하 테스트에서 사용자 활동을 모델링하는 실행 단위.
- **URI 정규화**: 동적 경로 값을 패턴으로 바꿔 같은 요청 유형으로 집계하는 일.

## 원문에서 확인한 범위

- [PlaywrightDriver와 UI 자동화](https://lvynote.blog.csdn.net/article/details/151820811)
- [KarateProtocol과 Gatling](https://lvynote.blog.csdn.net/article/details/151821541)
