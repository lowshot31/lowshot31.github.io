---
title: C++14로 만드는 타입별 Mock 속성 컨테이너
description: 템플릿 상속, 스마트 포인터 소유권, 타입 분기와 테스트 가능한 프로퍼티 모델을 학습한다.
stage: cpp-modern
order: 207
kind: 원문 기반 심화 교재
publish: true
source_ids: [150066155]
coverage_status: authored_from_read_bodies
---

# C++14로 만드는 타입별 Mock 속성 컨테이너

## 문제를 모델링하기

원문 코드는 C++14에서 여러 형태의 속성을 담는 mock 객체를 만든다. 스칼라 속성, 배열 속성, 여러 하위 속성을 가진 compound 속성을 공통 인터페이스 아래 두고, `std::unique_ptr`로 소유권을 표현한다. 렌더링 시스템 자체를 구현하는 것이 아니라, 타입별 속성 구조를 만들고 값을 넣고 다시 읽는 흐름을 보여 주는 예제로 읽는다.

```cpp
#include <memory>
#include <string>
#include <unordered_map>
#include <vector>

struct Property {
    virtual ~Property() = default;
};
template<class T> struct ScalarProperty final : Property {
    T value{};
};
template<class T> struct ArrayProperty final : Property {
    std::vector<T> values;
};
struct CompoundProperty final : Property {
    std::unordered_map<std::string, std::unique_ptr<Property>> children;
};
```

`Property`의 가상 소멸자는 기본 클래스 포인터로 파생 객체를 삭제할 때 중요하다. `unique_ptr`는 `CompoundProperty`가 자식 속성을 독점 소유한다는 뜻이다. `get()`으로 포인터를 빌려줄 때는 반환 포인터가 소유권을 넘기지 않는다는 계약을 명확히 한다.

## 타입을 안전하게 다루기

원문은 구체 타입별 특수화와 `dynamic_cast`로 값을 찾아가는 구조를 보여 준다. 이 방식은 작은 데모에 쓸 수 있지만, 타입이 늘면 캐스팅 분기와 오류 처리가 퍼질 수 있다. 캐스팅 실패 시 `nullptr`를 검사하고, 불가능한 타입 조합은 명시적인 오류로 처리한다.

```cpp
auto value = std::make_unique<ScalarProperty<int>>();
value->value = 42;
Property* base = value.get();          // 소유권은 여전히 value가 보유
if (auto* scalar = dynamic_cast<ScalarProperty<int>*>(base)) {
    // scalar는 빌린 포인터다. delete하지 않는다.
}
```

템플릿 명시적 특수화는 자료형별 출력·변환 함수를 제공할 수 있다. 사용 전에 특수화를 선언하고, 여러 번 정의되지 않도록 헤더 선언과 구현을 분리하거나 인라인 정의 규칙을 따른다. C++14 예제에서는 가상 인터페이스로 런타임 다형성을 표현한다. C++17 이상에서 컴파일하고 지원할 타입을 미리 정할 수 있다면 `std::variant`와 방문자도 고려할 수 있다.

## 확인할 테스트

1. 스칼라 `int`, 2D/3D 벡터, 배열 속성을 만들고 타입·값을 읽는다.
2. 없는 이름을 조회했을 때 명확한 실패를 돌려준다.
3. 잘못된 타입으로 조회했을 때 캐스팅 실패를 처리한다.
4. compound 소멸 시 자식 속성이 한 번만 정리되는지 확인한다.
5. 복사·이동 정책을 결정하고 컴파일러가 암묵적으로 잘못된 소유권 복사를 허용하지 않는지 살핀다.

## 연습과 답

**문제:** `Property*`를 통해 `ScalarProperty<int>` 객체를 삭제하는데 기본 클래스 소멸자가 가상이 아니다. 무엇이 문제인가? `auto* p = unique_ptr.get()` 뒤에 `delete p`를 해도 되는가?

**답:** 파생 객체의 소멸이 정의되지 않은 동작이 될 수 있으므로 기본 클래스 소멸자를 가상으로 둔다. `get()`은 빌린 포인터이므로 `delete`하면 소유자와 이중 해제 위험이 있다. 파괴는 `unique_ptr`에게 맡긴다.

## 용어

- **다형성**: 공통 인터페이스를 통해 서로 다른 구체 타입을 다루는 성질.
- **RAII**: 자원 수명을 객체 수명에 결합해 자동 정리하는 C++ 관용구.
- **독점 소유권**: 한 객체가 자원을 단독으로 관리하는 계약(`unique_ptr`).
- **명시적 특수화**: 특정 템플릿 인자에 대한 맞춤 구현.

## 원문 출처

- [150066155 — C++14 mock property 모델과 타입별 속성 예제](https://lvynote.blog.csdn.net/article/details/150066155)
