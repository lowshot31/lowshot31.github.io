---
title: MySQL 열 제약과 관계 모델링
description: NULL·기본값·기본 키·고유 제약·외래 키를 구분하고 상점 표의 무결성을 표현한다.
stage: mysql-constraints-schema
order: 39
kind: 원문 기반 심화 교재
publish: true
source_ids: [143315181, 143335531]
coverage_status: authored_from_read_bodies
---

# MySQL 열 제약과 관계 모델링

열의 자료형은 저장할 값의 범위를 정하지만, 업무 규칙은 자료형만으로 충분히 표현할 수 없다. 필수 입력인지, 기본값이 있는지, 한 행을 어떻게 식별하는지, 다른 표의 키와 어떻게 연결하는지까지 제약 조건으로 모델링한다. 이 장은 원문 두 편에서 확인한 `NULL`, 기본값, 기본 키, 자동 증가, `UNIQUE`, 외래 키와 상점 사례를 재구성한다.

## 1. NULL, NOT NULL, DEFAULT

`NULL`은 값이 비어 있거나 아직 모르는 상태다. `NOT NULL`은 반드시 값을 주도록 요구한다. `DEFAULT`는 INSERT에서 열을 생략했을 때 사용할 값을 제공한다.

```sql
CREATE TABLE students (
  student_id BIGINT NOT NULL,
  name VARCHAR(80) NOT NULL,
  age TINYINT UNSIGNED NOT NULL DEFAULT 18,
  note VARCHAR(200) NULL DEFAULT NULL,
  PRIMARY KEY (student_id)
);

-- age와 note를 생략하면 각 열의 기본값이 사용된다.
INSERT INTO students (student_id, name) VALUES (1, '민수');
```

`DEFAULT`와 `NOT NULL`은 서로 다른 역할이다. 명시적으로 `NULL`을 넣으면 `NOT NULL`은 거부한다. 열을 생략한 경우 `DEFAULT`가 적용되며, 기본값이 없고 필수 열이라면 모드와 제약 조건에 따라 오류가 난다. 입력이 빠진 상황과 값 자체가 NULL인 상황을 나누어 검토한다.

## 2. COMMENT, 표시 형식, 키

열 `COMMENT`는 개발자/관리자가 의미를 읽기 쉽게 붙이는 설명이다. 데이터 검증 규칙은 아니므로 값의 범위를 보장하지 않는다.

원문은 `ZEROFILL`로 숫자 출력 앞에 0을 채우는 예를 소개하지만, 이는 숫자 저장값을 바꾸지 않는 과거 표시 기법이며 버전에 따라 deprecated 상태일 수 있다. 화면에서 `001`, `002` 같은 포맷이 필요하면 숫자를 유지하고 애플리케이션의 표시 계층에서 문자열로 포맷한다. 숫자로 계산해야 하는 값을 문자열로 바꾸거나 표시 폭으로 도메인 규칙을 대신하지 않는다.

`PRIMARY KEY`는 행을 유일하게 식별한다. 하나의 열뿐 아니라 여러 열의 조합도 하나의 복합 기본 키가 될 수 있다.

```sql
CREATE TABLE enrollments (
  student_id BIGINT NOT NULL,
  course_id BIGINT NOT NULL,
  score TINYINT UNSIGNED,
  PRIMARY KEY (student_id, course_id)
);
```

같은 학생이 같은 과목을 두 번 등록하는 것은 이 조합에 중복이므로 거부된다. 한 열마다 따로 별도의 기본 키를 만든다는 뜻이 아니다. 조회 패턴, 참조 구조와 키 변경 가능성을 보고 자연 키 또는 별도 식별자 중에서 고른다.

## 3. AUTO_INCREMENT는 연속 번호 보증이 아니다

`AUTO_INCREMENT`는 신규 행의 숫자 식별자를 생성할 때 흔히 쓴다.

```sql
CREATE TABLE orders (
  order_id BIGINT NOT NULL AUTO_INCREMENT,
  customer_id BIGINT NOT NULL,
  PRIMARY KEY (order_id)
);
```

자동 생성 값은 편리한 내부 식별자다. 트랜잭션 롤백, 동시 삽입, 명시적 값 삽입, 삭제 등에 따라 숫자가 빠질 수 있으므로 “1부터 중복 없이 빈틈없이 계속 증가”를 업무상 의미로 기대하지 않는다. 번호의 연속성이 영수증/법률/회계 규정에 중요하다면 전용 발급 모델과 재시도/동시성 규칙을 별도로 설계한다. `LAST_INSERT_ID()`는 연결 세션의 삽입 결과 확인에 사용할 수 있으며, 호출/다중 행 삽입의 세부 동작은 목표 버전 문서를 확인한다.

