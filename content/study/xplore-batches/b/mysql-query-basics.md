---
title: MySQL 조회와 집계의 기본기
description: INSERT부터 WHERE·정렬·페이지 조회, UPDATE·DELETE·GROUP BY까지 작은 표로 익힌다.
stage: mysql-query-basics
order: 33
kind: 원문 기반 심화 교재
publish: true
source_ids: [143351492, 143376568]
coverage_status: all_sources_body_read_and_summarized
---

# MySQL 조회와 집계의 기본기

SQL은 단순히 문법을 외우는 과목이 아니다. 원하는 결과가 어떤 행과 열로 이루어지는지 먼저 정하고, 입력 데이터를 안전하게 바꾸며, 필터링·정렬·그룹 집계 순서를 구성하는 일이다. 이 장은 본문을 확인한 두 편의 MySQL 글에서 `INSERT`, `SELECT`, `WHERE`, `ORDER BY`, `LIMIT`, `UPDATE`, `DELETE`, 집계 함수, `GROUP BY`, `HAVING`을 묶어 학습한다.

## 1. 예제 표를 만들고 데이터 추가하기

다음은 학번을 고유하게 관리하는 학생 표다.

```sql
CREATE TABLE students (
  id   INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  sn   INT NOT NULL UNIQUE,
  name VARCHAR(40) NOT NULL,
  qq   VARCHAR(30)
);
```

`INSERT`는 행을 추가한다. 열 이름과 값 순서를 짝지어 명시하면 나중에 표에 열이 추가되어도 값 위치가 헷갈리지 않는다.

```sql
INSERT INTO students (sn, name, qq)
VALUES (1001, '김민수', 'minsu01'), (1002, '이서연', NULL);
```

기본 키나 `UNIQUE` 제약을 위반하는 값은 중복으로 삽입할 수 없다. 원문은 중복 키일 때 변경을 반영하는 `INSERT ... ON DUPLICATE KEY UPDATE`와, 충돌 시 기존 행을 삭제한 뒤 새 행으로 대체하는 `REPLACE`도 소개한다. 두 동작은 같지 않다. 특히 `REPLACE`는 충돌하는 행을 지우고 삽입하는 의미이므로 참조 관계와 자동 증가 값 등 부수 효과를 생각하고 써야 한다.

## 2. SELECT로 필요한 결과만 읽기

`SELECT`는 표에서 행을 읽고 원하는 열을 결과로 보여 준다.

```sql
SELECT sn, name
FROM students
WHERE sn >= 1000
ORDER BY sn DESC
LIMIT 20;
```

- `SELECT sn, name`: 반환할 열 선택
- `FROM students`: 읽을 표 지정
- `WHERE`: 행 필터
- `ORDER BY`: 결과 순서 지정
- `LIMIT`: 반환할 최대 행 수 제한

전체 열에 `*`를 쓰면 편하지만, 필요한 열만 고르는 편이 결과 크기와 의도를 관리하기 좋다. 결과 중복을 없애고 싶을 때는 `DISTINCT`를 사용한다. 계산식에는 별칭을 붙일 수 있다.

```sql
SELECT sn, CONCAT(name, ' / ', qq) AS profile
FROM students;
```

### WHERE 조건과 NULL

숫자 비교에는 `>`, `>=`, `<`, `<=`, `=`, `<>`를 쓸 수 있다. 여러 값 중 하나인지 볼 때 `IN`, 닫힌 구간을 확인할 때 `BETWEEN`, 일부 문자열 일치에는 `LIKE`를 쓴다. `LIKE '김%'`에서 `%`는 임의 길이의 문자열, `_`는 한 글자를 뜻한다.

`NULL`은 빈 문자열이나 0과 다른 “값이 없음” 상태다. `column = NULL`로 검사하지 말고 `IS NULL` 또는 `IS NOT NULL`을 쓴다.

```sql
SELECT name FROM students WHERE qq IS NULL;
SELECT name FROM students WHERE name LIKE '김%';
```

SQL은 일반적인 프로그래밍 언어의 참/거짓과 다르게 `NULL` 연산을 “알 수 없음”으로 처리한다. 이 때문에 조건에 `NULL`이 끼어들 때 결과를 주의해서 해석해야 한다.

