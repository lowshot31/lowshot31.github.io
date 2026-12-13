---
title: "C++ 클래스의 생성과 복사: 생성자, 소멸자, 연산자"
description: "기본 멤버 함수, 초기화 목록, 복사 의미와 연산자 오버로딩을 안전한 값 타입 설계 관점에서 정리한다."
stage: cpp-class-special-members
order: 60
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["138199158", "138259295"]
---

# C++ 클래스의 생성과 복사: 생성자, 소멸자, 연산자

클래스 객체는 생성될 때 유효한 상태를 가져야 하고, 수명이 끝날 때 소유한 자원을 정리해야 한다. C++의 생성자·소멸자와 복사 함수는 이 수명 주기를 표현한다. 컴파일러가 제공하는 기본 동작은 간단한 값 타입에는 충분할 수 있지만, 동적 자원을 소유하는 타입에 그대로 적용하면 얕은 복사나 이중 해제가 생길 수 있다.

## 학습 목표

- 생성자가 객체를 초기화하는 함수라는 점을 설명한다.
- 멤버 초기화 목록과 선언 순서의 관계를 구분한다.
- 복사 생성과 복사 대입의 차이를 설명한다.
- 포인터 자원을 가진 타입에서 기본 얕은 복사가 위험한 이유를 이해한다.
- `explicit`, `static`, `friend`, `const` 멤버의 역할을 구분한다.

## 1. 생성자: 객체를 유효한 상태로 시작시키기

생성자는 클래스와 같은 이름을 가지며 반환 타입이 없다. 객체가 생성될 때 자동으로 실행되며 주된 역할은 메모리 할당 자체가 아니라 멤버 초기화다. 오버로드할 수 있고, 기본 생성자를 직접 정의하면 컴파일러는 기본 생성자를 추가로 만들어 주지 않는다.

```cpp
class Date {
public:
    Date() : year_(2000), month_(1), day_(1) {}
    Date(int year, int month, int day)
        : year_(year), month_(month), day_(day) {}
private:
    int year_;
    int month_;
    int day_;
};
```

멤버는 **클래스에서 선언된 순서**대로 초기화된다. 참조와 `const int` 같은 멤버에 클래스 내 기본 멤버 초기값이 없다면 생성자 초기화 목록에서 값을 제공한다. 의존 관계가 있는 멤버는 선언 순서와 초기화 목록 순서를 맞춘다.

기본 매개변수로 하나의 생성자를 기본 생성처럼 쓸 수도 있지만, 무인자 객체 선언 뒤에 괄호를 붙이면 함수 선언으로 해석되는 이른바 most vexing parse를 만날 수 있다. `Date d;` 또는 C++11 이후 `Date d{};`로 객체를 분명하게 만든다.

## 2. explicit 변환, static 멤버, friend

매개변수 하나를 받는 생성자는 다른 타입을 해당 클래스로 암묵 변환하는 경로가 될 수 있다. 의도하지 않은 변환을 막으려면 `explicit`을 붙인다.

```cpp
class UserId {
public:
    explicit UserId(int value) : value_(value) {}
private:
    int value_;
};
```

`UserId id = 7;` 같은 암묵 변환은 막히고, `UserId id{7};`처럼 의도를 명시해야 한다. `static` 데이터 멤버는 객체별 필드가 아니라 클래스 전체가 공유하는 상태다. `friend` 함수나 클래스는 private 멤버에 접근 권한을 받는다. 이는 캡슐화를 깨뜨릴 수 있으므로, 스트림 출력처럼 타입의 공개 동작으로 표현하기 어려운 협력에 제한적으로 사용한다. 중첩 클래스는 바깥 클래스의 이름 공간에 타입을 묶어 관련성을 표현한다.

## 3. 소멸자와 자원 수명

소멸자는 객체 수명이 끝날 때 자동 호출되어 객체가 소유한 자원을 정리한다. 이름 앞에 `~`가 붙고 매개변수와 반환형이 없으며, 클래스당 하나다. 객체 메모리를 직접 없애는 함수가 아니라, 파일 핸들·동적 메모리 같은 자원 반납 코드를 수행한다.

```cpp
#include <memory>
#include <vector>

class IntBuffer {
public:
    explicit IntBuffer(std::size_t size) : values_(size) {}
    std::size_t size() const { return values_.size(); }
private:
    std::vector<int> values_; // 소멸 시 vector가 메모리를 반환
};
```

가능하면 `std::vector`, `std::string`, 스마트 포인터 등 자원 관리 타입을 멤버로 사용한다. 직접 `new`로 소유권을 만들었다면 대응되는 소멸·복사·대입 규칙까지 설계해야 한다. 이 주제는 [[cpp-dynamic-memory-raii]]에서 이어진다.

## 4. 복사 생성과 복사 대입

복사 생성은 새 객체를 기존 객체로부터 만들 때 호출된다. 복사 대입은 이미 존재하는 객체에 다른 객체의 값을 대입할 때 호출된다. 일반적으로 복사 생성자는 `T(const T&)`를 사용한다. 첫 매개변수에는 `T&`나 volatile 한정이 붙은 참조도 올 수 있으며, 다른 매개변수가 있으면 기본값이 필요하다. `T(T)`는 언어 규칙상 허용되지 않는다.