## 4. 기본 키와 고유 제약은 다른 목적

기본 키(primary key)는 행을 식별한다. 테이블 하나에 기본 키 정의는 하나지만 한 개 이상의 열을 조합한 복합 기본 키도 가능하다. 기본 키 열은 NULL을 허용하지 않고 고유해야 한다.

고유 제약(UNIQUE)은 업무 속성에 중복이 생기지 않도록 한다. 예를 들어 내부 고객 ID는 기본 키로 두고, 이메일은 별도 UNIQUE 제약으로 관리할 수 있다.

```sql
CREATE TABLE customers (
  customer_id BIGINT PRIMARY KEY AUTO_INCREMENT,
  email VARCHAR(254) UNIQUE,
  display_name VARCHAR(80) NOT NULL
);
```

InnoDB 기본 키는 보조 인덱스와 내부 행 접근에도 영향을 주므로, 비즈니스 의미가 바뀔 수 있는 이메일/전화번호를 기본 식별자로 바로 쓰기보다 안정적인 식별자를 검토한다. 다만 자동 증가 정수만이 유일한 정답은 아니다. 분산 생성 키, 복합 키 등도 데이터 규모와 연결 구조에 따라 선택한다.

MySQL의 UNIQUE 열은 여러 NULL을 허용할 수 있다. NULL은 일반 값처럼 서로 비교되는 값이 아니기 때문이다. 값이 반드시 있어야 하고 중복도 막으려면 `NOT NULL UNIQUE`를 함께 지정한다. 다중 열 UNIQUE는 열 조합의 중복을 제한하므로 각 열 하나씩을 개별 고유하게 만드는 것과 다르다.

## 5. 외래 키로 관계 무결성 강제하기

외래 키(foreign key)는 자식 행이 가리키는 부모 행이 실제로 존재하는지 확인한다. 상품과 고객을 주문 행에 연결하는 예는 다음과 같다.

```sql
CREATE TABLE goods (
  goods_id BIGINT PRIMARY KEY AUTO_INCREMENT,
  goods_name VARCHAR(100) NOT NULL,
  unit_price_cents BIGINT NOT NULL
);

CREATE TABLE purchases (
  purchase_id BIGINT PRIMARY KEY AUTO_INCREMENT,
  customer_id BIGINT NOT NULL,
  goods_id BIGINT NOT NULL,
  quantity INT NOT NULL,
  CONSTRAINT fk_purchase_goods
    FOREIGN KEY (goods_id) REFERENCES goods(goods_id)
);
```

`customer_id`도 실제 고객 표를 만들면 같은 방식으로 외래 키를 연결한다. 부모가 없는 `goods_id`를 넣으려 하면 DB가 거부한다. 외래 키는 행 삭제/갱신 정책(`RESTRICT`, `CASCADE`, `SET NULL` 등), 참조 열의 타입/인덱스, 엔진 지원도 검토해야 한다. 자식의 외래 키가 NULL을 허용하면 참조가 없는 상태가 될 수 있으므로 관계 필수 여부에 맞춰 `NOT NULL`을 둔다.

외래 키는 관련성을 사람이 기억하는 데 그치지 않고 데이터베이스가 검증하게 한다. 대신 삭제 순서, 대량 적재, 여러 서비스/DB로 분산된 구조에서 제약 책임과 운영 트레이드오프를 따져야 한다. 다른 서비스 데이터베이스를 가로지르는 관계를 한 DB 외래 키가 보장해 주지는 않는다.

## 6. 상점 표를 업무 단위로 분리하기

원문 사례는 상품(goods), 고객(customer), 구매(purchase) 표를 나눈다. 관계는 고객:구매 및 상품:구매가 각각 1:N이 된다.

```text
customers (1) ───< purchases >─── (1) goods
```

구매 표에는 고객/상품 참조, 수량, 주문 시점의 단가를 저장할지 결정해야 한다. 상품 현재가가 바뀐 뒤 과거 주문 총액이 달라지면 안 되는 업무라면 구매 당시 가격을 주문 상세에 기록하는 방식이 필요하다. 이 가격 보존 원칙은 원문 스키마를 그대로 따르는 것이 아니라 실제 주문 도메인에서 필요한 모델링 확장이다.

고객 이메일 고유성은 다음처럼 정의할 수 있다.

