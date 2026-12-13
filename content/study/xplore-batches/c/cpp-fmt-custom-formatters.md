---
title: "C++ fmt 확장: 사용자 타입 formatter와 출력 버퍼"
description: "fmt::formatter 특수화로 사용자 타입을 출력하고 format_to 기반 문자열 조립 및 내부 구현 주의점을 익힌다."
stage: cpp-fmt-custom-formatters
order: 78
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["154408016", "154408546"]
---

# C++ fmt 확장: 사용자 타입 formatter와 출력 버퍼

`fmt`는 타입 안전한 포맷 문자열과 표준 출력·문자열 생성을 제공하는 C++ 라이브러리다. 숫자나 문자열처럼 내장 포맷터가 있는 타입은 바로 쓸 수 있지만, 사용자 정의 타입은 어떤 텍스트로 표현할지 formatter를 제공해야 한다. 출력은 꼭 콘솔에 바로 보내지 않아도 되며, 버퍼에 조립한 뒤 파일·네트워크·로그로 전달할 수 있다.

## 학습 목표

- `fmt::formatter<T>`가 사용자 타입 출력 방식을 정의함을 안다.
- `parse`와 `format` 역할을 구별한다.
- `fmt::format_to`로 기존 버퍼나 출력 반복자에 작성한다.
- 라이브러리 내부 버퍼 구현과 공개 API 보장을 구분한다.

## 1. 사용자 타입용 formatter

```cpp
#include <fmt/format.h>
#include <string_view>

struct Point {
    int x;
    int y;
};

template <>
struct fmt::formatter<Point> : fmt::formatter<std::string_view> {
    auto format(const Point& point, fmt::format_context& context) const
        -> fmt::format_context::iterator {
        std::string text = fmt::format("({}, {})", point.x, point.y);
        return fmt::formatter<std::string_view>::format(text, context);
    }
};

int main() {
    fmt::print("Point: {}\n", Point{3, 5});
}
```

예제는 `Point`를 문자열로 변환하고 문자열 포매터에 맡겨 출력한다. 문자열 formatter를 기반으로 하면 해당 포맷터가 지원하는 폭·정렬 옵션을 재사용할 수 있다. `formatter` 특수화의 정확한 시그니처와 문자열 타입은 fmt 버전에 따라 달라질 수 있으므로 프로젝트에서 고정한 버전 문서를 확인한다.

일반적인 구조는 다음과 같다.

- `parse`: `{:...}` 안의 타입별 포맷 옵션을 읽고 유효성을 검사.
- `format`: 실제 객체를 읽어 포맷한 텍스트를 출력 컨텍스트에 기록.

`parse`를 직접 구현하면 사용자가 지정한 옵션을 정의할 수 있다. 옵션이 필요 없다면 기존 formatter를 재사용하는 것이 간결하다.

## 2. 메모리 버퍼와 format_to

`fmt::format`은 새 문자열을 반환하고, `fmt::format_to`는 지정한 출력 반복자에 포맷 결과를 쓴다. 로그 행처럼 여러 조각을 하나의 결과로 구성할 때 버퍼를 활용할 수 있다.

```cpp
#include <fmt/format.h>
#include <string>

int main() {
    std::string message;
    fmt::format_to(std::back_inserter(message),
                   "event={}, user={}", "login", 123);
    fmt::print("{}\n", message);
}
```

fmt는 `memory_buffer` 같은 버퍼 타입도 제공한다. 작은 문자열을 내부 저장 공간에서 처리하는 최적화나 버퍼의 성장 규칙은 라이브러리 버전과 구현 세부사항일 수 있다. 이를 성능 보장으로 가정하지 말고 공개 API를 사용하며, 실제 로그 크기와 처리량을 측정한다.

## 3. 실전 적용

1. 사용자 타입의 사람이 읽을 표현을 먼저 정한다.
2. 기본 formatter를 재사용할 수 있는지 살핀다.
3. 특수화 코드와 사용 코드를 컴파일하는 최소 테스트를 추가한다.
4. fmt의 사용 버전과 CMake 의존성 구성을 기록한다.
5. 반복 출력 성능이 문제가 될 때만 버퍼·format_to 경로를 프로파일링한다.

## 실습: 사용자 ID 출력하기

`UserId`를 `user#42` 형식으로 출력하도록 formatter를 구성하고, 기본 문자열 포매터의 좌우 정렬 중 하나를 재사용해 보자.

### 풀이 방향

`formatter<std::string_view>`를 기반으로 한 뒤 `format`에서 `fmt::format("user#{}", id.value)`를 만들고 상위 formatter에 전달한다. 실제 컴파일 시에는 사용 중인 fmt 버전의 formatter 특수화 예제를 기준으로 형식과 헤더를 확인한다.

## 확인 문제

1. 사용자 타입을 `fmt::print("{}", value)`로 출력하려면 무엇이 필요한가?
2. `parse`는 어떤 정보를 처리하는가?
3. `format_to`는 반드시 콘솔에 출력하는가?
4. fmt 내부 버퍼의 초기 용량을 영구적인 API 보장으로 간주해도 되는가?

### 정답

1. 해당 타입의 formatter 지원이 필요하다.
2. 타입별 포맷 문자열 옵션을 읽는다.
3. 아니다. 지정한 출력 반복자나 버퍼에 쓴다.
4. 아니다. 내부 구현 세부사항일 수 있다.

## 용어 정리

- **formatter 특수화**: 사용자 정의 타입의 포맷 규칙을 fmt에 추가하는 템플릿 특수화.
- **parse**: 포맷 지정 문자열을 해석하는 단계.
- **format_to**: 결과를 지정된 출력 반복자에 직접 작성하는 API.
- **출력 버퍼**: 최종 목적지로 보내기 전에 데이터를 임시로 모으는 영역.
- **구현 세부사항**: 라이브러리 내부 동작이며 안정 API 계약이 아닐 수 있는 부분.

## 출처

- [fmt formatter<T, Char>](https://lvynote.blog.csdn.net/article/details/154408016) — 사용자 타입 formatter의 parse/format 역할과 Point 예제를 직접 읽었다.
- [fmt basic_memory_buffer와 basic_appender](https://lvynote.blog.csdn.net/article/details/154408546) — 출력 버퍼, appender, format_to 사용과 내부 구조 설명을 직접 읽었다.
- 원문에 나온 버퍼 크기 등 내부 구조 설명은 버전 의존 정보로 취급하도록 주의사항을 보완했다.
