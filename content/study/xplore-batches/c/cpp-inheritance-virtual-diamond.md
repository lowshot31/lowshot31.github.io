---
title: "C++ 상속 이해하기: 객체 변환, 재정의, 다중 상속과 가상 기반 클래스"
description: "상속의 접근 규칙과 생성·소멸 순서, 함수 숨김, 다이아몬드 중복을 코드로 학습한다."
stage: cpp-inheritance-virtual-diamond
order: 42
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["140534196"]
---

# C++ 상속 이해하기

상속은 기존 클래스의 공통 상태와 동작을 바탕으로 새로운 타입을 만드는 기능입니다. 학생과 교직원이 이름과 나이를 공유하고 각자 학번·직번을 추가하는 모델처럼, 공통 부분을 기반 클래스에 두고 특화된 부분을 파생 클래스에 둡니다. 다만 상속은 단순히 코드를 재사용하는 문법이 아닙니다. “파생 타입은 기반 타입으로도 안전하게 사용할 수 있다”는 관계가 성립하는지 먼저 확인해야 합니다.

## 학습 목표

- `public` 상속에서 파생 객체를 기반 참조로 다루는 의미와 객체 슬라이싱을 구별한다.
- 멤버 접근 권한, 이름 숨김, 함수 오버로딩, 가상 함수 재정의를 구별한다.
- 기반 부분과 파생 부분의 생성·복사·대입·소멸 호출 책임을 이해한다.
- 다이아몬드 다중 상속의 중복 상태와 가상 기반 클래스를 설명한다.
- 상속과 조합 중 어떤 관계가 모델에 더 적합한지 판단한다.

## 1. 기반 클래스와 파생 클래스

`Student`가 `Person`을 상속한다고 해서 `Student`가 `Person`을 포함한 별도 객체가 되는 것은 아닙니다. 파생 객체 안에는 기반 클래스 부분과 파생 클래스 부분이 함께 존재합니다.

```cpp
#include <iostream>
#include <string>

class Person {
public:
    Person(std::string name, int age) : name_(std::move(name)), age_(age) {}
    virtual ~Person() = default;

    virtual void describe() const {
        std::cout << name_ << ", " << age_ << "세\n";
    }

protected:
    std::string name_;
    int age_;
};

class Student : public Person {
public:
    Student(std::string name, int age, int id)
        : Person(std::move(name), age), id_(id) {}

    void describe() const override {
        Person::describe();
        std::cout << "학번: " << id_ << '\n';
    }

private:
    int id_;
};
```

`public` 상속은 `Student`가 `Person`의 한 종류라는 공개 관계를 표현합니다. 기반 클래스의 private 멤버는 파생 클래스에서 직접 접근할 수 없습니다. 공통 상태를 파생 클래스에서 사용하게 하려면 무조건 `protected`로 열기보다, 기반 클래스의 공개된 작업 메서드를 제공해 캡슐화를 유지할 수 있는지 먼저 고려하세요.

상속 접근 방식은 기반 클래스의 멤버 접근 권한을 제한할 수 있습니다. `class`의 상속 기본 접근 방식은 `private`, `struct`는 `public`이지만, 의도를 드러내도록 항상 명시하는 편이 좋습니다. 일반적인 다형성 계층에서는 `public` 상속을 가장 자주 사용합니다.

## 2. 파생 객체에서 기반 타입으로 변환하기

`Student` 객체는 `Person`의 기반 부분을 포함하므로, 파생 클래스의 객체를 기반 참조나 포인터로 가리킬 수 있습니다. 이를 업캐스팅이라고 부릅니다.

```cpp
Student student("민서", 20, 2026001);
Person& person = student; // 별칭: 복사하지 않음
Person* pointer = &student;

person.describe();  // virtual dispatch: Student의 describe()
pointer->describe();
```

반대로 기반 객체가 항상 특정 파생 타입의 조건을 충족하는 것은 아니므로, 기반 객체를 파생 객체에 직접 대입할 수 없습니다. 또한 값으로 대입하면 **객체 슬라이싱**이 발생합니다.

```cpp
Person copied = student; // 기반 부분만 복사하는 객체 슬라이싱
copied.describe();       // copied는 실제 Person 객체
```

참조와 포인터는 같은 객체를 가리키므로 파생 부분이 유지됩니다. 값 대입은 새 기반 객체를 만들기 때문에 파생 클래스의 추가 상태와 동작이 사라집니다. 다형 객체를 컬렉션에 넣어야 한다면 `std::vector<Person>`처럼 값으로 잘라 넣지 말고, 스마트 포인터 또는 가상 인터페이스를 사용하는 설계를 검토하세요.

## 3. 이름 숨김, 오버로딩, 재정의

비슷해 보이는 세 용어는 규칙이 다릅니다.

