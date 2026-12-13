---
source_ids: [142060154]
publish: true
coverage_status: authored_from_read_bodies
title: "C++ 스마트 포인터와 소유권: RAII, 이동, 참조 순환"
description: "C++ 스마트 포인터와 소유권: RAII, 이동, 참조 순환의 개념과 예제를 익힌다."
stage: cpp-smart-pointers
order: 46
kind: 원문 기반 심화 교재
---
# C++ 스마트 포인터와 소유권: RAII, 이동, 참조 순환

## 학습 목표

수동 `new/delete`의 예외 안전성 문제를 RAII로 해결하고, 소유권 규칙에 따라 `unique_ptr`, `shared_ptr`, `weak_ptr`를 선택한다. 포인터 복사와 객체 접근의 의미를 구분하며, `shared_ptr` 순환 참조를 직접 해결한다.

## 1. 왜 원시 포인터 해제가 위험한가

자원을 `new`로 만든 뒤 마지막 줄에서 `delete`하면, 중간에 예외나 조기 반환이 발생했을 때 해제 코드가 건너뛸 수 있다. 여러 자원을 직접 관리할수록 모든 분기에서 해제 순서를 맞춰야 한다.

```cpp
void process() {
    int* data = new int[100];
    may_throw();          // 예외가 나면 아래 delete[]에 도달하지 못한다.
    delete[] data;
}
```

메모리 누수는 사용이 끝난 자원을 해제하지 않아 계속 점유하는 상태다. 파일, 소켓, 잠금, 핸들처럼 메모리가 아닌 시스템 자원도 닫거나 반환하지 않으면 누수가 생긴다.

## 2. RAII: 자원 수명을 객체 수명에 묶기

RAII(Resource Acquisition Is Initialization)는 객체가 자원을 소유하고, 객체가 소멸될 때 자원도 해제되도록 만드는 설계다. C++은 블록을 나갈 때 지역 객체의 소멸자를 호출하므로 정상 반환·예외 경로 모두 정리 동작을 수행할 수 있다.

```cpp
#include <memory>
#include <vector>

void process() {
    auto data = std::make_unique<int[]>(100);
    may_throw(); // 예외가 발생해도 스코프 종료 시 배열이 해제됨
}

void safer_container() {
    std::vector<int> data(100); // 크기와 수명이 컨테이너에 귀속
}
```

표준 라이브러리 컨테이너와 RAII 핸들을 우선 사용하고, 직접 `new/delete`를 쓸 때는 소유권 경계를 분명히 한다. 파일·락·소켓도 같은 원칙으로 RAII 래퍼에 넣는다.

## 3. unique_ptr: 단독 소유

`unique_ptr<T>`는 하나의 소유자만 자원을 관리한다. 복사는 금지되어 있지만 `std::move`로 소유권을 이전할 수 있다. 이것은 값을 복제하는 것이 아니라 관리 책임을 옮기는 동작이다.

```cpp
#include <memory>
#include <iostream>

struct User { int id; };

std::unique_ptr<User> create_user() {
    return std::make_unique<User>(User{42});
}

int main() {
    auto first = create_user();
    auto second = std::move(first);
    if (!first) std::cout << "소유권이 이전됨\n";
    std::cout << second->id << '\n';
}
```

배열을 소유해야 하면 `std::unique_ptr<T[]>` 또는 더 적절한 `std::vector<T>`를 쓴다. 스코프를 벗어나도 소유권을 유지해야 할 때는 `unique_ptr`를 반환하거나 이동한다. 자원 소유자를 명확히 할 수 있으면 `shared_ptr`보다 `unique_ptr`를 우선한다.

## 4. shared_ptr: 공동 소유

여러 독립된 객체가 같은 자원의 수명을 함께 책임져야 할 때 `shared_ptr`를 쓸 수 있다. 소유자 수가 0이 되면 관리 객체가 해제된다.

```cpp
#include <memory>
#include <iostream>

int main() {
    auto a = std::make_shared<int>(7);
    {
        auto b = a;
        std::cout << a.use_count() << '\n'; // 일반적으로 2
    }
    std::cout << a.use_count() << '\n';     // 1
}
```

`shared_ptr`는 모든 설계에 기본으로 넣는 범용 포인터가 아니다. 소유권이 여러 곳에 퍼지면 객체의 종료 시점을 이해하기 어려워지고 참조 카운팅 비용도 생긴다. `make_shared`는 보통 객체와 제어 블록을 효율적으로 함께 할당한다.

### 대입에서 지켜야 할 것

직접 참조 카운터를 구현하는 것은 교육용 모델로만 다룬다. 실제 구현은 표준 라이브러리에 맡긴다. 직접 구현에서 놓치기 쉬운 항목에는 자기 대입, 같은 자원에 대한 대입, 기존 자원 해제 순서, 예외 안전성, 스레드 동기화, 사용자 지정 삭제자 등이 있다.

## 5. weak_ptr: 소유권 없는 관찰

서로를 `shared_ptr`로 소유하는 두 노드는 각자의 참조 수를 계속 올린다. 외부 소유자가 사라져도 서로의 강한 참조 때문에 카운트가 0이 되지 않고, 자원이 해제되지 않는다.

