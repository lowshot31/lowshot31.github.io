---
title: "Builder 패턴: 복잡한 객체를 단계별로 안전하게 만들기"
description: "구축 절차와 결과 표현을 분리하는 Builder, Concrete Builder, Director의 역할과 C++ 소유권 주의를 학습한다."
stage: builder-pattern-stepwise-construction
order: 94
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids:
  - 145808442
sources_read:
  - "145808442"
---

# Builder 패턴: 복잡한 객체를 단계별로 안전하게 만들기

## 선행 지식과 학습 목표

클래스·인터페이스·생성자에 익숙하면 된다. 이 장을 마치면 Builder가 생성자 인자 폭증을 어떻게 줄이는지, Builder와 Director가 무엇을 나누는지, 어떤 상황에는 패턴이 과한지 설명할 수 있다.

## 생성이 복잡해지는 이유

객체를 만들 때 선택 가능한 구성 요소와 단계가 늘어나면 생성자에 많은 선택 인자를 넣거나, 구성 조합마다 하위 클래스를 만드는 문제가 생긴다. 원문은 자동차의 좌석·엔진·여행 컴퓨터·GPS와 같은 선택 부품, 서로 다른 구성의 주택 같은 사례를 통해 이 문제를 보여준다.[^145808442]

```cpp
// 이해를 위한 나쁜 예: 호출부에서 bool의 의미가 불분명하고 선택지가 늘수록 복잡해진다.
Car car(2, true, false, true, "sport", "hybrid", ...);
```

문제는 인자 개수만이 아니다. 어떤 조합이 유효한지 생성자에서 검증하기 어렵고, 기본값이 많으면 호출부가 객체 구성을 읽기 힘들다. Builder는 구성 절차를 별도 객체로 옮겨 호출자가 단계별 설정을 명시하게 한다.[^145808442]

## 참여자와 역할

| 참여자 | 책임 |
|---|---|
| Builder 인터페이스 | 공통 구성 단계의 계약 정의 |
| Concrete Builder | 각 제품 표현에 맞게 실제 단계 구현 |
| Product | 단계가 완성해 반환하는 결과물 |
| Director(선택) | 유용한 단계 순서를 묶어 재사용 가능한 조립 절차 제공 |
| Client | Builder를 선택하고 조립을 시작한 뒤 결과를 받음 |

같은 단계 인터페이스를 서로 다르게 구현하면 자동차 본체와 설명서처럼 결과의 표현이 다른 제품도 비슷한 구성 절차로 만들 수 있다. Director는 구성 순서를 보관하지만 항상 필요한 것은 아니다. 호출자가 Builder 단계를 직접 호출할 수 있다.[^145808442]

## 단계별 예시

원문 아이디어를 바탕으로 주문 생성기를 새로 구성한 단순 예제다.

```cpp
#include <optional>
#include <string>

struct Order {
    std::string customer;
    std::string delivery;
    bool giftWrap = false;
};

class OrderBuilder {
public:
    OrderBuilder& customer(std::string value) {
        value_.customer = std::move(value);
        return *this;
    }
    OrderBuilder& delivery(std::string value) {
        value_.delivery = std::move(value);
        return *this;
    }
    OrderBuilder& giftWrap(bool value) {
        value_.giftWrap = value;
        return *this;
    }
    Order build() const {
        if (value_.customer.empty() || value_.delivery.empty()) {
            throw std::invalid_argument("customer and delivery are required");
        }
        return value_;
    }

private:
    Order value_;
};
```

사용하는 쪽은 `OrderBuilder().customer("민지").delivery("택배").giftWrap(true).build()`처럼 목적을 드러낼 수 있다. 이 예시는 간결한 fluent builder이며 원문에 포함된 코드가 아니다. 더 엄격한 고전적 Builder는 추상 인터페이스와 여러 Concrete Builder를 두어 같은 단계 호출로 서로 다른 결과 표현을 만들고, 필요하면 Director가 사전 정의된 조립 순서를 제공한다.[^145808442]

## 고전적 Builder와 재사용 규칙