- **오버로딩(overloading):** 같은 범위에서 함수 이름은 같고 매개변수 목록이 다른 여러 함수를 선언합니다.
- **이름 숨김(name hiding):** 파생 클래스가 기반 클래스 멤버와 같은 이름의 멤버를 선언하면 기반 이름이 파생 클래스의 보통 이름 탐색에서 가려집니다. 함수 매개변수가 달라도 같은 이름이면 숨김이 생깁니다.
- **재정의(overriding):** 기반 클래스의 가상 함수를 파생 클래스가 호환되는 함수 시그니처로 다시 구현합니다. `override`를 쓰면 의도한 함수가 재정의 대상과 일치하는지 컴파일러가 확인합니다.

```cpp
struct Base {
    void log(int) {}
    virtual void draw() const {}
};

struct Derived : Base {
    void log(std::string) {}      // Base::log(int)를 이름 탐색에서 숨김
    void draw() const override {} // 가상 함수 재정의
};

Derived d;
d.draw();
d.Base::log(3); // 숨겨진 기반 함수를 명시적으로 부를 수 있음
```

파생 클래스의 `log(std::string)`과 기반의 `log(int)`는 서로 다른 범위에 있으므로 오버로드 집합으로 자동 합쳐지지 않습니다. `using Base::log;` 선언으로 기반 오버로드를 파생 범위에 가져올 수도 있지만, 가장 단순한 해결은 불필요한 이름 중복을 피하는 것입니다. 가상 함수는 기반 쪽에 `virtual`을 선언하고, 파생 쪽에서는 `override`를 사용하는 습관을 들이세요.

다형성 기반 클래스를 기반 포인터로 삭제할 수 있다면 소멸자는 `virtual`이어야 합니다.

```cpp
Person* p = new Student("민서", 20, 2026001);
delete p; // Person의 가상 소멸자가 있으면 파생 소멸까지 실행
```

직접 `delete`를 쓰는 대신 `std::unique_ptr<Person>`을 이용하면 소유권과 정리 시점을 더 안전하게 표현할 수 있습니다.

## 4. 기본 멤버 함수와 생성·소멸 순서

파생 객체를 만들 때 기반 부분이 먼저 초기화되고, 그 뒤 파생 부분이 초기화됩니다. 정리할 때는 반대 순서로 파생 부분이 먼저 소멸하고 기반 부분이 나중에 소멸합니다.

```cpp
struct Base {
    explicit Base(int value) : value_(value) {}
    virtual ~Base() = default;
protected:
    int value_;
};

struct Child : Base {
    Child(int baseValue, int extra) : Base(baseValue), extra_(extra) {}
private:
    int extra_;
};
```

`Child` 생성자는 기반 부분을 초기화하기 위해 `Base(baseValue)`를 초기화 목록에 씁니다. 기반의 private 멤버를 파생 생성자에서 직접 초기화할 수는 없습니다.

파생 복사 생성자는 기반 복사 생성자를 명시적으로 호출합니다. 파생 대입 연산자도 기반 부분 대입을 처리한 뒤 파생 멤버를 대입해야 합니다. 컴파일러가 생성한 기본 복사·대입 연산자는 해당 기본 동작을 수행할 수 있으므로, 특별한 자원 관리가 없으면 먼저 Rule of Zero를 지키는 편이 좋습니다.

```cpp
struct ChildCopy : Base {
    ChildCopy(int baseValue, int extra) : Base(baseValue), extra_(extra) {}
    ChildCopy(const ChildCopy& other)
        : Base(other), extra_(other.extra_) {}

    ChildCopy& operator=(const ChildCopy& other) {
        if (this != &other) {
            Base::operator=(other);
            extra_ = other.extra_;
        }
        return *this;
    }

    int extra_ = 0;
};
```

파생 소멸자에서 기반 소멸자를 직접 호출하면 안 됩니다. 객체 파괴 절차가 파생 부분 종료 뒤 기반 부분 소멸자를 자동으로 호출합니다. 기반 소멸자를 두 번 부르면 정의되지 않은 동작이나 중복 자원 해제가 발생할 수 있습니다.

## 5. 친구와 정적 멤버

friend 관계는 상속되지 않습니다. 기반 클래스에서 친구로 선언된 함수가 파생 클래스의 private/protected 멤버까지 자동으로 접근할 수 있는 것은 아닙니다. 파생 클래스 내부에 별도 friend 선언이 있어야 합니다. friend는 캡슐화를 약하게 하므로 공개 접근자나 멤버 함수로 해결할 수 있는지 먼저 살펴봅니다.

반면 기반 클래스의 static 데이터 멤버는 객체마다 복사되는 일반 멤버가 아닙니다. 상속 계층을 통틀어 해당 static 멤버 선언 하나의 저장 공간을 공유합니다. 클래스 이름으로 접근해 의미를 명확히 할 수 있습니다.

## 6. 다중 상속과 다이아몬드 문제

다중 상속은 둘 이상의 직접 기반 클래스를 상속하는 기능입니다. `Assistant`가 `Student`와 `Teacher`를 상속하고 두 타입이 모두 `Person`을 상속하면 다이아몬드 모양이 만들어집니다.

