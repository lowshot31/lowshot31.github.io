---
title: "C++20 코루틴 구조: promise, awaiter와 스케줄러 경계"
description: "co_await·co_yield·co_return과 promise_type·awaiter의 역할을 이해하고 코루틴이 스케줄러 자체는 아님을 학습한다."
stage: cpp20-coroutines
order: 69
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["150022622"]
---

# C++20 코루틴 구조: promise, awaiter와 스케줄러 경계

C++20 코루틴은 함수 실행을 특정 지점에서 멈췄다가 나중에 다시 이어갈 수 있게 하는 언어 메커니즘이다. 비동기 코드의 흐름을 순차적인 모양으로 표현할 수 있지만, 코루틴 문법만으로 스레드 풀이나 이벤트 루프가 생기지는 않는다. 스케줄링과 I/O 연결은 라이브러리와 런타임이 설계해야 한다.

## 학습 목표

- `co_await`, `co_yield`, `co_return`의 개념적 차이를 설명한다.
- `promise_type`이 결과 객체와 수명·예외 정책에 관여함을 안다.
- awaiter의 세 메서드가 맡은 단계를 이해한다.
- 코루틴이 제공하는 메커니즘과 실행 스케줄러를 구분한다.
- 프레임 할당, 취소와 자원 수명을 설계 항목으로 확인한다.

## 1. 코루틴 키워드

- `co_await expr`: awaitable의 준비 상태를 확인하고 필요하면 현재 코루틴을 중단한다. 재개 후 결과를 얻는다.
- `co_yield value`: 값을 내보내며 실행을 중단하는 생성기 스타일 흐름에 사용한다.
- `co_return value`: 코루틴의 최종 결과를 제공하고 실행을 마친다.

이 키워드가 들어간 함수는 일반 함수가 아니라 코루틴으로 변환된다. 반환 타입은 코루틴의 promise와 프레임을 감싸는 라이브러리 타입이 정한다.

## 2. promise_type과 수명

반환 타입은 `promise_type`을 통해 코루틴 프레임과 호출자에게 반환할 객체 사이 계약을 제공한다. 구현은 반환 객체 생성, 시작 시점의 중단 여부, 최종 중단, `co_return` 값 처리, 예외 전달 방식을 정한다.

```cpp
struct VoidTask {
    struct promise_type {
        VoidTask get_return_object();
        std::suspend_never initial_suspend() noexcept;
        std::suspend_always final_suspend() noexcept;
        void return_void() noexcept;
        void unhandled_exception();
    };
};
```

`VoidTask`는 `co_return;`에 대응하는 인터페이스 개략도다. 뒤의 `Task<int>`는 `return_value(int)`로 결과를 저장하는 별도의 반환 타입이다. 실제 구현에서는 최종 중단 정책에 맞게 핸들이 프레임을 누가 언제 파괴할지 정한다.

## 3. awaiter와 중단/재개

awaitable은 awaiter 프로토콜을 제공할 수 있다.

```cpp
struct ReadyValue {
    bool await_ready() const noexcept { return true; }
    void await_suspend(std::coroutine_handle<>) const noexcept {}
    int await_resume() const noexcept { return 42; }
};
```

- `await_ready`: 즉시 끝낼 수 있어 중단이 필요한지 확인한다.
- `await_suspend`: 중단할 때 재개 핸들을 스케줄러나 이벤트 시스템에 등록할 수 있다.
- `await_resume`: 재개 후 값 반환 또는 오류 전달을 수행한다.

위 예제에서는 `await_ready()`가 참이므로 중단 없이 바로 `await_resume()`으로 값 42를 얻는다. 네트워크 I/O를 기다리는 구현의 한 방식은 운영체제 이벤트에 핸들을 연결하고 완료 콜백으로 재개하는 것이다. 다른 구현은 작업 큐나 이미 준비된 결과를 사용할 수 있다.

## 4. 메커니즘과 정책 구분

C++ 코루틴은 실행을 중단/재개하는 컴파일러 지원을 제공하지만 표준이 기본 스레드 스케줄러를 정해주지는 않는다. 단일 스레드 이벤트 루프, 작업 큐, 스레드 풀 등 정책은 사용하는 라이브러리가 제공한다. 구현에 따라 코루틴 프레임이 동적으로 할당될 수 있으므로 “코루틴은 할당이 없다”거나 “스레드 전환보다 항상 일정 배 빠르다”처럼 일반화할 수 없다. 실제 비용은 구현, 프레임 크기, 스케줄러, 작업 부하를 측정해야 한다.

파일·소켓 자원을 다루는 코루틴에서는 중단 중에도 참조 대상과 파일 핸들이 살아 있는지 확인한다. 취소, 시간 초과, 예외 전달, 종료 중인 이벤트 루프에서의 재개 정책도 실전 설계에 포함한다.

## 실습: awaitable 결과 흐름 설계하기

원격 설정을 읽은 뒤 값을 변환하는 코루틴 흐름을 생각해 보자.

```cpp
Task<int> load_limit() {
    std::string text = co_await read_config("limit");
    co_return parse_int(text);
}
```

이 문법이 실제 동작하려면 `read_config`의 반환값이 awaitable이어야 하고, `Task<int>`는 promise에서 정수 결과를 저장해야 한다. 네트워크 작업을 어디서 기다리고 어떤 스레드에서 재개할지는 코루틴 문법 밖의 스케줄러가 정한다.

## 확인 문제

1. `co_await`는 자동으로 새 스레드를 시작하는가?
2. awaiter에서 `await_suspend`의 주 용도는 무엇인가?
3. 코루틴 반환 타입의 `promise_type`은 무엇을 정하는가?
4. C++20 코루틴이 스케줄러를 표준화하는가?

### 정답

1. 아니다. 필요하면 실행을 중단하는 문법이며 스케줄러는 별도다.
2. 현재 코루틴을 중단할 때 재개 핸들을 등록하거나 실행을 연결하는 것이다.
3. 결과 반환, 시작·종료 중단, 예외 및 프레임 수명 계약을 정한다.
4. 아니다. 언어 메커니즘을 제공하며 스케줄링 전략은 라이브러리가 제공한다.

## 용어 정리

- **코루틴 프레임**: 중단 후 재개에 필요한 실행 상태와 지역 값을 보관하는 저장 공간.
- **promise_type**: 코루틴 반환 타입이 결과와 생명주기 정책을 정의하는 중첩 타입.
- **awaiter**: await 준비·중단 등록·재개 결과를 제공하는 프로토콜 구현.
- **coroutine_handle**: 코루틴 프레임과 실행을 제어하는 핸들.
- **스케줄러**: 어떤 중단된 작업을 언제 어디서 재개할지 결정하는 런타임 구성요소.

## 출처

- [C++20 코루틴의 의미, 스케줄링, 비동기 처리](https://lvynote.blog.csdn.net/article/details/150022622) — 코루틴 키워드, promise/awaiter와 Reactor 연계를 설명하는 본문을 직접 읽었다.
- 성능 수치와 표준 로드맵 주장은 일반 보장으로 취급하지 않고, 안정적인 언어 메커니즘 중심으로 재구성했다.
- 예제는 개념 설명용이며 완성 비동기 라이브러리 코드는 아니다.
