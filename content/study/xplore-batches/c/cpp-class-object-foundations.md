---
title: "C++ 클래스와 객체: 캡슐화, 인스턴스, this"
description: "C와 C++의 관점 차이에서 출발해 클래스 선언, 접근 제어, 객체 메모리와 this 포인터를 학습한다."
stage: cpp-class-object-foundations
order: 59
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["138174527"]
---

# C++ 클래스와 객체: 캡슐화, 인스턴스, this

클래스는 데이터와 그 데이터를 다루는 함수를 한 경계 안에 모으는 설계 단위다. C 스타일 절차적 설계가 작업 순서와 함수를 중심으로 문제를 나눈다면, 객체 지향 설계는 상태와 그 상태를 책임지는 객체를 나누고 객체 간 협력으로 일을 완성한다. 배달 주문을 예로 들면 절차적 흐름은 주문·조리·배달 순서를 강조하고, 객체 관점은 고객·가게·라이더가 각자의 책임을 맡는 모습을 강조한다.

## 학습 목표

- `class`와 `struct`의 기본 접근 권한 차이를 설명한다.
- 클래스 선언과 객체 인스턴스의 차이를 코드로 구분한다.
- 멤버 함수를 클래스 바깥에 정의할 때 `ClassName::`가 필요한 이유를 안다.
- 객체별 데이터와 공유되는 멤버 함수, 암묵적 `this`의 관계를 이해한다.

## 1. 구조체에서 클래스로: 상태와 동작을 묶는다

C++의 `struct`에는 멤버 변수뿐 아니라 멤버 함수도 둘 수 있다. `class`도 같은 방식으로 상태와 동작을 한데 두며, 외부에 공개할 인터페이스와 내부 표현을 나누는 캡슐화에 자주 사용한다.

```cpp
#include <iostream>

class Counter {
public:
    void increment() { ++value_; }
    int value() const { return value_; }

private:
    int value_ = 0;
};

int main() {
    Counter first;
    Counter second;
    first.increment();
    std::cout << first.value() << ' ' << second.value() << '\n'; // 1 0
}
```

`value_`는 `private`이므로 클래스 바깥에서 직접 바꿀 수 없다. 호출자는 `increment()`와 `value()`라는 공개된 동작만 사용한다. 이렇게 내부 표현을 보호하면서 의도된 사용법을 제공하는 것이 캡슐화다.

## 2. 접근 지정자와 선언 위치

- `public`: 클래스 바깥에서도 접근할 인터페이스.
- `private`: 클래스 내부 구현에 감출 상태와 함수.
- `protected`: 파생 클래스에서 사용할 멤버.

접근 지정자의 효력은 해당 지점부터 다음 접근 지정자 또는 클래스 끝까지 이어진다. `class`의 기본 접근 권한은 `private`, `struct`는 `public`이다. 두 키워드는 멤버 기능 면에서는 매우 비슷하며 기본 접근 권한과 기본 상속 권한에서 차이가 난다.

작은 예제에서는 멤버 함수를 클래스 몸체 안에 정의할 수 있다. 큰 프로젝트에서는 보통 선언을 헤더에 두고 정의를 `.cpp`에 둔다. 바깥 정의는 어느 클래스의 함수인지 `void Counter::increment()`처럼 `::`로 표시한다. 클래스는 독립된 이름 영역이기 때문이다.

## 3. 클래스와 객체의 메모리

클래스 선언은 객체가 어떤 멤버를 갖는지 설명하는 설계도다. `Counter first;`처럼 인스턴스화해야 객체별 상태를 담을 공간이 생긴다. 비정적 멤버 변수는 각 객체에 속하고, 멤버 함수의 코드는 객체마다 복제되는 상태가 아니다. 비어 있는 클래스도 서로 다른 객체 주소를 구분할 수 있도록 크기가 0이 아닌 크기를 갖는다. 실제 크기는 멤버뿐 아니라 정렬 규칙의 영향을 받는다.

