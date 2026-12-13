---
source_ids: [141985662]
publish: true
coverage_status: authored_from_read_bodies
title: "C++ 오류 처리: 오류 코드, 예외 전파와 예외 안전"
description: "C++ 오류 처리: 오류 코드, 예외 전파와 예외 안전의 개념과 예제를 익힌다."
stage: cpp-exceptions
order: 41
kind: 원문 기반 심화 교재
---
# C++ 오류 처리: 오류 코드, 예외 전파와 예외 안전

## 학습 목표

오류 코드와 C++ 예외가 어떤 상황에 유용한지 구분한다. 예외의 타입 기반 전파·재던지기, RAII, 사용자 정의 예외 계층을 익힌다. `catch (...)`가 오류를 “해결”하거나 프로그램을 항상 안전하게 복구하는 것은 아님을 이해한다.

## 1. 오류 코드를 쓸 때

C 계열 API는 함수의 반환값으로 성공/실패를 표현하고, 상세 원인을 `errno` 같은 부가 정보에 둔다.

```cpp
int connect_db() {
    if (/* 연결 실패 */) {
        return -1;
    }
    return 0;
}

if (connect_db() != 0) {
    // 호출자가 실패를 확인하고 적절한 대응을 한다.
}
```

호출자는 결과를 직접 확인해야 한다. 오류 코드는 예상 가능한 결과를 호출 경로에 명시할 수 있고, C ABI나 시스템 함수와 연결하기 편하다. 단점은 실패를 확인하지 않고 지나치기 쉽고, 실패 여부를 여러 호출 계층에서 전달해야 한다는 점이다. `errno`는 실패한 호출 직후 읽어야 하며, 라이브러리 전반의 오류 통신을 전역 상태 하나에 의존시키면 동시성·재진입 문제가 생길 수 있다.

## 2. 예외의 전파와 포착

예외는 현재 함수가 직접 처리하지 않아도 호출 스택 바깥의 적절한 경계까지 전파할 수 있다. `throw`는 오류 상황을 표현하고, `try`는 던질 수 있는 작업을 감싸며, 맞는 `catch`가 처리한다.

```cpp
#include <stdexcept>

double divide(double numerator, double denominator) {
    if (denominator == 0.0) {
        throw std::invalid_argument("분모는 0일 수 없습니다");
    }
    return numerator / denominator;
}

try {
    const double result = divide(8.0, 0.0);
} catch (const std::invalid_argument& error) {
    // 사용자에게 오류를 설명하거나 상위 정책에 맞게 처리한다.
}
```

실무에서는 표준 예외 또는 `std::exception`을 상속한 예외 타입을 사용한다. 예외를 참조로 잡으면 불필요한 복사와 객체 슬라이싱을 피한다. `SpecificError`가 `BaseError`를 공개 상속한다면 `catch (const SpecificError& e)`를 먼저, `catch (const BaseError& e)`를 그 뒤에 배치한다. `SpecificError`가 발생하면 처음 일치하는 전용 처리기가 실행된다.

처리할 수 없는 예외는 `catch` 블록 안에서 `throw;`로 다시 던진다. 이렇게 해야 현재 예외의 동적 타입이 유지된다. `throw e;`로 던지면 복사 과정에서 기반 클래스 타입으로 잘릴 수 있다.

## 3. 예외 안전성의 핵심은 자원 수명

예외가 함수 중간에서 나면 그 뒤의 `delete`, `close`, `unlock`은 실행되지 않는다. 그래서 수동 정리 코드를 예외 처리 경로마다 반복하지 않고, 자원을 RAII 객체에 소유시킨다.

```cpp
#include <memory>
#include <vector>

void parse_request() {
    auto bytes = std::make_unique<char[]>(4096);
    std::vector<int> parsed;
    may_throw();
    // 예외가 발생해도 지역 객체가 스코프를 나가며 정리된다.
}
```

소멸자는 정리를 수행하고 예외를 던지지 않아야 한다. 예외를 던지는 정리 작업이 필요하면 명시적인 `close()` 같은 함수에서 오류를 보고하고, 소멸자는 가능한 최선의 정리를 하도록 설계한다. 생성자 중 실패는 객체 전체가 만들어지지 않은 상태다. 멤버를 RAII 타입으로 두면 이미 성공적으로 생성된 멤버의 소멸자가 자동 호출된다.

## 4. 예외 보장 수준

함수의 실패 동작을 문서화할 때 다음 기준을 쓸 수 있다.

- **무예외 보장**: 함수가 예외를 던지지 않는다. 이동·교환·소멸 같은 낮은 계층 작업에서 중요하다.
- **강한 보장**: 실패하면 관찰 가능한 상태가 호출 전과 같아진다(트랜잭션처럼).
- **기본 보장**: 실패해도 객체 불변식은 유지되고, 자원이 누수되지 않지만 값이 달라질 수 있다.
- **보장 없음**: 실패 뒤 상태나 자원 안전을 보장하지 않는다. 가능하면 피한다.

강한 보장은 임시 결과를 먼저 준비하고 마지막에 `swap`으로 커밋하는 방식으로 구현할 수 있다.

```cpp
void replace_config(Config& current, Input input) {
    Config next = parse_config(input); // 실패하면 current는 유지
    using std::swap;
    swap(current, next);               // 준비가 끝난 뒤 교체
}
```

이때 `swap`이 던지지 않는 것이 보장에 중요하다.

## 5. 사용자 정의 예외 계층

