---
title: API 시나리오부터 UI 디버깅까지 테스트 흐름 만들기
description: Karate Feature 문법, Selenium UI 자동화, VS Code 로컬 디버깅을 엮어 작고 신뢰할 수 있는 테스트를 설계한다.
stage: api-and-ui-testing-workflows
order: 132
kind: 원문 기반 심화 교재
publish: true
source_ids: [151791864, 148256957, 145949237]
coverage_status: authored_from_read_bodies
---

# API 시나리오부터 UI 디버깅까지 테스트 흐름 만들기

## 1. Karate `.feature` 파일은 테스트 의도를 읽게 한다

원문은 `Feature`, `Background`, `Scenario`와 Given·When·Then 구조를 설명하고, 고양이 자원을 생성·조회·수정하는 API 흐름을 보여 준다. 테스트 단계는 준비된 상태, 요청, 관찰해야 할 결과를 분리한다. 응답 상태 코드는 API 계약을 따라야 하므로, 생성 요청이 반드시 `200`이라고 외우지 않는다. 계약이 `201 Created`를 요구하면 테스트도 201을 검증한다.

```gherkin
Feature: 작업 항목 API

  Background:
    * url baseUrl

  Scenario: 항목 생성 뒤 조회
    Given path 'tasks'
    And request { title: '샘플 과제' }
    When method post
    Then status 201
    And match response.title == '샘플 과제'
    * def taskId = response.id

    Given path 'tasks', taskId
    When method get
    Then status 200
    And match response.id == taskId
```

이 예시는 계약이 POST 201을 반환한다고 가정한 교육용 코드다. 실제 프로젝트에서는 인증, 데이터 초기화, 고유 ID와 정리 정책도 필요하다. 테스트에서 공유 서버 데이터를 직접 삭제하는 대신 격리된 테스트 데이터베이스나 임시 리소스를 사용한다.

## 2. UI 자동화는 사용자 경로를 검증한다

Selenium은 브라우저 조작으로 페이지 입력·탐색·렌더링 결과를 검증한다. UI 테스트는 실제 사용자 흐름을 확인하지만 DOM 변경, 네트워크 지연, 애니메이션에 민감하다. 원문은 테스트 피라미드 관점에서 API 테스트가 상대적으로 빠르고 UI 테스트는 중요한 흐름에 집중해야 한다고 설명한다. 고정된 `sleep`에 기대지 말고 버튼이 보이고 활성화되는 조건을 기다린다.

```python
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

wait = WebDriverWait(driver, 10)
search = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "#kw")))
search.send_keys("테스트 데이터")
wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "#su"))).click()
result = wait.until(EC.visibility_of_element_located(
    (By.CSS_SELECTOR, "#search-results li")
))
assert "테스트 데이터" in result.text
```

예시는 `driver`가 로컬 테스트 페이지를 열었고, 검색어에 해당하는 항목이 `#search-results` 안에 표시된다는 조건을 전제로 한다. 클릭 뒤 목록과 결과 텍스트를 확인하므로 목록이 비어 있거나 첫 결과가 다르면 실패한다. 선택자는 로컬 페이지의 DOM과 접근성 이름에 맞춘다.

## 3. 디버거는 실패를 재현 가능하게 만든다

VS Code 원문은 LeetCode 확장, Node.js 런타임, C++용 GDB 설정(`launch.json`)을 연결한다. 핵심은 버튼을 누르는 순서가 아니라 디버거가 실행할 프로그램 경로, 작업 디렉터리, 빌드 선행 작업, 디버거 위치를 정확하게 지정하는 것이다. 원문에는 개인 컴퓨터 경로와 과거 Node 설치 방식이 있으므로 복사하지 않는다. 현재 확장 문서와 공식 디버거 문서에서 지원 중인 설정을 확인한다.

## 연습 문제

1. API 생성 테스트에서 서버가 201을 반환하기로 계약했다면 어떤 상태를 검증해야 하는가?
2. `sleep(5)` 대신 명시 대기를 쓰면 어떤 불안정성을 줄이는가?
3. C++ 디버깅이 실행 파일을 찾지 못할 때 `launch.json`에서 우선 확인할 항목을 두 개 쓰라.

### 정답

1. 201을 검증하고 응답 본문에서 생성된 식별자를 확인한다.
2. 환경별 응답 속도 차이로 인한 불필요한 대기와 간헐적 실패를 줄인다.
3. `program` 경로와 실제 빌드 산출물, `cwd`, `preLaunchTask`, GDB 경로를 확인한다.

## 용어집

| 용어 | 뜻 |
|---|---|
| Feature | Karate에서 기능 단위 테스트를 묶는 선언 |
| 명시 대기 | 특정 조건이 만족될 때까지 기다리는 동기화 방식 |
| 테스트 피라미드 | 빠른 단위·API 테스트를 넓게 두고 UI 테스트는 핵심 흐름에 집중하는 원칙 |
| 디버거 | 실행을 멈추고 변수·호출 스택을 검사하는 도구 |

## 원문 출처와 범위

- [Karate Feature 파일 작성 (ID 151791864)](https://lvynote.blog.csdn.net/article/details/151791864) — API Feature 예시와 구성 설명을 읽었다.
- [Selenium 웹 자동화 실전 (ID 148256957)](https://lvynote.blog.csdn.net/article/details/148256957) — 자동화 테스트 흐름과 Selenium 예시를 읽었다.
- [VS Code LeetCode 디버그 환경 (ID 145949237)](https://lvynote.blog.csdn.net/article/details/145949237) — 확장·Node·GDB 설정 본문을 읽었다. 확장 UI와 설치 명령은 시점 의존 항목이다.