```cpp
struct Point {
    int x;
    int y;
    void move(int dx, int dy) { x += dx; y += dy; }
};

int main() {
    Point a{1, 2};
    Point b{10, 20};
    a.move(3, -1);
    // a는 (4, 1), b는 여전히 (10, 20)
}
```

같은 `move` 함수를 호출해도 각 호출은 대상 객체의 `x`, `y`를 바꾼다. 컴파일러는 비정적 멤버 함수에 호출 객체를 가리키는 숨은 포인터 인자 `this`를 전달한다. 따라서 `a.move(3, -1)`은 개념적으로 `a`를 가리키는 `this`를 이용해 멤버를 읽고 쓴다.

## 4. this 포인터와 const 멤버 함수

`this`는 현재 객체를 가리키는 포인터이며 객체 안에 저장된 별도 필드가 아니다. 멤버 함수 안에서 멤버 이름을 쓰면 현재 객체의 멤버를 뜻한다. 읽기 전용 조회 함수에는 뒤에 `const`를 붙여 객체 상태를 바꾸지 않는다는 계약을 표현한다.

```cpp
class Temperature {
public:
    explicit Temperature(double celsius) : celsius_(celsius) {}
    double celsius() const { return this->celsius_; }
    void setCelsius(double value) { this->celsius_ = value; }
private:
    double celsius_;
};
```

`const` 멤버 함수에서는 `mutable`로 선언하지 않은 일반 데이터 멤버를 `this`를 통해 수정할 수 없다. 이런 함수는 const 객체에서도 호출할 수 있어 getter나 출력 함수에 적합하다. `nullptr`인 포인터에서 비정적 멤버 함수를 호출하는 것부터 정의되지 않은 동작이다.

## 실습: 안전한 점수 객체 만들기

`Score` 클래스를 작성한다. 생성 시 점수는 0이다. `add(int)`는 0보다 큰 입력을 받아 누적 점수가 100 이하인 경우에만 반영한다. 현재 점수는 `value() const`로 읽는다.

### 풀이

```cpp
class Score {
public:
    void add(int points) {
        if (points > 0 && points <= 100 - score_) {
            score_ += points;
        }
    }
    int value() const { return score_; }
private:
    int score_ = 0;
};
```

상태를 `private`로 감추고 0~100 범위 안에서만 점수를 더한다. 현재 점수가 90이면 입력 10은 반영하고, 입력 20이나 음수는 무시한다. 덧셈 전에 남은 범위를 검사하므로 큰 `int` 입력에서도 덧셈이 넘치지 않는다.

## 확인 문제

1. `class`와 `struct`의 기본 접근 권한은 각각 무엇인가?
2. 같은 클래스의 두 객체가 멤버 함수를 호출해도 서로 다른 데이터를 다루는 이유는 무엇인가?
3. `const` 멤버 함수 안에서 일반 비정적 멤버를 수정할 수 있는가?

### 정답

1. `class`는 `private`, `struct`는 `public`이다.
2. 호출할 때마다 현재 객체를 가리키는 `this`가 전달되기 때문이다.
3. 수정할 수 없다. `const` 함수는 객체 상태를 바꾸지 않는 계약이다.

## 용어 정리

- **클래스**: 상태와 동작, 접근 규칙을 정의하는 사용자 정의 타입.
- **객체/인스턴스**: 클래스 정의를 바탕으로 실제로 만들어진 개별 값.
- **캡슐화**: 내부 상태와 구현을 감추고 사용 가능한 인터페이스를 제공하는 설계.
- **접근 지정자**: 멤버를 어디에서 사용할 수 있는지 정하는 `public`, `protected`, `private`.
- **this**: 멤버 함수가 현재 작업 중인 객체를 가리키는 암묵적 포인터.

## 출처

- [C++ 클래스와 객체 ①](https://lvynote.blog.csdn.net/article/details/138174527) — 본문을 직접 읽고 개념을 재구성했다. 예제는 학습용으로 새로 작성했다.