모듈별 구체 오류는 타입으로 구분하되, 애플리케이션 경계는 공통 기반 타입을 잡을 수 있다.

```cpp
#include <stdexcept>
#include <string>

struct AppError : std::runtime_error {
    using std::runtime_error::runtime_error;
};
struct StorageError : AppError { using AppError::AppError; };
struct CacheError : AppError { using AppError::AppError; };
struct HttpError : AppError { using AppError::AppError; };

void handle_request() {
    try {
        // 저장소·캐시·HTTP 처리
    } catch (const StorageError& e) {
        // 저장소별 로깅·복구 정책
        throw;
    } catch (const AppError& e) {
        // 공통 애플리케이션 오류 경계
        log_error(e.what());
    }
}
```

비밀번호·토큰·개인정보·전체 SQL 문자열을 오류 메시지에 그대로 넣으면 로그를 통해 노출될 수 있다. 오류 타입은 호출자가 취할 행동을 구별하는 데 필요한 정보만 담고, 운영 로그에서는 민감 정보를 마스킹한다. 예외를 무작위로 던지는 테스트보다 각 오류 경로를 재현 가능하게 만드는 편이 디버깅에 유리하다.

## 6. `catch (...)`의 올바른 역할

`catch (...)`는 어떤 타입이 던져졌는지 모를 때도 포착할 수 있다. 하지만 이 코드만으로 오류가 해결되는 것은 아니다. 예외를 삼키고 계속 실행하면 손상된 상태가 더 커질 수 있다. 최상위 스레드 경계에서 오류를 기록하고 작업을 중단하거나, 스레드 밖으로 예외가 전파되지 않게 정리하는 최후 방어선으로 사용한다.

```cpp
try {
    run_worker();
} catch (const std::exception& e) {
    log_error(e.what());
    request_shutdown();
} catch (...) {
    log_error("알 수 없는 예외");
    request_shutdown();
}
```

`catch (...)` 안에서 복구를 확신할 수 없다면 중단·격리 정책으로 전환한다. 예외를 잡았다고 해서 프로그램이 정상 상태인 것은 아니다.

## 7. 오류 코드와 예외 선택

| 상황 | 고려할 방법 |
| --- | --- |
| 정상적인 분기 결과(검색 결과 없음 등) | 반환값 또는 `optional`/`expected` 계열 |
| C API·시스템 호출 경계 | 오류 코드 확인 후 C++ 예외로 번역할지 명시 |
| 함수가 의미 있게 완료될 수 없는 실패 | 예외 전파 또는 계약된 오류 타입 |
| 외부 입력 검증 실패 | 오류 응답 값·예외 중 API 계약에 맞게 선택 |
| 소멸·정리 과정 | 예외를 던지지 않는 RAII 정리 |

오류 처리 방식을 프로젝트 내에서 합의하고 계층 경계에서만 변환한다. 한 호출 경로에서 예외와 오류 코드를 아무 규칙 없이 섞으면 호출자가 실패를 놓치기 쉽다.

## 실습

### A. 호출 계층에서 예외 전달

`parse()`가 `std::invalid_argument`를 던지고, `load_config()`에서는 정리만 수행한 다음 `throw;`로 다시 던진다. `main()`의 경계에서 오류를 출력하고 종료 코드를 반환한다.

### B. strong guarantee 구성

현재 설정을 직접 덮어쓰는 방식과 임시 `Config`를 만든 뒤 `swap`하는 방식을 비교한다. 파싱 도중 실패해도 기존 설정이 유지되는지 설명한다.

### C. 잘못된 catch 구별

`catch (...) {}`가 무시하는 문제와, 로그를 남기고 서비스 종료를 요청하는 코드의 차이를 말한다.

## 연습 문제

1. 오류 코드 방식의 단점 두 가지는?
2. 예외를 다시 던질 때 `throw;`가 `throw e;`보다 적절한 이유는?
3. 소멸자가 예외를 던지면 왜 위험한가?
4. 강한 예외 보장은 실패 뒤 어떤 상태를 보장하는가?
5. `catch (...)`를 전체 함수마다 붙이면 왜 좋은 방어가 아닐 수 있는가?

### 답

1. 모든 반환을 확인해야 하고, 깊은 호출 체인마다 오류 전달 코드를 작성하기 쉽다.
2. 현재 예외의 동적 타입을 보존하고 불필요한 복사·타입 잘림을 피한다.
3. 스택 정리 중 또 예외가 발생하면 `std::terminate`로 이어질 수 있고 정리의 신뢰성도 깨진다.
4. 함수 호출 전의 관찰 가능한 상태가 보존된다.
5. 복구할 수 없는 손상된 상태를 숨기고 정상처럼 계속 진행할 수 있다.

## 용어집

- **예외 전파**: 가장 가까운 일치 `catch`까지 호출 스택을 거슬러 예외가 전달되는 것.
- **스택 풀기**: 예외 전파 중 종료되는 스코프의 객체 소멸자가 호출되는 과정.
- **RAII**: 자원 수명을 객체의 생성·소멸 수명에 묶는 방식.
- **예외 안전 보장**: 실패 후 함수가 약속하는 객체 상태·자원 안전 수준.
- **슬라이싱**: 파생 객체를 기반 타입 값으로 복사해 파생 정보가 사라지는 현상.

## 원문 근거

- X-Plore 자원 424: [C++#33 오류 코드, 예외 처리와 예외 안전](https://lvynote.blog.csdn.net/article/details/141985662)
