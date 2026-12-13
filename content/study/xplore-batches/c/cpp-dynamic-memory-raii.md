---
title: "C++ 동적 메모리와 객체 수명: new, delete, RAII"
description: "메모리 영역과 동적 할당을 구분하고 new/delete 및 placement new의 역할, 자원 누수와 RAII 해결 방향을 익힌다."
stage: cpp-dynamic-memory-raii
order: 61
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["138366785"]
---

# C++ 동적 메모리와 객체 수명: new, delete, RAII

동적 메모리는 실행 중 크기를 정하거나 객체 수명을 특정 함수의 블록보다 길게 유지해야 할 때 유용하다. 하지만 메모리를 할당하는 순간부터 누가 해제할지 명확해야 한다. C의 `malloc/free`와 C++의 `new/delete`는 객체 생성·파괴 동작에서 다르며, 사용자 정의 타입일수록 그 차이가 중요하다.

## 학습 목표

- 스택·정적 영역·힙의 일반적인 역할을 설명한다.
- `malloc/free`와 `new/delete`를 구별한다.
- 배열 할당에 `new[]/delete[]`를 짝지어 사용한다.
- placement new가 객체 생명주기만 시작하며 저장 공간을 확보하지 않는다는 점을 안다.
- RAII가 누수를 줄이는 이유를 이해한다.

## 1. 메모리 영역과 수명

- **자동 저장 기간(흔히 스택)**: 블록 안 지역 변수는 범위를 벗어날 때 자동으로 수명이 끝난다.
- **정적 저장 기간**: 전역 변수나 `static` 지역 변수의 저장 공간이 프로그램 실행 동안 유지된다. 객체의 수명은 초기화와 소멸 시점으로 결정된다. 함수의 `static` 지역 객체는 제어가 선언에 처음 도달할 때 동적으로 초기화될 수 있다.
- **동적 저장 기간(흔히 힙)**: 프로그램이 명시적으로 또는 소유 객체를 통해 수명을 관리한다.

스택/힙은 구현에서 흔히 쓰는 이름이고, C++ 언어 규칙은 저장 기간과 객체 수명으로 더 정확히 설명한다. 핵심은 동적 객체의 사용 종료 시점과 정리 책임을 관리하는 것이다.

## 2. malloc/free와 new/delete

`malloc`은 바이트 수만큼 원시 저장 공간을 얻고 `free`로 반환한다. 생성자를 호출하지 않는다. `new T(args...)`는 `T`에 필요한 공간을 할당하고 생성자를 실행한다. `delete`는 소멸자를 부른 뒤 그 공간을 반환한다.

```cpp
#include <iostream>

struct Record {
    explicit Record(int id) : id(id) { std::cout << "construct " << id << '\n'; }
    ~Record() { std::cout << "destroy " << id << '\n'; }
    int id;
};

int main() {
    Record* one = new Record(7);
    delete one; // 소멸자 호출 후 공간 반환

    Record* many = new Record[2]{Record(1), Record(2)};
    delete[] many; // 배열 원소 모두 소멸
}
```

단일 객체에는 `new/delete`, 배열에는 `new[]/delete[]`를 대응시킨다. 잘못 짝지으면 정의되지 않은 동작이 생길 수 있다. `new` 실패는 기본 설정에서 `std::bad_alloc` 예외를 던진다. 현대 C++에서는 원시 소유 포인터 대신 `std::vector`나 `std::unique_ptr`처럼 수명을 표현하는 도구를 먼저 검토한다.

## 3. 사용자 정의 타입과 placement new

`malloc`은 생성자를 실행하지 않으므로 사용자 정의 타입의 객체를 올바르게 만들었다고 볼 수 없다. 반대로 `new` 표현식은 공간 할당과 객체 초기화를 함께 수행한다. 메모리 풀처럼 저장 공간을 별도로 준비한 뒤 그 안에 객체를 시작해야 할 경우 placement new를 쓸 수 있다. placement new 자체는 저장 공간을 할당하지 않으며, 그 객체의 소멸자 호출과 저장 공간 반환 책임을 분리해서 관리해야 한다.

```cpp
#include <new>
#include <type_traits>

alignas(Record) unsigned char storage[sizeof(Record)];
Record* p = new (storage) Record(9); // storage 안에서 객체 생명 시작
p->~Record();                       // 소멸자는 직접 호출
// storage는 배열 변수이므로 delete하지 않는다.
```

예제는 placement new가 별도 생명주기 관리가 필요한 저수준 기능임을 보여준다. 일상적인 앱 코드에서 직접 사용할 이유는 드물다.

## 4. 누수와 RAII

동적 자원을 확보한 뒤 예외나 조기 반환으로 해제 코드가 실행되지 않으면 누수가 생긴다. 여러 경로마다 `delete`를 흩뿌리면 빠뜨리기 쉽다. RAII(Resource Acquisition Is Initialization)는 자원 획득과 소유 객체의 수명을 묶는다. 소유 객체가 스코프를 벗어날 때 소멸자가 실행되어 자원도 정리된다.

```cpp
#include <memory>

void work() {
    auto record = std::make_unique<Record>(12);
    // return 또는 예외가 발생해도 record가 파괴되며 Record가 정리된다.
}
```

`unique_ptr`은 단독 소유권을 표현한다. 여러 소유자가 정말 필요할 때만 `shared_ptr`을 고려하고, 순환 소유 관계는 별도 설계가 필요하다. [[cpp-smart-pointers]]에서 소유권 모델과 스마트 포인터를 더 다룬다.

## 실습: 동적 배열에서 컨테이너로

정수 5개를 동적 배열로 만들고 모두 0으로 채운 뒤 해제하는 코드를 작성한다. 이후 같은 요구를 표준 컨테이너로 표현해 본다.

### 풀이

```cpp
#include <vector>

int main() {
    int* raw = new int[5]{};
    raw[2] = 42;
    delete[] raw;

    std::vector<int> values(5);
    values[2] = 42;
} // vector가 자동으로 저장 공간 정리
```

두 코드에서 해제 책임이 눈에 보이는 차이를 확인한다. 컨테이너는 예외나 조기 반환에도 수명을 자동 관리한다.

## 확인 문제

1. `new T(...)`가 `malloc`과 다른 핵심 동작은 무엇인가?
2. `new T[n]`의 해제식은 무엇인가?
3. placement new가 메모리 공간을 직접 확보하는가?
4. RAII는 어떤 위험을 줄이는가?

### 정답

1. 필요한 공간을 할당하는 것에 더해 `T`의 생성자를 호출한다.
2. `delete[]`를 사용한다.
3. 아니다. 이미 준비된 저장 공간 안에서 객체를 생성한다.
4. 경로별 수동 해제 누락으로 생기는 자원 누수와 수명 불일치를 줄인다.

## 용어 정리

- **동적 저장 기간**: 명시적으로 관리되는 객체 수명.
- **소멸자**: 객체 수명 종료 시 자원 정리를 수행하는 멤버 함수.
- **placement new**: 기존 저장 공간에서 객체의 생명주기를 시작하는 new 표현식.
- **RAII**: 자원을 객체의 수명에 묶어 스코프 종료 시 자동 정리하는 설계 기법.
- **소유권**: 누가 자원을 해제할 책임을 가지는지 나타내는 규칙.

## 출처

- [5.C++动态内存管理（超全）](https://lvynote.blog.csdn.net/article/details/138366785) — 메모리 관리, new/delete, 사용자 정의 타입, placement new와 누수/RAII 논의를 직접 읽고 재구성했다.
- 예제 코드는 학습용으로 새로 작성했다.
