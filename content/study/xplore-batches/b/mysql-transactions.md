---
title: MySQL 트랜잭션과 안전한 변경
description: ACID와 BEGIN·COMMIT·ROLLBACK·SAVEPOINT를 이해하고 변경 작업을 안전하게 묶는다.
stage: mysql-transactions
order: 36
kind: 원문 기반 심화 교재
publish: true
source_ids: [143634706]
coverage_status: authored_from_read_bodies
---

# MySQL 트랜잭션과 안전한 변경

트랜잭션은 함께 성공해야 하는 여러 SQL 작업을 하나의 논리 단위로 다룬다. 예를 들어 계좌 A에서 금액을 빼고 계좌 B에 더하는 송금은 한쪽만 반영되면 안 된다. 이 장은 원문이 설명하는 ACID, 자동 커밋, 명시적 시작/커밋/롤백, 저장점을 작은 송금 예로 재구성한다.

## 1. 트랜잭션의 네 가지 성질

- **Atomicity(원자성)** 한 트랜잭션의 변경을 함께 확정하거나 함께 취소할 수 있는 성질이다. 문장 하나가 실패했을 때는 전체 트랜잭션의 상태를 확인해 처리해야 한다.
- **Consistency(일관성):** 트랜잭션이 적용되어도 제약과 애플리케이션 불변식이 깨지지 않게 설계한다.
- **Isolation(격리성):** 동시에 실행되는 작업이 서로를 어떻게 관찰할지 정한 규칙을 따른다. 실제 보장은 선택한 격리 수준에 따라 다르다.
- **Durability(지속성):** 성공적으로 커밋된 변경은 서버 복구 후에도 유지되도록 저장 엔진이 보장한다.

일관성은 DB가 모든 업무 규칙을 자동으로 알아서 보장한다는 뜻이 아니다. 제약 조건, 격리/내구성 구현, 애플리케이션의 유효성 검사와 올바른 트랜잭션 구성에 함께 의존한다.

## 2. 명시적으로 변경을 묶기

계좌 번호는 서로 다르고 계좌 번호 열은 기본 키라고 가정한다. 다음 의사 코드는 SQL을 실행하는 애플리케이션의 확인과 커밋 순서를 보여 준다. `execute`는 바뀐 행 수를 반환한다.

```text
START TRANSACTION
try:
  debited = execute("UPDATE accounts SET balance = balance - 5000
                     WHERE account_id = 101 AND balance >= 5000")
  if debited != 1:
    ROLLBACK
    return "출금 계좌 없음 또는 잔액 부족"

  credited = execute("UPDATE accounts SET balance = balance + 5000
                      WHERE account_id = 202")
  if credited != 1:
    ROLLBACK
    return "입금 계좌 없음"

  COMMIT
on statement_error_before_commit:
  ROLLBACK
  return "송금 실패"
```

