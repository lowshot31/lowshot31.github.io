---
title: API와 데이터 — 요청 한 건이 저장되기까지
description: 검증, 트랜잭션, 멱등성을 하나의 지출 등록 흐름으로 이해한다.
stage: service
order: 2
kind: 한국어 학습 해설과 실습
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study]
parent: "[[01. Projects/X-Plore/X-Plore MOC]]"
created: 2026-12-06
---

# API와 데이터 — 요청 한 건이 저장되기까지

첫 단계의 지출 계산기는 파일을 입력으로 받았습니다. 이제 다른 프로그램이 네트워크로 지출을 등록한다고 생각해 봅시다. API는 요청 형식과 응답 형식뿐 아니라, 실패했을 때 어떤 상태가 남는지도 약속해야 합니다.

## HTTP 요청은 처리 경계를 만든다

`POST /expenses`는 새로운 지출을 등록하는 요청으로 정할 수 있습니다. 서버는 JSON의 분류와 금액을 검증하고, 저장이 성공한 경우에만 생성된 ID를 돌려줍니다. 금액이 문자열이라고 무조건 숫자로 바꾸면 호출자의 잘못된 형식을 숨길 수 있으므로 허용할 형식을 명시합니다.

```json
{
  "request_id": "expense-demo-001",
  "category": "식비",
  "amount": 8000
}
```

응답은 성공 여부만 나타내지 않습니다. 400 계열은 요청이나 접근 조건에 문제가 있음을, 500 계열은 서버 측 처리에 문제가 있음을 전달합니다. 실제 API에서는 인증 실패, 존재하지 않는 항목, 형식 오류를 구분하고 클라이언트가 복구 방법을 결정할 수 있게 해야 합니다.

## 저장 성공과 응답 성공은 다르다

데이터베이스에 저장한 직후 네트워크가 끊기면 클라이언트는 성공 응답을 받지 못합니다. 사용자가 다시 누르거나 클라이언트가 재시도하면 같은 거래가 두 번 들어갈 수 있습니다. 이때 필요한 것은 요청의 식별자와 중복 처리 정책입니다.

```text
요청 A → 검증 → DB 저장 성공 → 응답 유실
요청 A 재시도 → 이미 처리한 ID 확인 → 이전 결과 반환
```

동일한 요청 ID를 보냈더라도 내용이 바뀌었다면 같은 요청이라고 받아들이면 안 됩니다. 요청 ID에 입력의 해시나 비교 가능한 값을 결합해 불일치를 거절해야 합니다.

## SQLite로 멱등성을 실습하기

아래 예제는 HTTP 서버 이전에 저장 규칙을 확인하는 작은 실습입니다. 메모리 데이터베이스는 프로세스가 종료되면 사라집니다. 실제 서비스로 확장할 때는 영속 파일, 동시 요청, 마이그레이션과 백업을 따로 다룹니다.

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.execute("""
CREATE TABLE expense (
  request_id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount >= 0)
)
""")

def create_expense(request_id, category, amount):
    if not request_id or not category or type(amount) is not int or amount < 0:
        raise ValueError("입력 형식을 확인하세요")
    with db:
        cursor = db.execute(
            "INSERT INTO expense VALUES (?, ?, ?) ON CONFLICT DO NOTHING",
            (request_id, category, amount),
        )
        stored = db.execute(
            "SELECT category, amount FROM expense WHERE request_id = ?",
            (request_id,),
        ).fetchone()
        if stored != (category, amount):
            raise ValueError("같은 요청 ID에 다른 내용이 들어왔습니다")
        return {"created": cursor.rowcount == 1, "expense": stored}

assert create_expense("a", "식비", 8000)["created"] is True
assert create_expense("a", "식비", 8000)["created"] is False
assert db.execute("SELECT COUNT(*) FROM expense").fetchone()[0] == 1
```

SQL에 값을 직접 붙이는 대신 `?` 매개변수로 전달합니다. 트랜잭션은 관련 작업이 함께 성공하거나 함께 취소되도록 경계를 만듭니다. 여기서는 충돌한 ID의 입력값을 검증한 뒤 결과를 돌려줍니다.

## 인덱스는 조회 방식에서 출발한다

인덱스는 모든 열에 붙이는 장식이 아닙니다. `request_id`로 중복을 확인하므로 이 예제에서는 기본 키가 중요한 조회 경로를 지원합니다. 월별 합계를 자주 조회한다면 날짜 열과 분류 조건을 먼저 정의하고, 실제 조회 계획과 쓰기 비용을 함께 확인합니다.

캐시는 데이터베이스의 대체물이 아닙니다. 원본이 갱신된 뒤 캐시를 언제 무효화할지, 오래된 값이 어느 정도 허용되는지 정한 다음 도입해야 합니다.

## 완료 기준

- [ ] 같은 요청을 두 번 보내도 데이터가 한 건만 남는다.
- [ ] 같은 ID와 다른 금액을 보내면 명확한 오류를 낸다.
- [ ] 데이터 저장 후 응답이 유실되는 상황을 설명할 수 있다.
- [ ] API 입력 검증과 DB 제약이 각각 무엇을 방어하는지 구분한다.

## 출처와 작성 범위

[X-Plore](https://github.com/lvy010/X-Plore/tree/d45d18d05ac57df4050e87bbc1f5eeeb227c27c8)의 MySQL·Redis·분산 시스템·JSON-RPC 주제를 응용 개발 관점으로 연결한 자체 학습 글입니다. 예제는 이 글을 위해 작성했습니다. [SQLite 트랜잭션 문서](https://www.sqlite.org/lang_transaction.html)는 실제 트랜잭션 동작을 확인할 공식 자료입니다.