```sql
CREATE TABLE customers (
  customer_id BIGINT PRIMARY KEY AUTO_INCREMENT,
  email VARCHAR(254) NOT NULL,
  name VARCHAR(80) NOT NULL,
  CONSTRAINT uq_customers_email UNIQUE (email)
);
```

성별을 ENUM으로 고정하는 원문 설계는 가능한 자료형 예일 뿐, 실제 제품에서는 허용 값 변경, 국제화, 자기 기술 선택지 등 업무 요구를 먼저 정의한다. 새 MySQL 버전에서 지원하는 `CHECK` 제약 등을 사용할 때는 실제 엔진/버전이 제약을 검증하는지 확인한다.

## 실습: 제약 위반 찾아보기

학생 표에 `student_id` 기본 키, 중복될 수 없는 `student_no`, 선택적인 이메일 주소를 둔다. 같은 이메일이 등록되는 것을 막되 이메일이 아직 없는 학생도 저장하려면 어떤 제약을 쓰는가?

**정답:** `student_no`에 `NOT NULL UNIQUE`, 이메일에 `UNIQUE`만 둔다. MySQL에서 UNIQUE 열의 복수 NULL 허용 동작을 현재 버전에서 확인한다. 이메일이 반드시 필요하다면 `NOT NULL UNIQUE`로 한다.

### 연습 문제와 정답

1. 기본 키와 고유 제약의 목적 차이는?
2. `UNIQUE(a, b)`는 a가 표 전체에서 유일하다는 뜻인가?
3. 부모 테이블에 없는 ID를 자식 테이블에 저장하지 않도록 하려면?
4. 주문 당시 단가를 별도로 저장해야 할 수 있는 이유는?
5. 자식 행을 지울 때 부모 쪽과 관계를 끊는 정책을 왜 설계해야 하는가?
6. `DEFAULT 18 NOT NULL` 열에 INSERT에서 값을 생략하는 상황과 명시적으로 NULL을 넣는 상황은 같은가?
7. 자동 증가 ID가 100, 101, 103이면 항상 데이터 손상인가?

**정답:** 1) 기본 키는 행 식별자, 고유 제약은 업무상 중복 금지 조건이다. 2) 아니다. (a,b) 조합이 유일해야 한다는 뜻이다. 3) 외래 키. 4) 현재 상품 가격이 바뀌어도 과거 거래의 금액을 보존하려고. 5) 참조가 깨지는 것을 막거나 의도된 연쇄 삭제/NULL 처리 등 업무 수명주기를 정해야 하기 때문이다. 6) 다르다. 생략은 기본값을 쓰며, 명시적 NULL은 NOT NULL 제약에 위반된다. 7) 아니다. 자동 증가 값은 연속 번호를 보장하지 않는다.

## 용어집

| 용어 | 뜻 |
|---|---|
| Primary key | 테이블 행을 식별하는 고유·비NULL 키 |
| UNIQUE constraint | 한 열 또는 열 조합이 중복되지 않도록 하는 제약 |
| Foreign key | 자식 행이 부모 표의 실제 키를 참조하도록 검증하는 제약 |
| Parent / child table | 참조 대상 표 / 외래 키를 가진 표 |
| Referential integrity | 연결된 행 사이의 참조가 유효하게 유지되는 상태 |
| Composite key | 여러 열 값의 조합으로 정의되는 키 |
| Surrogate key | 업무 의미 대신 시스템 식별을 위해 부여한 키 |
| NULL | 값이 없거나 아직 알려지지 않은 상태 |
| DEFAULT | INSERT에서 열 값을 생략했을 때 사용할 값 |
| NOT NULL | 열에 NULL이 들어가지 못하게 하는 제약 |
| AUTO_INCREMENT | 새 행의 숫자 값을 자동 생성하는 열 속성. 연속 번호 보장은 아님 |
| Comment | 스키마에 붙이는 설명 메타데이터 |

## 원문 출처와 확인 범위

- [MySQL #5 — 표 제약(2): UNIQUE·외래 키·간단한 상점 DB (ID 143335531)](https://lvynote.blog.csdn.net/article/details/143335531) — 본문 전체 확인.
- [MySQL #4 — 표 제약(1): NULL·DEFAULT·기본 키·AUTO_INCREMENT (ID 143315181)](https://lvynote.blog.csdn.net/article/details/143315181) — 본문 전체 확인.

원문에서 확인한 제약 원리와 상점 표를 바탕으로 코드와 설계 문제를 새로 작성했다. `ZEROFILL`은 최신 스키마 기본 설계에 권장하지 않으며, NULL의 UNIQUE 처리, FK 삭제 규칙, CHECK 지원은 버전/엔진에 따라 검증한다.
