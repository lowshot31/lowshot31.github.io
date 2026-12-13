---
title: "C++ 날짜와 시간 기초: tm, mktime, localtime"
description: "tm 필드의 기준과 달력 날짜를 time_t로 변환하는 과정, 시간대와 범위 주의점을 이해한다."
stage: cpp-time-calendar
order: 68
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["154405052"]
---

# C++ 날짜와 시간 기초: tm, mktime, localtime

날짜의 연·월·일을 요일로 바꾸려면 달력 필드와 시간값 사이를 변환해야 한다. `<ctime>`의 `std::tm`, `std::mktime`, `std::localtime`은 전통적인 C 호환 인터페이스다. 각각 필드의 기준과 지역 시간대 영향을 이해해야 실수 없이 쓸 수 있다.

## 학습 목표

- `tm_mon`, `tm_year`, `tm_wday` 필드의 기준을 안다.
- `mktime`이 지역 시간대 기준으로 구조체를 정규화하는 점을 이해한다.
- `localtime` 결과 포인터의 수명과 스레드 안전성을 고려한다.
- 초 단위 시각이 필요한지, 날짜 전용 연산인지 요구사항을 구분한다.

## 1. tm 구조체의 필드 기준

주요 필드는 다음과 같다.

| 필드 | 의미 | 값의 기준 |
| --- | --- | --- |
| `tm_sec` | 초 | 보통 0–59 |
| `tm_min` | 분 | 0–59 |
| `tm_hour` | 시 | 0–23 |
| `tm_mday` | 월의 날짜 | 1–31 |
| `tm_mon` | 월 | 0부터 시작, 0은 1월 |
| `tm_year` | 연도 | 1900년 이후 경과 연수 |
| `tm_wday` | 요일 | 0은 일요일, 6은 토요일 |
| `tm_yday` | 연중 일수 | 0부터 시작 |

따라서 외부에서 받은 연·월은 보통 `year - 1900`, `month - 1`로 변환한다.

## 2. mktime과 localtime

`std::mktime(&tm)`은 `tm`의 필드를 지역 시간대의 달력 날짜/시간으로 해석해 `std::time_t`로 변환한다. 날짜 필드가 범위를 넘어가면 정규화할 수 있다. 유효하지 않은 입력도 자동 보정될 수 있으므로 엄격한 날짜 검증이 필요하면 변환 전 달력 규칙을 검사한다.

`std::localtime(&time)`은 `time_t`를 현재 지역 시간대의 `tm` 필드로 변환한다. 전통 인터페이스는 내부 정적 저장 공간을 가리키는 포인터를 돌려줄 수 있어 다음 호출에서 내용이 바뀌고, 동시 호출에 안전하지 않을 수 있다. 가능한 환경에서는 `localtime_r`(POSIX) 또는 `localtime_s`(환경별) 같은 안전한 변형을 사용한다.

## 3. 요일 구하기 예제

```cpp
#include <array>
#include <ctime>
#include <optional>

std::optional<int> weekday(int year, int month, int day) {
    if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) {
        return std::nullopt;
    }
    std::tm value{};
    value.tm_year = year - 1900;
    value.tm_mon = month - 1;
    value.tm_mday = day;
    value.tm_hour = 12;
    value.tm_isdst = -1; // DST 판단을 라이브러리에 맡김
    const std::time_t stamp = std::mktime(&value);
    if (stamp == static_cast<std::time_t>(-1) || value.tm_year != year - 1900 ||
        value.tm_mon != month - 1 || value.tm_mday != day) {
        return std::nullopt;
    }
    return value.tm_wday; // mktime은 구조체 필드를 정규화
}
```

`mktime`은 2월 30일 같은 값을 3월 날짜로 정규화할 수 있으므로 변환 뒤 연·월·일을 원래 입력과 대조한다. 이 코드는 지역 정오로 변환하므로 시간대와 플랫폼의 `time_t` 표현 범위에 의존한다. 시간대와 무관하게 달력만 다루려면 C++20의 `std::chrono::year_month_day`와 `ok()`를 사용할 수 있다.

## 실습: 요일 이름 반환

위 함수가 반환한 0–6 값을 요일 이름 배열의 인덱스로 사용한다. 변환 실패나 잘못된 월/일을 어떻게 사용자에게 알릴지도 설계해 보자.

### 풀이 예시

```cpp
#include <array>
#include <string_view>

constexpr std::array<std::string_view, 7> names{
    "Sunday", "Monday", "Tuesday", "Wednesday",
    "Thursday", "Friday", "Saturday"
};
```

호출부에서는 `weekday(...)`가 값이 있을 때만 `names[*result]`를 조회한다. `2025-02-29`는 값 없음, `2024-02-29`는 목요일을 기대한다. 다른 예제에서 `localtime`을 호출하고 반환값을 즉시 복사해도 호출과 복사 사이에 다른 스레드가 공유 저장 공간을 바꿀 수 있다. 동시 호출이 필요하면 운영체제가 제공하는 스레드 안전 변형을 사용한다.

## 확인 문제

1. `tm_mon = 0`은 몇 월인가?
2. `tm_year`가 126이면 어떤 해를 뜻하는가?
3. `mktime`은 UTC 기준으로 변환하는가, 지역 시간 기준으로 해석하는가?
4. `localtime` 반환 포인터를 장기간 보관할 때 주의해야 하는 이유는 무엇인가?

### 정답

1. 1월이다.
2. 2026년이다.
3. 지역 시간대 기준이다.
4. 내부 정적 저장 공간을 가리킬 수 있어 다음 호출에서 내용이 바뀌거나 동시 호출이 안전하지 않을 수 있다.

## 용어 정리

- **tm**: 달력 날짜와 시각 필드를 담는 C 호환 구조체.
- **time_t**: 시간값을 표현하는 구현 정의 산술 타입.
- **정규화**: 범위를 벗어난 달력 필드를 인접 월·연도 등의 정상 값으로 조정하는 과정.
- **DST**: 일광 절약 시간제.

## 출처

- [tm, mktime, localtime](https://lvynote.blog.csdn.net/article/details/154405052) — 요일 계산 코드와 필드 기준 및 함수 설명 본문을 직접 읽었다.
- 안전성·시간대 주의사항과 코드는 학습을 위해 보완 작성했다.
