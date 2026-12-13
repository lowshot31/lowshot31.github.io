---
title: "읽기 쉬운 코드: 이름·함수·형식·책임 경계"
description: "Clean Code 메모를 실제 리팩터링과 코드 리뷰 규칙으로 바꾸고 과도한 일반화를 피한다."
stage: clean-code-naming-and-review
order: 113
kind: 원문 기반 실습 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["149859065", "147589681", "147619108", "147539786", "148290805"]
---

# 읽기 쉬운 코드: 이름·함수·형식·책임 경계

다섯 원문은 Clean Code의 이름·함수·형식·책임 원칙, C++ 객체 지향 입문 메모, 그리고 『해커와 화가』의 프로그래밍에 관한 독서 소감을 다룬다. 책의 규칙은 판단 보조선으로 사용하고, 프로젝트의 언어 관습과 명확성을 함께 고려한다.

## 1. 이름은 의도를 설명해야 한다

`d`, `x1`, `data2`처럼 맥락 없이는 의미를 추측해야 하는 이름보다 역할이 드러나는 이름을 선택한다. 함수 이름은 동작을 말하도록 동사구로 짓는다. 범위가 큰 변수는 이름도 충분히 설명적이어야 하고, 작은 반복문의 인덱스 같은 짧은 이름은 맥락이 명백할 때 허용될 수 있다.

**교재 예제 · 함수와 매개변수 이름 개선.** 두 함수는 같은 세금 계산을 한다. 세율 10%를 소수 비율 `0.1`로 전달한다. 가격이 100원이면 두 함수 모두 세금 10원을 반환한다.

```js
// 읽기 어려움
function calc(a, b) {
  return a * b;
}

// 함수와 매개변수의 역할을 명시
function calculateTax(price, taxRate) {
  return price * taxRate;
}
```

## 2. 함수는 한 가지 이유로 바뀌게 한다

함수가 여러 수준의 추상화를 오가거나 입력 검증·계산·저장·출력까지 다 하면 테스트와 변경 영향 범위를 이해하기 어렵다. 작은 함수로 나누되 모든 한 줄을 함수로 추출하는 것이 목표는 아니다. 이름을 읽었을 때 호출자의 의도가 더 분명해지는 경계에서 분리한다.

**교재 예제 · 주문 합계와 세금 계산 분리.** 금액과 세율은 유한한 0 이상의 수여야 한다. 세율은 앞 예제와 같은 소수 비율을 받는다.

```ts
type Order = { subtotalBeforeTax: number; taxRate: number };

function calculateTotalWithTax(order: Order): number {
  return order.subtotalBeforeTax + calculateTax(order.subtotalBeforeTax, order.taxRate);
}

function calculateTax(amount: number, taxRate: number): number {
  if (!Number.isFinite(amount) || !Number.isFinite(taxRate) || amount < 0 || taxRate < 0) {
    throw new RangeError("금액과 세율은 유한한 0 이상의 수여야 합니다.");
  }
  return amount * taxRate;
}
```

이 예제는 함수의 책임과 입력 검증을 보여준다. 실제 금액 계산에서는 `number`의 부동소수점 오차를 고려해 금액 표현과 반올림 단위를 정한다.

## 3. 형식과 주석은 읽기 흐름을 지원한다

일관된 들여쓰기·간격·줄 길이는 관련 코드를 묶어 보여준다. 파일 안에서는 큰 개념에서 세부 구현으로 읽히도록 배치하는 방식이 유용하다. 주석은 코드로 표현할 수 없는 이유·제약·외부 계약을 설명한다. 코드가 뭘 하는지 그대로 다시 말하는 주석은 코드와 함께 낡기 쉽다.

## 4. SRP와 DIP를 코드 경계에 적용하기

- **SRP(단일 책임 원칙)**: 모듈이 한 종류의 변경 이유에 집중하도록 한다.
- **DIP(의존성 역전 원칙)**: 상위 정책이 구체 구현 세부에 직접 종속되지 않도록 추상 경계를 둔다.

**교재 예제 · 환영 메일에 발송 인터페이스 주입.**

```ts
interface Mailer {
  send(to: string, body: string): Promise<void>;
}

class WelcomeService {
  constructor(private readonly mailer: Mailer) {}
  async welcome(email: string) {
    await this.mailer.send(email, "계정이 생성되었습니다.");
  }
}
```

서비스가 SMTP 라이브러리를 직접 생성하지 않으므로 테스트에서는 작은 가짜 `Mailer`를 주입할 수 있다. 추상화가 단순한 코드에 불필요한 계층을 더하지 않는지도 함께 리뷰한다.

## 5. 포인터와 객체 지향 입문 메모를 안전하게 읽기

C++ 입문 노트는 포인터 변수의 크기와 객체의 수명을 다룬다. 포인터 변수 `p`에서 `sizeof p`는 포인터 타입의 크기를 바이트 단위로 반환한다. 가리키는 객체가 살아 있는 동안에만 포인터를 통해 그 객체에 접근한다. 현대 C++에서는 원시 포인터로 소유권을 관리할 때 생기는 수명 오류를 줄이기 위해 RAII와 스마트 포인터를 우선 고려한다. 객체의 수명이 끝난 뒤 `p`에 `nullptr`를 대입해도 다른 포인터가 같은 객체를 가리키고 있다면 그 포인터를 통해 접근할 수 없다.

『해커와 화가』 메모의 프로그래밍을 창작 행위로 보는 관점은 저자의 독서 소감이다. 코드 설계가 표현력을 갖는다는 아이디어를 참고하되, 팀의 유지보수 기준·사용자 요구·검증 가능한 품질도 함께 고려한다.

## 6. 연습과 해설

**응용 연습.** `process(x)` 함수가 가격을 검증하고 세금을 계산한 뒤 데이터베이스 저장과 이메일 발송을 한다. 어떻게 경계를 나눌지 써라.

**해설.** 검증·세금 계산은 순수 함수로 분리하고, 주문 저장소와 알림 발송은 주입 가능한 인터페이스로 나눈다. 애플리케이션 서비스가 이 단계를 순서대로 조율한다. 실제 변경 이유가 독립적이지 않으면 과도한 계층 분리는 피한다.

## 핵심 용어

- **의도 드러내는 이름**: 값이나 동작의 의미·단위를 독자가 추측하지 않게 하는 이름.
- **SRP**: 단일 종류의 변경 책임에 모듈을 집중시키는 설계 원칙.
- **DIP**: 상위 정책과 하위 세부 구현 사이에 안정된 추상 경계를 두는 원칙.
- **별칭**: 같은 객체나 메모리를 가리키는 다른 참조·포인터.
- **RAII**: 자원 수명을 객체 수명에 묶어 예외 상황에서도 정리되게 하는 C++ 관용구.

## 출처

- [149859065 — C++ 객체 지향 입문과 실습 노트](https://lvynote.blog.csdn.net/article/details/149859065)
- [147589681 — 이름을 짓고 함수를 작성하는 기준](https://lvynote.blog.csdn.net/article/details/147589681)
- [147619108 — 코드 서식, 단일 책임 원칙(SRP), 의존성 역전 원칙(DIP)](https://lvynote.blog.csdn.net/article/details/147619108)
- [147539786 — 『클린 코드』 요약](https://lvynote.blog.csdn.net/article/details/147539786)
- [148290805 — 『해커와 화가』 독서 노트](https://lvynote.blog.csdn.net/article/details/148290805)