```cpp
#include <memory>
#include <iostream>

struct Node {
    int value;
    std::shared_ptr<Node> child; // 강한 소유 관계
    std::weak_ptr<Node> parent;  // 역방향은 약한 관찰
    explicit Node(int v) : value(v) {}
};

int main() {
    auto parent = std::make_shared<Node>(1);
    auto child = std::make_shared<Node>(2);
    parent->child = child;
    child->parent = parent;

    if (auto p = child->parent.lock()) { // 살아 있으면 임시 shared_ptr 생성
        std::cout << p->value << '\n';
    }
}
```

`weak_ptr`는 소유자 수에 기여하지 않는다. `lock()`은 대상이 아직 살아 있다면 `shared_ptr`를 만들어 안전하게 접근하도록 한다. 결과가 비어 있을 수 있으므로 항상 검사한다. 부모-자식 트리에서는 보통 부모가 자식을 소유하고 자식은 부모를 약하게 참조하는 식으로 강한 소유 방향을 한쪽으로 둔다.

## 6. 스레드 안전성: 포인터와 객체를 분리해서 이해

`shared_ptr` 제어 블록의 소유자 수 증감은 여러 `shared_ptr` 인스턴스가 같은 자원을 공유할 때 안전하게 처리된다. 그렇다고 같은 `shared_ptr` 변수 자체를 여러 스레드에서 동시 변경해도 안전하다는 뜻은 아니다. 같은 변수에 대한 경쟁 접근에는 동기화가 필요하다. 또한 가리키는 객체의 멤버를 여러 스레드가 읽고 쓰는 문제는 `shared_ptr`가 해결하지 않는다. 객체의 데이터 접근은 잠금 등 별도 동기화가 필요하다.

## 7. 잘못된 소유권 패턴

```cpp
T* raw = owner.get(); // 소유권을 빌려 관찰할 때만 사용
// delete raw;        // 금지: owner가 관리하는 객체를 직접 삭제하면 안 됨
```

- `get()`으로 받은 포인터는 소유권을 이전하지 않는다.
- 같은 원시 포인터로 `shared_ptr` 두 개를 따로 만들면 이중 해제 위험이 있다.
- `shared_ptr` 간 순환 참조는 `weak_ptr`로 끊는다.
- `auto_ptr`는 복사 시 소유권을 암묵적으로 이동시켜 사용을 혼란스럽게 만들었고, 최신 C++에서 폐기된 레거시 기능이므로 새 코드에 사용하지 않는다.
- 단순히 함수 안에서만 쓰는 객체는 스택 객체로 두면 소유권 표현이 더 분명할 수 있다.

## 실습

### A. 예외가 발생해도 파일 닫기

`std::ifstream`을 지역 변수로 만들고 읽기 중 예외가 발생하더라도 블록을 빠져나갈 때 파일이 닫히는 구조를 확인한다. 자원 객체의 생성·소멸 로그를 추가하면 RAII의 흐름이 보인다.

### B. 소유권 이전 추적

`std::unique_ptr<int>`를 만들고 복사를 시도해 컴파일 오류를 확인한다. 그 다음 `std::move`로 이전하고 이동 전후 포인터의 상태를 확인한다.

### C. 순환 참조 재현

두 노드가 서로 `shared_ptr`를 가지도록 만든 뒤 소멸자 로그를 확인한다. 한 방향을 `weak_ptr`로 바꾸고 `lock()`으로 안전히 접근해 스코프 종료 시 소멸되는지 확인한다.

## 연습 문제

1. `unique_ptr`와 `shared_ptr` 중 함수 하나가 소유하는 객체에 먼저 고려할 타입은 무엇인가?
2. `unique_ptr`를 다른 소유자에게 넘기려면 어떤 표현을 쓰는가?
3. `shared_ptr`로만 서로를 가리키는 노드의 메모리가 해제되지 않는 이유는?
4. `weak_ptr::lock()` 결과를 왜 확인해야 하는가?
5. `shared_ptr`가 스레드 안전하다는 말만으로 객체 데이터의 동시 변경까지 안전하다고 할 수 없는 이유는?

### 답

1. `unique_ptr`다. 공동 소유가 꼭 필요할 때 `shared_ptr`를 고려한다.
2. `std::move(owner)`로 소유권을 이전한다.
3. 서로가 참조 카운트를 0보다 크게 유지하기 때문이다.
4. 원래 객체가 이미 소멸했으면 빈 `shared_ptr`를 돌려주기 때문이다.
5. 제어 블록의 카운트 동기화와 객체 멤버 데이터의 동기화는 서로 다른 문제다.

## 용어집

- **RAII**: 객체 수명에 자원 획득·해제를 결합하는 C++ 설계 기법.
- **소유권**: 누가 자원을 책임지고 언제 해제하는지에 대한 규칙.
- **제어 블록**: `shared_ptr`·`weak_ptr`가 참조하는 공유 수명 관리 정보.
- **강한 참조**: 자원의 수명을 연장하는 `shared_ptr` 참조.
- **약한 참조**: 자원의 수명을 연장하지 않고 생존 여부를 관찰하는 `weak_ptr` 참조.
- **순환 참조**: 객체들이 서로 강한 참조를 유지해 해제가 불가능해지는 관계.

## 원문 근거

- X-Plore 자원 423: [C++11#48 스마트 포인터와 RAII](https://lvynote.blog.csdn.net/article/details/142060154)
