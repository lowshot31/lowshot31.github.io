---
source_ids: [141927700]
publish: true
coverage_status: authored_from_read_bodies
title: "C++ 런타임 다형성: virtual, override, 추상 클래스"
description: "C++ 런타임 다형성: virtual, override, 추상 클래스의 개념과 예제를 익힌다."
stage: cpp-polymorphism
order: 43
kind: 원문 기반 심화 교재
---
# C++ 런타임 다형성: virtual, override, 추상 클래스

## 학습 목표

기반 클래스 인터페이스로 여러 파생 객체를 다루는 런타임 다형성을 구현한다. `virtual` 재정의의 조건과 `override`·`final`의 역할을 구분하고, 오버로딩·재정의·이름 숨김을 비교한다. vtable 설명은 구현 모델로 이해하고, C++ 표준이 보장하지 않는 객체 메모리 구조에 기대지 않는다.

## 1. 한 인터페이스, 서로 다른 동작

예를 들어 요금 계산은 사람 종류마다 달라질 수 있다. 호출하는 쪽은 `Person` 인터페이스만 알고, 실제 객체 타입에 따라 요금 구현을 선택한다.

```cpp
#include <iostream>

struct Person {
    virtual ~Person() = default;
    virtual int ticket_price() const { return 10000; }
};

struct Student : Person {
    int ticket_price() const override { return 5000; }
};

void print_price(const Person& person) {
    std::cout << person.ticket_price() << '\n';
}

int main() {
    Person adult;
    Student student;
    print_price(adult);   // 10000
    print_price(student); // 5000
}
```

가상 함수를 호출할 때 실제 객체의 타입에 맞는 최종 재정의가 선택된다. 위 예제는 같은 `Person&` 인터페이스에서 실제 `Person`과 `Student`가 서로 다른 구현을 실행하는 모습을 보여준다. 파생 클래스가 따로 재정의하지 않으면 상속한 가상 구현을 쓴다.

값으로 기반 타입을 받으면 파생 부분이 잘리는 객체 슬라이싱이 생길 수 있다. 다형 객체는 참조·포인터로 전달한다.

## 2. 재정의와 override/final

재정의는 파생 클래스가 기반 클래스의 가상 함수를 같은 함수 시그니처로 다시 구현하는 것이다. 기반 함수에 `virtual`을 선언하면 파생 클래스 함수는 `virtual`을 다시 쓰지 않아도 가상 함수지만, 명확성을 위해 `override`를 쓰는 편이 좋다.

```cpp
struct Shape {
    virtual double area() const = 0;
    virtual void render() const {}
    virtual ~Shape() = default;
};

struct Circle final : Shape {
    double radius = 1.0;
    double area() const override { return 3.14159 * radius * radius; }
    void render() const override final {}
};
```

- `override`는 기반 클래스의 가상 함수를 실제로 재정의하는지 컴파일러가 검사하게 한다. `const` 누락이나 매개변수 차이처럼 의도치 않은 시그니처 차이를 발견한다.
- `final`을 가상 함수에 붙이면 더 아래 파생 클래스가 그 함수를 재정의할 수 없다. 클래스에 `final`을 붙이면 그 클래스를 상속할 수 없다.
- 공변 반환은 제한된 예외다. 기반 함수가 기반 클래스 포인터·참조를 반환할 때, 파생 함수는 호환되는 파생 클래스 포인터·참조를 반환할 수 있다.

## 3. 오버로딩·재정의·이름 숨김

| 개념 | 결정 기준 | 예 |
| --- | --- | --- |
| 오버로딩(overload) | 같은 이름, 다른 매개변수 목록. 한 스코프의 호출 인자로 선택 | `draw(int)`, `draw(double)` |
| 재정의(override) | 기반 가상 함수의 인터페이스를 파생 클래스가 다시 구현 | `Shape::area()`와 `Circle::area()` |
| 이름 숨김(name hiding) | 파생 클래스에 같은 이름이 선언되어 기반 이름 검색을 가림 | 기반 `f(int)`, 파생 `f(std::string)` 선언 시 기반 `f(int)` 이름이 가려짐 |

이름이 같다고 자동으로 재정의되는 것은 아니다. 재정의가 의도라면 `override`를 붙여 컴파일러 검사를 받는다. 파생 클래스의 오버로드 집합에서 기반 오버로드까지 함께 노출하려면 `using Base::f;`를 검토한다.

## 4. 추상 클래스와 인터페이스

순수 가상 함수(`= 0`)가 하나 이상 있는 클래스는 추상 클래스이며 직접 객체를 만들 수 없다. 파생 클래스가 모든 순수 가상 함수를 구현하면 구체 객체를 만들 수 있다.

```cpp
struct Storage {
    virtual ~Storage() = default;
    virtual void save(const std::string& key, const std::string& value) = 0;
};

struct MemoryStorage : Storage {
    void save(const std::string&, const std::string&) override {
        // 메모리 저장 구현
    }
};

void persist(Storage& storage) {
    storage.save("user:42", "민지");
}
```

이 구조는 사용 코드와 세부 구현을 분리한다. 파일 저장소·메모리 저장소처럼 구현을 갈아 끼우는 테스트에서도 유용하다. 다만 작은 데이터 변환에 불필요한 상속 계층을 만들 필요는 없다. 상속은 타입 간 “is-a” 관계와 행동 대체 가능성이 있을 때 선택한다.