## 3. 정렬과 페이지 단위 조회

`ORDER BY`를 생략한 결과의 순서는 보장되지 않는다. 화면에서 가장 최근, 가장 큰 점수 순처럼 순서가 중요하면 정렬 열을 명시한다. 첫 기준 값이 같은 경우 다음 기준으로 정렬할 수 있다.

```sql
SELECT name, score
FROM exam_result
ORDER BY score DESC, name ASC;
```

대량 데이터는 `LIMIT`과 `OFFSET`으로 나눠 읽을 수 있다.

```sql
SELECT id, name
FROM students
ORDER BY id
LIMIT 20 OFFSET 40;
```

페이지를 안정적으로 나누려면 정렬 기준이 결정적이어야 한다. 예를 들어 `ORDER BY score`만으로 동점 행 순서가 정해지지 않으면, `id` 같은 고유 열을 보조 기준에 추가한다. 큰 OFFSET은 뒤 페이지에서 많은 행을 건너뛰어 비효율적일 수 있으므로 데이터 규모가 커지면 키셋 페이지네이션도 검토한다. 원문은 `LIMIT s, n`, `LIMIT n`, `LIMIT n OFFSET s` 문법과 0부터 시작하는 offset 예제를 보여 준다.

## 4. 집계와 그룹별 계산

집계 함수는 여러 행을 한 개의 통계값으로 요약한다.

| 함수 | 역할 |
|---|---|
| `COUNT(*)` | 행 수 |
| `COUNT(DISTINCT x)` | `NULL`을 제외한 서로 다른 x 값의 수 |
| `SUM(x)` | 합계 |
| `AVG(x)` | 평균 |
| `MIN(x)` / `MAX(x)` | 최솟값 / 최댓값 |

`GROUP BY`는 같은 그룹 키를 가진 행을 묶고 그룹마다 집계를 계산한다.

```sql
SELECT department_id, AVG(salary) AS avg_salary, MAX(salary) AS top_salary
FROM employees
WHERE active = 1
GROUP BY department_id
HAVING AVG(salary) >= 3000
ORDER BY avg_salary DESC;
```

여기서 `WHERE`는 그룹을 만들기 전에 원본 행을 걸러내고, `HAVING`은 그룹별 집계가 계산된 후 결과 그룹을 걸러낸다. 그룹 결과에서 구체적인 개별 이름을 함께 선택하려면 해당 값이 어떤 방식으로 그룹에 대응하는지 분명해야 한다. 표준에 맞게 작성하려면 비집계 열은 `GROUP BY`에 포함하거나 집계 함수로 요약한다.

쿼리 이해를 돕는 논리 순서는 대체로 `FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT`이다. 이것은 SQL 문장을 실행하는 기계 단계의 완전한 묘사가 아니라, 별칭과 필터 시점을 이해하기 위한 모델이다. 그래서 같은 SELECT에서 만든 별칭을 `WHERE`에서 참조할 수 없지만, 일부 DBMS에서는 `ORDER BY`에서 별칭을 사용할 수 있다.

## 5. 행 갱신과 삭제는 조건부터 확인하기

`UPDATE`와 `DELETE`에서 `WHERE`를 빼면 조건에 해당하는 일부 행이 아니라 표의 모든 행이 대상이 될 수 있다.

```sql
-- 실행 전에 같은 WHERE로 먼저 대상 행을 조회해 확인한다.
SELECT id, name FROM students WHERE sn = 1002;

UPDATE students
SET qq = 'seoyeon02'
WHERE sn = 1002;

DELETE FROM students
WHERE sn = 1002;
```

