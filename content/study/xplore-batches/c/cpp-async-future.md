---
source_ids: [145680409]
publish: true
coverage_status: authored_from_read_bodies
title: "C++ 비동기 결과 전달: future, async, packaged_task, promise"
description: "C++ 비동기 결과 전달: future, async, packaged_task, promise의 개념과 예제를 익힌다."
stage: cpp-async-future
order: 40
kind: 원문 기반 심화 교재
---
# C++ 비동기 결과 전달: future, async, packaged_task, promise

## 학습 목표

오래 걸리는 작업을 시작한 뒤 결과를 나중에 받는 C++ 표준 라이브러리 모델을 구분한다. `future`는 결과를 받는 쪽, `async`는 함수 실행을 시작하는 편의 함수, `packaged_task`는 실행 가능한 작업 객체, `promise`는 다른 실행 흐름에서 값을 직접 제공하는 쪽이다.

## 1. Future는 결과를 나중에 꺼내는 핸들

`std::future<T>`는 언젠가 준비될 `T` 값을 나타낸다. `get()`은 결과가 준비되지 않았다면 현재 스레드를 기다리게 하고, 준비되면 값을 돌려준다. 예외도 결과와 함께 전달될 수 있다. 일반적인 `future` 결과는 한 번만 소비할 수 있으므로, 여러 소비자가 값을 봐야 할 때는 `shared_future`를 검토한다.

```cpp
#include <future>
#include <iostream>

int add(int a, int b) { return a + b; }

int main() {
    auto result = std::async(std::launch::async, add, 11, 22);
    std::cout << "다른 일을 먼저 수행\n";
    std::cout << result.get() << '\n'; // 완료 전이면 여기서 대기
}
```

## 2. async의 실행 정책

`std::async`는 호출 결과로 `future`를 돌려준다. `std::launch::async`는 별도 비동기 실행을 요청한다. `std::launch::deferred`는 `get()`/`wait()` 때까지 작업을 미뤘다가 호출한 스레드에서 실행할 수 있다. 정책을 생략하면 구현이 둘 중 하나를 선택할 수 있어 스레드 생성 여부에 의존하면 안 된다.

```cpp
auto lazy = std::async(std::launch::deferred, add, 1, 2);
// 이 지점까지 add는 실행되지 않을 수 있다.
int value = lazy.get(); // 이 호출이 작업을 실행하고 결과를 돌려준다.
```

`get()`에서 대기하는지 자체가 비동기 여부를 결정하는 게 아니다. 결과가 준비되기 전에 `get()`을 호출하면 대기한다. 다른 일을 병행하려면 `wait_for()`로 준비 상태를 확인하거나 작업 시작과 결과 사용 시점을 분리한다.

```cpp
using namespace std::chrono_literals;
auto result = std::async(std::launch::deferred, [] { return 33; });
switch (result.wait_for(0s)) {
    case std::future_status::ready:
        std::cout << result.get() << '\n';
        break;
    case std::future_status::deferred:
        std::cout << "지연 실행으로 대기 중\n";
        break;
    case std::future_status::timeout:
        std::cout << "제한 시간 안에 결과가 준비되지 않음\n";
        break;
}
```

## 3. packaged_task: 호출 가능한 작업을 감싼다

`std::packaged_task<R(Args...)>`는 함수와 그 결과의 공유 상태를 연결한다. `get_future()`로 결과 핸들을 얻고, task를 호출하거나 스레드에 전달해 실행한다.

```cpp
#include <future>
#include <thread>
#include <iostream>
#include <stdexcept>
#include <utility>

int add(int a, int b) {
    if (a < 0 || a > 1000 || b < 0 || b > 1000) {
        throw std::invalid_argument("expected numbers from 0 to 1000");
    }
    return a + b;
}

int main() {
    std::packaged_task<int(int, int)> task(add);
    auto result = task.get_future();
    std::thread worker(std::move(task), 11, 22);
    worker.join();
    try {
        std::cout << result.get() << '\n';
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
```

이 작업자는 소비자 입력을 기다리지 않으므로 `join()`으로 스레드를 먼저 회수한 뒤 결과를 읽는다. 결과를 먼저 읽다가 예외로 스코프를 빠져나가면 회수하지 않은 `std::thread`의 소멸자가 프로그램을 종료한다. 실습에서는 입력 `11`을 `-1`로 바꿔 메시지가 처리되는 경로를 확인한다.

## 4. promise: 생산자 쪽에서 값을 약속한다

`std::promise<T>`는 한 실행 흐름이 `set_value()` 또는 `set_exception()`으로 결과를 설정하고, 연결된 `future`가 그 값을 받게 한다.

```cpp
#include <future>
#include <thread>
#include <iostream>
#include <exception>
#include <stdexcept>
#include <utility>

int main() {
    std::promise<int> promise;
    auto result = promise.get_future();

    const bool request_ok = true;
    std::thread worker([p = std::move(promise), request_ok]() mutable {
        try {
            if (!request_ok) {
                throw std::runtime_error("request failed");
            }
            p.set_value(11 + 22);
        } catch (...) {
            p.set_exception(std::current_exception());
        }
    });

    worker.join();
    try {
        std::cout << result.get() << '\n';
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
```

`request_ok`를 `false`로 바꾸면 생산자의 예외가 `set_exception()`으로 전달되고 소비자의 `get()`에서 다시 던져진다. 생성한 promise가 살아 있는 동안 값을 전달하지 않으면 소비자가 기다린다. 값을 전달하지 않은 채 promise가 소멸하면 소비자는 `broken_promise` 오류를 받는다. 같은 promise에는 결과를 한 번만 설정한다.

## 5. 세 도구를 고르는 법

| 도구 | 사용할 때 | 작업 실행 책임 |
| --- | --- | --- |
| `std::async` | 함수 실행과 future 연결을 간단히 표현 | async가 정책에 따라 실행 |
| `std::packaged_task` | 실행 가능한 작업을 큐/스레드에 넘기고 결과를 받음 | 호출자·작업자 풀 |
| `std::promise` | 외부 이벤트·콜백에서 결과를 명시적으로 전달 | promise를 가진 생산자 |

## 실습

1. `async`로 두 수의 합을 계산한다.
2. 작업 본문에서 예외를 던지고 `future.get()`에서 예외를 잡는다.
3. promise로 네트워크 응답을 모사해 결과 또는 예외를 설정한다.
4. 작업을 지연 실행할지 즉시 실행할지 구분하고 출력 순서를 예측한다.

### 확인 답안

- 즉시 실행을 요청하려면 `std::launch::async`를 지정한다.
- `std::launch::deferred`는 `get()` 또는 `wait()`까지 작업이 실행되지 않을 수 있다.
- 작업 함수 예외는 공유 상태를 통해 `get()` 호출 시 다시 던져질 수 있다.
- `promise`/`future`는 결과를 전달하지만 실패·취소·시간 제한 정책은 호출자가 설계해야 한다.

## 용어집

- **비동기 작업**: 호출자가 실행 완료까지 붙잡혀 있지 않도록 분리한 작업.
- **공유 상태**: 작업 결과·예외와 준비 상태를 저장해 future와 연결하는 상태.
- **실행 정책**: async 작업을 새 실행 흐름에서 돌릴지 지연 실행할지 지정하는 방식.
- **작업자 풀**: 제한된 스레드가 작업 큐에서 일을 가져가 처리하는 구조.
- **동기화**: 한 작업의 완료를 다른 작업이 확인하고 순서를 맞추는 것.

## 원문 근거

- X-Plore 자원 421: [C++11 비동기 작업과 future](https://lvynote.blog.csdn.net/article/details/145680409)