출금이 성공하고 입금 계좌가 없으면 출금을 취소한다. 잔액 부족으로 출금이 0행이면 입금 문장까지 진행하지 않는다. MySQL InnoDB는 오류 종류에 따라 해당 문장이나 전체 트랜잭션을 롤백한다. 실행에 실패한 트랜잭션은 드라이버 상태를 확인하고 정리한다. 커밋 결과를 알 수 없는 연결 끊김은 아래 장애 시나리오처럼 별도로 처리한다. [MySQL 8.4 InnoDB 오류 처리](https://dev.mysql.com/doc/refman/8.4/en/innodb-error-handling.html)

`START TRANSACTION` 또는 `BEGIN`은 명시적 트랜잭션을 시작한다. `COMMIT`은 변경을 확정하고, `ROLLBACK`은 시작 이후 미커밋 변경을 취소한다. `SAVEPOINT before_detail`을 설정하면 전체 트랜잭션이 아니라 해당 지점까지 일부 작업만 되돌릴 수 있다.

```sql
START TRANSACTION;
UPDATE orders SET status = 'processing' WHERE id = 500;
SAVEPOINT before_note;
INSERT INTO order_notes(order_id, note) VALUES (500, '자동 검수');

-- 메모 작업만 취소하려는 상황
ROLLBACK TO SAVEPOINT before_note;
COMMIT;
```

저장점으로 롤백해도 트랜잭션 자체가 끝난 것은 아니다. 이후 `COMMIT`하거나 전체 `ROLLBACK`할 수 있다. 이미 커밋한 뒤 과거 상태로 일반 `ROLLBACK`할 수 있는 것은 아니다.

## 3. 자동 커밋과 엔진

MySQL 연결에는 자동 커밋 설정이 적용될 수 있어 개별 문장이 각각 확정되는지 확인해야 한다. `SHOW VARIABLES LIKE 'autocommit';`로 현재 세션 값을 확인하고, 테스트한 연결에서만 의도적으로 변경한다. 원문은 InnoDB와 MyISAM의 차이를 설명하지만, 실제 엔진 선택 및 트랜잭션 지원 여부는 현재 MySQL 버전과 테이블 엔진에서 확인한다.

원문은 두 클라이언트를 열어 트랜잭션 가시성을 관찰하며 전역 격리 수준을 `READ UNCOMMITTED`로 바꾸는 데모를 보여 준다. 전역 서버 설정은 다른 사용자 세션에도 영향을 줄 수 있으므로 운영 서버에서 실습하지 않는다. 격리 단계가 낮아지면 커밋되지 않은 변경을 읽을 위험 등이 있다. 학습은 격리된 로컬 환경과 제한된 세션 설정으로 수행한다.

## 4. 장애 시나리오

- 커밋 전에 세션이 끊기면 InnoDB는 미커밋 트랜잭션을 복구 과정에서 되돌리는 방향으로 처리한다.
- 커밋이 성공한 뒤에는 사용자 화면에 응답이 늦거나 연결이 끊겨도 데이터베이스가 이미 반영했을 수 있다. 재시도 로직은 중복 요청을 고려해야 한다.
- 외부 API 호출, 이메일 전송 등 DB 트랜잭션 밖의 부작용은 SQL 롤백만으로 취소되지 않는다. 아웃박스 패턴·멱등성 키 등 별도 설계를 고려한다.

## 연습 문제와 정답

1. 출금이 0행인 상황에서 입금만 커밋하면 어떤 업무 규칙이 깨지는가?
2. 커밋 전 변경을 모두 취소하려면?
3. 트랜잭션 중간에 지정한 작업 이후만 취소하는 기능은?
4. 서버 전역 격리 수준을 바꾸는 실습이 위험한 이유는?
5. COMMIT 성공 직후 응답이 끊겼을 때 클라이언트가 단순히 재시도하면 무엇을 고려해야 할까?

**정답** 1) 출금과 입금이 같은 금액으로 함께 반영되어야 한다는 업무 규칙이 깨진다. DB는 애플리케이션이 커밋한 변경을 원자적으로 반영했다. 2) `ROLLBACK`. 3) `SAVEPOINT` 후 `ROLLBACK TO SAVEPOINT`. 4) 다른 세션과 사용자에게도 영향을 줄 수 있기 때문이다. 5) 첫 요청이 이미 커밋됐을 가능성을 고려해 멱등성 키나 요청 상태 조회로 중복 처리를 막아야 한다.

## 용어집

| 용어 | 뜻 |
|---|---|
| Transaction | 함께 성공/취소되어야 하는 SQL 작업 단위 |
| ACID | 원자성·일관성·격리성·지속성 |
| COMMIT | 트랜잭션의 변경을 확정하는 명령 |
| ROLLBACK | 미커밋 변경을 취소하는 명령 |
| SAVEPOINT | 한 트랜잭션 내부에서 부분 롤백 지점 지정 |
| Autocommit | 개별 SQL 문장을 자동으로 커밋하는 연결 설정 |
| Isolation level | 동시 트랜잭션의 가시성과 간섭 허용 범위를 정하는 수준 |
| Idempotency | 같은 요청을 여러 번 처리해도 효과가 한 번 처리와 같도록 만드는 성질 |

## 원문 출처와 확인 범위

- [MySQL #12 — 트랜잭션(1): ACID·COMMIT·ROLLBACK (ID 143634706)](https://lvynote.blog.csdn.net/article/details/143634706) — 본문 전체 확인.

원문의 설명에서 개념 구조를 가져와 예제와 장애 상황은 새로 구성했다. 격리 수준과 자동 커밋 동작은 세션/엔진/버전에 맞춰 확인해야 하며, 운영 환경의 전역 설정을 바꾸지 않는다.
