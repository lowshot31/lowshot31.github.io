---
title: "C++ RE2 정규식 입문: 전체 일치와 부분 일치"
description: "RE2 패턴 컴파일, 오류 확인, FullMatch·PartialMatch와 캡처 그룹을 이용해 텍스트를 검증·추출한다."
stage: cpp-re2-regex
order: 77
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["154455839"]
---

# C++ RE2 정규식 입문: 전체 일치와 부분 일치

정규식은 문자열 패턴을 표현하고 검증하거나 일부를 추출하는 도구다. RE2는 C++에서 사용할 수 있는 정규식 엔진이며, 패턴을 컴파일한 뒤 전체 문자열 검사 또는 부분 검색을 수행하는 API를 제공한다. 외부 라이브러리이므로 프로젝트에 포함된 RE2 버전과 빌드 방법을 먼저 확인한다.

## 학습 목표

- 정규식 객체를 만들고 컴파일 오류를 확인한다.
- `FullMatch`와 `PartialMatch`의 목적을 구별한다.
- 캡처 그룹을 문자열 변수로 추출한다.
- 정규식으로 모든 전화번호·이메일 규칙을 완벽 검증할 수 없다는 점을 안다.

## 1. 패턴 컴파일

```cpp
#include <re2/re2.h>
#include <iostream>

int main() {
    RE2 pattern(R"((\d+)-(\d+)-(\d+))");
    if (!pattern.ok()) {
        std::cerr << pattern.error() << '\n';
        return 1;
    }
}
```

정규식 패턴은 문자열에서 역슬래시를 쓰므로 raw string literal `R"(...)"`을 사용하면 C++ 문자열 이스케이프를 줄일 수 있다. `ok()`와 `error()`로 컴파일 결과를 검사한다.

## 2. 전체 일치와 부분 일치

`FullMatch`는 입력 전체가 패턴과 일치해야 성공한다. `PartialMatch`는 긴 텍스트 중 패턴에 맞는 부분이 있는지 찾는다.

```cpp
#include <re2/re2.h>
#include <string>

std::string area, exchange, line;
const std::string phone = "650-253-0001";
RE2 pattern(R"((\d+)-(\d+)-(\d+))");

bool valid = RE2::FullMatch(phone, pattern, &area, &exchange, &line);
std::string foundPhone;
RE2 wholePhone(R"((\d+-\d+-\d+))");
bool containsPhone = RE2::PartialMatch(
    "연락처: 650-253-0001", wholePhone, &foundPhone);
```

괄호로 묶은 하위 표현식이 캡처 그룹이다. 출력 인자는 지정한 캡처 그룹을 받는다. `pattern`의 첫 그룹은 `650`이며, 전체 번호를 한 그룹으로 묶은 `wholePhone`의 결과 `foundPhone`은 `650-253-0001`이다.

## 3. 패턴 검증의 한계

정규식은 형식 검증이나 텍스트 검색을 도울 뿐, 전화번호·이메일의 실제 유효성이나 사용 가능 여부까지 보장하지 않는다. 국제 전화번호 규칙, 지역별 형식과 업무 정책은 정규식 하나로 정확히 표현하기 어렵다. 라이브러리별 지원 문법도 다를 수 있으므로 복잡한 패턴은 해당 버전의 RE2 문서와 테스트로 검증한다.

## 실습: 로그에서 날짜 코드 찾기

`"배치 완료: 2026-12-07, 성공"` 문자열 안에서 `YYYY-MM-DD` 형식의 부분을 추출한다.

### 풀이

```cpp
std::string year, month, day;
RE2 date(R"((\d{4})-(\d{2})-(\d{2}))");
std::string message = "배치 완료: 2026-12-07, 성공";
bool foundDate = RE2::PartialMatch(message, date, &year, &month, &day);
```

이 패턴은 자릿수 형식만 검사한다. 13월이나 40일도 맞을 수 있으므로 추출 후 달력 값의 유효 범위를 별도로 확인한다.

## 확인 문제

1. 입력 전체가 패턴과 맞아야 하는 함수는 무엇인가?
2. 긴 문장 안에서 패턴 부분을 찾을 때는 무엇을 쓰는가?
3. 정규식의 날짜 형식만으로 달력 날짜의 유효성을 완전히 검증할 수 있는가?

### 정답

1. `RE2::FullMatch`다.
2. `RE2::PartialMatch`다.
3. 아니다. 추출 후 달력 규칙을 별도로 검증해야 한다.

## 용어 정리

- **정규식 패턴**: 문자열 형식이나 검색 조건을 나타내는 표현식.
- **컴파일**: 패턴 문자열을 매칭에 사용할 내부 표현으로 준비하는 과정.
- **전체 일치**: 입력 전체가 패턴에 맞는 경우.
- **부분 일치**: 더 긴 입력 안에 패턴과 일치하는 부분이 있는 경우.
- **캡처 그룹**: 패턴의 괄호 부분에서 추출되는 하위 문자열.

## 출처

- [RE2: FullMatch와 PartialMatch](https://lvynote.blog.csdn.net/article/details/154455839) — RE2 개요, 패턴 컴파일, 전체/부분 일치와 캡처 예제를 직접 읽었다.
- 연습 예시는 형식 검사와 업무 검증을 구분해 새로 구성했다.