원문 자동차 예시는 `reset`, 좌석 설정, 엔진 설치, 여행 컴퓨터와 GPS 설정 같은 단계를 두고, `CarBuilder`와 `CarManualBuilder`가 같은 조립 순서에 서로 다른 결과를 만드는 구조를 설명한다. 구체 Builder는 `getProduct()`로 자신의 결과를 반환하며 다음 작업을 위해 초기화할 수 있다.[^145808442]

한 번 만든 제품을 돌려준 직후 자동으로 `reset()`하는 규칙은 편리하지만, 호출자가 Builder 내부의 결과를 참조하고 있었는지와 제품이 복사·이동되는지를 명확히 해야 한다. Builder를 재사용하지 않을 계획이라면 제품 반환 후 폐기하는 간단한 수명 정책도 가능하다. 원문 C++ 개념 예시는 원시 포인터를 이용하며, 실제 코드에서는 RAII와 `std::unique_ptr` 등 소유권이 분명한 도구를 고려하라고 주의를 준다.[^145808442]

## 언제 적용할까

- 필수·선택 매개변수가 많아 생성자 호출을 읽기 어렵다.
- 생성 단계가 있고, 일부 단계는 생략 가능하다.
- 같은 구성 절차로 서로 다른 표현의 제품을 만들고 싶다.
- 제품 생성과 제품의 비즈니스 로직을 분리할 필요가 있다.

간단한 값 객체에 Builder 클래스를 여러 개 더하면 오히려 코드가 복잡해진다. 원문도 패턴이 여러 클래스를 추가한다는 비용을 지적한다. 필드가 적고 유효한 조합이 단순하다면 명명된 팩토리나 작은 생성자만으로 충분할 수 있다.[^145808442]

## 연습 문제

1. 8개 선택 인자를 받는 생성자와 Builder 호출을 비교해, 호출 의도가 더 잘 드러나는 쪽을 설명하세요.
2. Director를 두면 이점이 있는 상황과 불필요한 상황을 하나씩 드세요.
3. `build()`가 반환한 객체와 Builder 내부 객체가 같은 포인터를 공유한다면 어떤 수명 문제가 발생할 수 있나요?

## 답안

1. Builder는 `delivery("택배")`처럼 인자의 의미를 호출부에 남겨 인자 순서나 `bool` 값 혼동을 줄인다. 단, 필드가 적다면 단순 초기화가 더 간결하다.
2. “표준 주문”처럼 반복되는 조립 순서를 여러 곳에서 재사용하면 Director가 유용하다. 한 번만 만들고 단계가 단순하면 Client가 직접 Builder를 호출해도 된다.
3. Builder가 재설정되거나 파괴된 뒤 공유 포인터가 가리키는 객체도 바뀌거나 소멸할 수 있다. 반환 객체를 독립 값으로 복사·이동하거나 소유권을 명시하는 것이 안전하다.

## 용어집

| 용어 | 뜻 |
|---|---|
| Builder | 복잡한 객체의 구성 단계를 캡슐화하는 객체 |
| Concrete Builder | Builder 단계를 실제 제품별로 구현한 클래스 |
| Director | 구성 단계를 특정 순서로 조합해 재사용하는 선택적 클래스 |
| Product | Builder가 최종 생성해 반환하는 결과 객체 |
| fluent interface | 메서드가 자기 자신을 반환해 연속 호출을 지원하는 API 형태 |
| RAII | 자원 수명을 객체 수명에 묶어 자동 정리하는 C++ 관용구 |

## 출처 및 읽기 범위

- ID 145808442 — [Builder 생성 패턴](https://lvynote.blog.csdn.net/article/details/145808442), 의도·문제·해결·구조·적용 상황·장단점·C++ 예제를 확인했다. CC BY-SA 4.0 표시를 확인했다.

이 글은 원문을 바탕으로 한국어 학습 설명을 새로 구성했으며, 위 주문 코드와 연습 문제는 합성 예제다. 원문 C++ 코드의 일부에는 작성자도 오류를 언급한 대목이 있으므로 원문 코드를 그대로 복사하는 것을 권하지 않는다. 원문 재사용은 CC BY-SA 출처 표시와 동일 조건 공유가 필요하다.

[^145808442]: [원문 145808442](https://lvynote.blog.csdn.net/article/details/145808442)