```text
             Person
             /    \\
        Student   Teacher
             \    /
             Assistant
```

일반 상속에서는 `Assistant` 안에 `Person` 부분이 두 개 생깁니다. 공개 상속이고 `assistant` 객체가 있다면 `static_cast<Student&>(assistant).name`으로 학생 경로의 `Person` 멤버를 선택합니다. 접근 경로를 골라도 사람 정보가 두 군데 저장됩니다.

공유 기반 상태가 정말 필요한 경우 양쪽 중간 기반 클래스가 가상 기반 클래스로 상속할 수 있습니다.

```cpp
#include <string>
#include <utility>

struct Person {
    explicit Person(std::string name) : name(std::move(name)) {}
    std::string name;
};

struct Student : virtual Person {
    explicit Student(std::string name) : Person(std::move(name)) {}
};

struct Teacher : virtual Person {
    explicit Teacher(std::string name) : Person(std::move(name)) {}
};

struct Assistant : Student, Teacher {
    Assistant(std::string name)
        : Person(name), Student(name), Teacher(name) {}
};
```

가상 기반 부분은 가장 파생된 타입이 초기화를 책임집니다. 따라서 `Assistant`가 공유 `Person`을 한 번 초기화해야 합니다. 가상 상속은 객체 배치와 초기화 규칙을 복잡하게 하며, 구현에는 가상 기반 위치를 찾기 위한 추가 정보가 필요할 수 있습니다. 특정 컴파일러의 메모리 창에서 본 오프셋과 테이블 배치를 C++ 표준이 보장하는 고정 ABI로 착각하면 안 됩니다.

## 7. 상속과 조합: 관계를 모델링하는 기준

`Student is a Person`처럼 파생 객체를 기반 타입으로 안전하게 사용할 수 있을 때 공개 상속이 자연스럽습니다. `Car has an Engine`처럼 한 객체가 다른 구성 요소를 소유하거나 사용한다면 멤버로 포함하는 조합(composition)이 더 정확합니다.

상속을 재사용 목적으로만 선택하면 기반 클래스 변경이 파생 클래스에 퍼지고, 취약한 계층이 만들어집니다. 공개 상속을 쓸 때는 기반 타입이 기대하는 계약을 파생 타입이 지킨다는 점을 확인하세요. 그렇지 않다면 조합이나 작은 인터페이스를 우선 고려합니다.

## 8. 연습 문제

1. `Base*`가 `Derived` 객체를 가리킬 때 `virtual` 함수가 아닌 함수를 호출하면 어느 구현이 선택되나요?
2. 파생 클래스 복사 생성자에서 기반 클래스 초기화가 빠지면 기반 부분은 어떤 방식으로 초기화되나요?
3. 두 중간 클래스가 모두 `Person`을 일반 상속하는 다이아몬드에서 `Assistant`에 `Person` 상태가 몇 개 들어갈 수 있나요? 해결 방법은 무엇인가요?
4. 로그 처리기를 가진 서비스 객체와 로그 처리기 자체의 관계는 상속과 조합 중 무엇으로 표현하는 것이 더 자연스러운가요?

### 정답

1. 정적 타입 `Base*`에 따라 `Base` 구현이 선택됩니다. 파생 구현을 동적 디스패치로 부르려면 기반 선언이 가상 함수여야 합니다.
2. 초기화 목록에 기반 복사 생성자를 지정하지 않으면 기반의 기본 생성자를 호출하려고 합니다. 기본 생성자가 없으면 컴파일 오류가 발생합니다.
3. 두 개가 들어와 중복 상태와 이름 모호성이 생깁니다. 두 중간 클래스를 `virtual public Person`으로 상속하면 공유 기반 부분 하나로 표현할 수 있습니다.
4. 서비스가 처리기를 “갖는다”면 조합이 자연스럽습니다. 서비스가 처리기 타입의 대체 가능한 특수 종류라는 의미가 아니기 때문입니다.

## 용어 사전

- **기반 클래스(base class):** 공통 인터페이스나 상태를 제공하는 상위 클래스.
- **파생 클래스(derived class):** 기반 클래스를 확장해 더 구체적인 타입을 표현하는 클래스.
- **업캐스팅:** 파생 객체를 기반 클래스 포인터나 참조로 사용하는 변환.
- **객체 슬라이싱:** 파생 객체를 기반 객체 값으로 복사해 파생 부분을 잘라내는 현상.
- **가상 함수(virtual function):** 기반 포인터·참조로 호출해도 실제 객체 타입에 맞는 재정의 구현이 선택되는 멤버 함수.
- **가상 기반 클래스(virtual base):** 다중 상속 다이아몬드에서 공통 기반 부분을 하나만 공유하도록 하는 상속 규칙.
- **조합(composition):** 객체가 다른 객체를 멤버로 포함해 “has-a” 관계를 표현하는 설계.

## 원문 참고

- 자료 140534196 — [C++ 상속, 생성·소멸 및 가상 상속](https://lvynote.blog.csdn.net/article/details/140534196)