```cpp
class Date {
public:
    Date(int y, int m, int d) : year_(y), month_(m), day_(d) {}
    Date(const Date& other)
        : year_(other.year_), month_(other.month_), day_(other.day_) {}
    Date& operator=(const Date& other) {
        if (this != &other) {
            year_ = other.year_;
            month_ = other.month_;
            day_ = other.day_;
        }
        return *this;
    }
private:
    int year_, month_, day_;
};
```

컴파일러가 제공하는 기본 복사는 멤버별 복사다. 정수나 `std::string`처럼 각 멤버 자체가 올바른 복사 의미를 가진다면 잘 작동한다. 그러나 소유 포인터를 복사하면 주소만 복제하는 얕은 복사가 되어 두 객체가 같은 메모리를 소유한다고 착각할 수 있다. 한쪽이 해제한 뒤 다른 쪽이 다시 해제하면 오류가 난다. 직접 소유 자원을 만들기보다 소유권을 표현하는 표준 타입을 멤버로 쓰는 것이 안전하다.

## 5. 연산자 오버로딩과 const

연산자 오버로딩은 사용자 정의 타입에서 자연스러운 문법을 제공하는 함수다. 새 연산자를 만들 수 없고, 기존 연산자의 내장 타입 의미도 바꿀 수 없다. 대입 연산자는 멤버 함수여야 하며 자기 대입을 고려하고 `*this`를 참조로 돌려주면 연쇄 대입을 지원한다.

전위 증가 `++x`는 증가한 객체 자체를 참조로 반환할 수 있다. 후위 증가 `x++`는 증가 전 값의 임시 복사본을 반환한다. 후위 버전은 전위 버전과 구별하기 위해 함수 매개변수에 더미 `int`를 둔다.

```cpp
class Tally {
public:
    explicit Tally(int n = 0) : value_(n) {}
    Tally& operator++() { ++value_; return *this; }       // 전위
    Tally operator++(int) { Tally old(*this); ++*this; return old; } // 후위
    int value() const { return value_; }
private:
    int value_;
};
```

멤버 함수를 `const`로 선언하면 해당 함수에서 객체 상태를 바꾸지 않겠다고 약속한다. 읽기 전용 연산이나 조회 메서드에 붙인다. `.*`, `::`, `sizeof`, `?:`, `.` 등은 오버로드할 수 없는 연산자다.

## 실습: 증가 가능한 날짜 일(day) 카운터

`DayCounter`를 만들어 전위 증가 시 현재 값을 1 올리고 자기 자신을 반환하며, 후위 증가 시 이전 값을 돌려주도록 해 보자.

### 풀이

```cpp
class DayCounter {
public:
    explicit DayCounter(int day = 0) : day_(day) {}
    DayCounter& operator++() { ++day_; return *this; }
    DayCounter operator++(int) {
        DayCounter before(*this);
        ++day_;
        return before;
    }
    int value() const { return day_; }
private:
    int day_;
};
```

`DayCounter x{4}; auto old = x++;` 후 `old.value()`는 4, `x.value()`는 5다. `++x`는 바뀐 객체를 반환한다.

## 확인 문제

1. 생성자를 하나라도 직접 선언했을 때 기본 생성자는 자동 제공되는가?
2. 복사 생성자를 자기 타입 값으로 받으면 왜 안 되는가?
3. 기본 복사로 소유 포인터를 복제했을 때 일어날 수 있는 문제는 무엇인가?
4. 후위 증가의 더미 `int` 인자는 호출자가 전달하는가?

### 정답

1. 아니다. 필요한 기본 생성자를 직접 제공해야 한다.
2. 자기 클래스의 값을 첫 번째 매개변수로 받으면서 뒤의 매개변수가 없거나 모두 기본값을 가진 생성자 선언은 컴파일러가 거부한다.
3. 두 객체가 같은 주소를 소유한 것처럼 되어 이중 해제나 수명 오류가 생길 수 있다.
4. 아니다. 문법 구분용이며 호출 문법에는 나타나지 않는다.

## 용어 정리

- **생성자**: 새 객체를 유효한 상태로 초기화하는 특별 멤버 함수.
- **소멸자**: 객체가 소유한 자원을 수명 종료 시 정리하는 함수.
- **복사 생성**: 새 객체를 기존 객체로부터 초기화.
- **복사 대입**: 이미 존재하는 객체의 상태를 다른 객체에 대입.
- **얕은 복사**: 포인터가 가리키는 자원 대신 주소값만 복사하는 방식.
- **초기화 목록**: 생성자에서 멤버를 직접 초기화하는 `: member(value)` 구문.

## 출처

- [C++ 클래스와 객체 ② — 기본 멤버 함수](https://lvynote.blog.csdn.net/article/details/138199158) — 기본 멤버 함수, 생성·소멸·복사, 대입 및 연산자 내용을 직접 읽고 재구성했다.
- [C++ 클래스와 객체 ③ — 초기화 목록과 클래스 설계](https://lvynote.blog.csdn.net/article/details/138259295) — 초기화 목록, explicit 변환, static/friend/중첩 클래스 내용을 직접 읽고 재구성했다.
- 코드와 연습문제는 학습용으로 새로 작성했다.