## 5. 가상 소멸자

기반 클래스 포인터로 파생 객체를 삭제할 수 있다면 기반 클래스 소멸자를 가상으로 둔다.

```cpp
struct Interface {
    virtual ~Interface() = default;
    virtual void run() = 0;
};
```

일반 `delete`에서 파생 객체를 가리키는 기반 포인터를 삭제할 때 기반 소멸자가 비가상이면 동작이 정의되지 않는다. 다형적 삭제를 지원하는 인터페이스에는 공개 가상 소멸자를 둔다. 다형적 삭제가 계약에 없다면 보호된 비가상 소멸자로 해당 사용을 막을 수 있다.

## 6. vtable은 표준 문법이 아닌 구현 모델

컴파일러는 보통 가상 호출을 구현할 때 클래스별 가상 함수 테이블(vtable)과 객체의 가상 테이블 포인터(vptr) 같은 기법을 사용한다. 기반 참조를 통해 호출하면 실제 객체 타입에 맞는 함수를 찾는다는 설명에 유용하다.

하지만 C++ 표준은 `vtable`·`vptr`의 존재, 객체 안에서의 위치, 여러 상속에서의 테이블 수·함수 순서를 규정하지 않는다. 컴파일러·ABI가 달라지면 배치가 바뀔 수 있다. 원문에 나온 정수 포인터 캐스팅으로 메모리를 읽고 함수 포인터를 직접 호출하는 코드는 이식성이 없고 정의되지 않은 동작을 일으킬 수 있어 실제 프로그램에 사용하지 않는다.

다중 상속에서는 여러 기반 클래스 부분을 갖게 되고 ABI 구현은 이를 반영해 포인터 조정이나 가상 호출 보정 코드를 사용할 수 있다. 이를 “모든 파생 객체는 반드시 가상 테이블을 정확히 N개 가진다”처럼 표준 규칙으로 외우지 않는다. 설계 면에서는 다중 상속이 여러 역할 인터페이스를 결합하는 데 필요한지, 또는 합성·위임으로 단순화할 수 있는지를 판단한다.

다이아몬드 상속은 같은 기반 클래스를 두 경로로 상속할 때 기반 객체가 중복될 수 있다. 가상 상속은 공유 기반 부분을 하나로 만들 수 있지만 초기화 규칙과 객체 레이아웃이 복잡해진다. 필요성이 분명하지 않으면 상속 구조를 단순하게 유지한다.

## 실습 과제

1. `DiscountPolicy` 추상 클래스를 정의하고 `RegularPolicy`, `StudentPolicy`를 구현한다.
2. `apply(const DiscountPolicy&)` 함수에서 할인 계산을 호출하고, 실제 타입에 따라 결과가 달라지는지 확인한다.
3. 파생 클래스 재정의 함수에 일부러 `const`를 빼고 `override`를 남겨 컴파일러가 오류를 찾는지 확인한다.
4. 공개 가상 소멸자가 있는 기반 포인터로 파생 객체를 삭제하고 파생 소멸자 다음에 기반 소멸자가 호출되는지 확인한다. 기반 소멸자가 비가상인 경우에는 코드만 읽고 왜 동작을 예측할 수 없는지 설명한다.
5. 기반의 `f(int)`와 파생의 `f(std::string)`이 재정의가 아니라 이름 숨김인 이유를 설명한다.

## 연습 문제

1. 위 예제에서 `print_price(student)`가 5,000을 출력하는 이유는?
2. `override`가 코드 리뷰보다 먼저 찾아 주는 오류 유형은?
3. 기반 가상 함수 `A* clone()`을 파생 `B`가 `B* clone()`으로 바꿀 수 있는 제한된 규칙의 이름은?
4. 기반 함수가 가상이 아닌데 파생 클래스가 같은 이름 함수를 선언하면 무슨 관계인가?
5. 왜 vtable의 특정 바이트 위치를 직접 읽는 코드를 제품 로직에 두면 안 되는가?

### 답

1. `Person&`로 받은 실제 객체가 `Student`이므로 재정의한 `Student::ticket_price()`가 호출된다.
2. 함수 시그니처가 맞지 않아 실제 재정의가 되지 않는 실수를 잡는다.
3. 공변 반환(covariant return).
4. 이름 숨김이다. 해당 호출은 기반 포인터/참조의 정적 타입에 따라 기반 함수를 선택할 수 있다.
5. vtable 레이아웃은 표준 보장이 아닌 ABI 구현 세부사항이고, 임의 캐스팅·호출은 정의되지 않은 동작을 낼 수 있다.

## 용어집

- **가상 함수**: 기반 인터페이스에서 동적 디스패치를 가능하게 하는 멤버 함수.
- **재정의(override)**: 파생 구현으로 기반 가상 함수를 대체.
- **동적 바인딩**: 실행 중 실제 객체 타입으로 호출할 함수를 결정.
- **추상 클래스**: 순수 가상 함수가 있어 직접 인스턴스화할 수 없는 클래스.
- **객체 슬라이싱**: 파생 객체를 기반 객체 값으로 복사할 때 파생 부분이 잘리는 현상.
- **ABI**: 컴파일된 객체와 호출 규약이 바이너리 수준에서 호환되기 위한 규칙.

## 원문 근거

- X-Plore 자원 425: [C++#28 다형성, 가상 함수 테이블, 추상 클래스](https://lvynote.blog.csdn.net/article/details/141927700)
