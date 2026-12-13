---
title: "C++ 생성자 초기화: 초기화 목록과 explicit"
description: "객체 생성 시 멤버의 수명과 초기화 순서를 이해하고 암시적 변환을 통제한다."
stage: cpp-constructor-initialization
order: 113
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["138259295"]
---

# C++ 생성자 초기화: 초기화 목록과 explicit

생성자 본문에서 `_year = year`를 실행하는 것은 초기화 단계가 지난 멤버에 값을 대입하는 일이다. 초기화 값을 멤버 선언이나 생성자 초기화 목록에서 제공할 수 있다. 매개변수로 `const int` 멤버의 초기값을 정하거나 참조 멤버가 가리킬 대상을 정한다면 생성자 초기화 목록이 필요하다.

## 초기화 순서는 선언 순서

초기화 목록의 텍스트 순서가 아니라 클래스 안에서 멤버를 선언한 순서대로 초기화된다. 목록을 선언 순서와 맞추면 경고를 줄이고 의도를 읽기 쉽다.

    class Reading {
    public:
        Reading(int value, int& source)
            : source_(source), value_(value), limit_(100) {}

    private:
        int& source_;       // 이 예제에서는 생성자 인수와 결합
        int value_;
        const int limit_;   // const도 생성 시 초기화
    };

사용자 정의 멤버가 기본 생성자를 제공하지 않는 경우도 초기화 목록에서 직접 생성한다. 목록에 같은 멤버를 두 번 적을 수 없으며, 객체가 구성되는 순간에 한 번 초기화하는 것이 원칙이다.

## worked example: 단위 타입의 암시 변환 막기

매개변수 하나인 생성자는 문맥에 따라 암시적 변환에 참여한다. 이를 의도하지 않았다면 explicit을 붙인다.

    class Celsius {
    public:
        explicit Celsius(double value) : value_(value) {}
        double value() const { return value_; }
    private:
        double value_;
    };

    void set_target(Celsius target) {}

    int main() {
        set_target(Celsius{21.5}); // 의도를 명시
        // set_target(21.5);       // explicit 생성자 때문에 암시 변환 불가
    }

## 연습과 답

`class Token { const int id_; };`에 생성자를 추가한다. 생성자 본문에서 `id_ = id`를 쓰면 왜 실패하는가? `id_`의 초기값을 지정하지 않았고, `const` 멤버에 대입할 수 없기 때문이다. 생성자 인수로 초기화하려면 `Token(int id) : id_(id) {}`로 쓴다. 모든 생성자에 공통 초기값이 있다면 멤버 선언에서 `const int id_ = 0;`처럼 적을 수 있다.

## 용어

- **초기화 목록**: 생성 시 멤버의 최초 값을 지정하는 생성자 문법.
- **대입**: 이미 존재하는 객체에 새 값을 넣는 연산.

## 원문에서 확인한 범위

- [C++ 클래스와 객체의 초기화·변환](https://lvynote.blog.csdn.net/article/details/138259295). 생성자 초기화 목록과 `explicit`을 재구성했다. `Reading`과 `Token` 예시는 학습용이다.
- **암시적 변환**: 컴파일러가 문맥에 맞춰 자동으로 수행하는 타입 변환.
- **explicit**: 생성자가 원치 않는 암시적 변환 경로에 참여하지 못하게 제한하는 키워드.
