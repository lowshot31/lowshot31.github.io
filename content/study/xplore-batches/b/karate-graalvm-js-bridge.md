---
title: Karate 테스트에서 JavaScript와 GraalVM을 연결하는 법
description: 테스트 스크립트, GraalVM 실행 문맥, Java 객체 바인딩 사이의 경계와 변환 책임을 설명한다.
stage: karate-graalvm-js-bridge
order: 111
kind: 원문 기반 심화 교재
publish: true
source_ids: [151794863]
coverage_status: authored_from_read_bodies
---

# Karate와 GraalVM JavaScript 연결

원문은 Karate의 `.feature` 테스트에서 JavaScript 표현식을 실행하는 경로를 따라간다. 테스트는 응답 데이터로 값을 만들거나 조건을 계산하며, Java 쪽 엔진이 GraalVM의 JavaScript 문맥과 브리지 객체를 연결한다. CSDN 페이지에서 일부 중국어 본문이 자동 번역되어 문장이 어색하므로, 여기서는 화면에서 확인한 구조·코드 식별자만 근거로 설명한다.

## 1. 테스트 표현식과 실행 문맥

`.feature`는 요청·검증 단계를 기술하고, JavaScript 표현식은 동적 데이터 생성과 변환에 쓰일 수 있다. 실행 엔진은 JavaScript `Context`를 만들고, 테스트 런타임이 제공하는 `karate` 같은 객체를 바인딩한다. 브리지의 목표는 양쪽 환경이 서로 호출할 수 있게 하되, 테스트 데이터와 실행 권한을 분명히 하는 것이다.

개념 예시:

```gherkin
Scenario: 주문 요청 기본 검증
  * def payload = { item: 'notebook', quantity: 2 }
  Given url baseUrl + '/orders'
  And request payload
  When method post
  Then status 201
  And match response.quantity == payload.quantity
```

이는 Karate 문법을 설명하는 새 예이며 원문 프로젝트의 특정 API나 실제 서비스라고 주장하지 않는다.

## 2. Java와 JS 값의 변환

Java 객체와 GraalVM `Value`는 같은 런타임 자료형이 아니다. 브리지 계층은 숫자·문자열·맵·배열을 변환하고, null이나 예외를 일관된 규칙으로 다뤄야 한다. JavaScript 엔진을 열 때는 접근 가능한 Java 클래스와 host access 권한을 최소화한다. 테스트에서 동적 코드를 실행한다는 사실만으로 샌드박스가 자동으로 안전하다고 볼 수 없다.

### 연습

`response`를 JavaScript에서 읽었는데 필드가 비어 있다. 단순히 서버 오류라고 결론 내리기 전에 확인할 항목은?

<details><summary>예시 답안</summary>

실제 HTTP 응답 본문과 content type, Java→Graal `Value` 변환 규칙, 필드명 대소문자, null/undefined 처리, 바인딩된 실행 문맥을 각각 확인한다. 원문이 설명한 `JsValue`/변수 변환 경계와 테스트 브리지에서 관측값을 비교한다.

</details>

### 용어

- **GraalVM Context:** JS 등의 언어 코드를 실행하는 문맥.
- **바인딩:** 외부 객체나 값을 스크립트 이름 공간에 노출하는 연결.
- **Host access:** 스크립트에서 Java 클래스·객체에 접근하는 권한.
- **브리지:** 언어 런타임 사이 값과 호출을 중개하는 계층.

<details><summary>원문 출처</summary>

- [원문 151794863 — Karate의 GraalVM JavaScript 엔진 브리지](https://lvynote.blog.csdn.net/article/details/151794863)

</details>