변경 전 `SELECT`로 범위를 확인하고, 운영 환경에서는 트랜잭션·백업·권한 정책을 따른다. 원문은 조건에 따라 행을 삭제하는 `DELETE`와 표 전체를 비우는 `TRUNCATE`를 비교한다. MySQL의 `TRUNCATE TABLE`은 암묵적 커밋을 일으키는 DDL이므로 사용자 `ROLLBACK`으로 취소할 수 없다. 지운 데이터가 필요하면 백업으로부터 복원할 수 있는지 확인한다. [MySQL 8.4의 TRUNCATE TABLE 문서](https://dev.mysql.com/doc/refman/8.4/en/truncate-table.html)

여러 행 중복을 별도 표에 정리한 다음 교체하는 방식도 원문에 나오지만, 실제 테이블 교체 작업은 동시 쓰기, 제약 조건, 잠금, 백업 및 되돌리기 계획이 필요하다. 단순히 이름을 바꾸면 언제나 원자적으로 안전하다고 가정해서는 안 된다.

## 실습: 부서별 평균 급여

`employees(deptno, salary, active)`에서 재직 중인 행만 포함해 부서별 평균 급여를 계산하고, 평균이 3,000 이상인 부서를 평균 내림차순으로 보고 싶다.

```sql
SELECT deptno, AVG(salary) AS avg_salary
FROM employees
WHERE active = 1
GROUP BY deptno
HAVING AVG(salary) >= 3000
ORDER BY avg_salary DESC;
```

**풀이:** `active`는 개별 행 속성이므로 그룹화 전 `WHERE`에서 걸러낸다. `AVG(salary)`는 부서별로 계산하므로 `GROUP BY deptno`를 쓴다. 평균 조건은 집계 후 평가되므로 `HAVING`으로 두고, 최종 순서는 별칭 `avg_salary`로 내림차순 지정한다.

### 연습 문제와 정답

1. 이름이 ‘이’로 시작하는 학생을 조회할 조건은?
2. 수학 점수가 70~90점인 행을 포함 경계로 고르려면?
3. `WHERE`와 `HAVING` 중 그룹별 평균 점수를 필터링하는 절은?
4. 정렬 없는 `LIMIT 10`은 항상 같은 10행을 반환한다고 보장되는가?
5. `UPDATE students SET qq='x';`의 위험은 무엇인가?
6. `COUNT(*)`와 `COUNT(DISTINCT score)`의 차이는?

**정답** 1) `WHERE name LIKE '이%'`. 2) `WHERE math BETWEEN 70 AND 90`. 3) `HAVING`. 4) 정렬 기준을 지정하지 않으면 보장되지 않는다. 5) 조건이 없어 모든 행의 `qq`를 갱신한다. 6) 점수가 `80, 80, NULL`인 표에서 `COUNT(*)`는 3, `COUNT(DISTINCT score)`는 1을 반환한다. [MySQL 집계 함수 문서](https://dev.mysql.com/doc/refman/8.4/en/aggregate-functions.html)

## 용어집

| 용어 | 뜻 |
|---|---|
| CRUD | 생성(Create), 조회(Read/Retrieve), 갱신(Update), 삭제(Delete) |
| Primary Key | 행을 식별하는 고유 키 |
| UNIQUE | 열 값 중복을 제한하는 제약 조건 |
| NULL | 값이 없거나 알려지지 않은 상태 |
| Alias | SELECT 결과 열 등에 붙이는 별칭 |
| Aggregate | 여러 행을 통계값 하나로 요약하는 연산 |
| GROUP BY | 같은 키 값의 행을 그룹으로 묶는 절 |
| HAVING | 그룹 집계 결과를 필터링하는 절 |
| Pagination | 대량 결과를 여러 페이지/구간으로 나눠 조회하는 방법 |
| TRUNCATE | 표 전체 데이터를 비우는 DDL. MySQL에서는 실행 시 암묵적으로 커밋됨 |

## 원문 출처와 확인 상태

- [MySQL #6 — 표 CRUD (1): Create, Retrieve, WHERE (ID 143351492)](https://lvynote.blog.csdn.net/article/details/143351492) — Chrome에서 INSERT·중복 키 처리·REPLACE·SELECT·WHERE·ORDER BY·LIMIT 끝까지 확인했다.
- [MySQL #7 — CRUD (2): UPDATE, DELETE, 집계 함수, GROUP BY (ID 143376568)](https://lvynote.blog.csdn.net/article/details/143376568) — 본문 끝까지 확인했다.

이 글은 SQL 개념과 짧은 새 예제로 재작성했다. 원문 SQL을 긴 단위로 그대로 옮기지 않았다. 실행 세부사항은 실제 MySQL 버전 및 스토리지 엔진의 공식 문서에서 다시 확인한다.
