---
title: MySQL 함수와 다중 테이블 조회
description: 날짜·문자열 함수와 서브쿼리, 조인을 사용해 여러 표에 흩어진 정보를 결합한다.
stage: mysql-functions-joins
order: 34
kind: 원문 기반 심화 교재
publish: true
source_ids: [143416157, 143434178]
coverage_status: authored_from_read_bodies
---

# MySQL 함수와 다중 테이블 조회

쿼리의 기본 문법을 익힌 다음에는 저장된 값을 필요한 형태로 바꾸고, 서로 다른 표의 정보를 결합한다. 이 장은 본문을 확인한 두 편에서 날짜·문자열·숫자 함수, `NULL` 대체, 서브쿼리, 파생 테이블, 집합 결합, 내부·외부 조인의 흐름을 정리한다.

## 1. SELECT 표현식에 함수 적용하기

SQL 함수는 조회 중 데이터를 가공한다. 결과를 계산하는 함수는 `SELECT`에, 결과를 조건으로 제한하려면 `WHERE` 등 조건이 허용되는 절에서 사용한다.

### 날짜와 시간

`CURRENT_DATE()`, `CURRENT_TIME()`, `CURRENT_TIMESTAMP()`와 `NOW()`는 현재 날짜/시간 값을 얻는 함수다. `DATE(datetime)`는 날짜 부분을 돌려주며, `DATE_ADD()`·`DATE_SUB()`는 날짜 간격을 더하거나 뺀다. `DATEDIFF(a,b)`는 두 날짜의 일수 차이를 구한다.

```sql
SELECT DATE(NOW()) AS today;
SELECT DATE_ADD(CURRENT_DATE(), INTERVAL 10 DAY) AS due_date;
SELECT DATEDIFF('2026-12-31', '2026-12-01') AS days_between;
```

보통 “최근 2분 이내”를 찾을 때는 기준 시점과 비교해 범위가 명확하도록 쓴다.

```sql
SELECT id, content, sendtime
FROM messages
WHERE sendtime >= NOW() - INTERVAL 2 MINUTE;
```

열마다 날짜 함수를 적용하는 형태는 인덱스 사용에 영향을 줄 수 있으므로, 대량 데이터에서는 `EXPLAIN`과 실행 계획으로 확인한다. 시간대와 열 타입(`DATE`, `DATETIME`, `TIMESTAMP`)도 결과 해석에 영향을 준다.

### 문자열

- `CONCAT()`은 문자열과 값을 결합한다.
- `SUBSTRING(str, position, length)`는 위치와 길이로 일부를 자른다. 원문은 위치가 1부터 시작하는 예를 보여 준다.
- `LOWER()`/`UPPER()` 또는 원문에 나온 `LCASE()`/`UCASE()`는 대소문자를 바꾼다.
- `TRIM()`은 앞뒤 공백을 정리하고 `REPLACE()`는 부분 문자열을 바꾼다.
- `INSTR()`는 문자열 내 위치를 찾는다.
- `LENGTH()`는 바이트 길이를 반환한다. 문자 수와 같다고 가정할 수 없다. 문자 개수가 필요하면 `CHAR_LENGTH()`를 고려한다.

```sql
SELECT CONCAT(name, ' / ', department) AS label
FROM employees;

SELECT name, CHAR_LENGTH(name) AS character_count,
       LENGTH(name) AS byte_count
FROM employees;
```

한글과 같은 다중 바이트 문자는 문자셋에 따라 바이트 수가 여러 개일 수 있다. 사용자에게 보이는 글자 개수와 저장/전송 바이트 길이는 다른 질문이다.

### 숫자와 조건 처리

원문은 `ABS`, `CEILING`, `FLOOR`, `FORMAT`, `RAND`, `MOD`, `CONV` 등을 소개한다. 예를 들어 `FLOOR(3.9)=3`, `CEILING(3.1)=4`이며, `MOD(10,3)=1`이다. 표시 형식과 실제 숫자 데이터의 차이, 난수의 재현성은 필요한 맥락에 맞춰 확인한다.

결측 전화번호 같은 `NULL`을 표시용 대체값으로 바꾸려면 `IFNULL(value, fallback)` 또는 표준에 가까운 `COALESCE(value, fallback)`를 쓸 수 있다.

```sql
SELECT name, COALESCE(phone, '등록 안 됨') AS phone_label
FROM customers;
```

## 2. 다중 테이블 조회는 연결 기준이 핵심

직원 표에는 부서 번호만 있고 부서 이름은 다른 표에 있을 수 있다. 두 표를 결합할 때는 어떤 열끼리 같은 행인지 연결 조건을 분명히 쓴다.

```sql
SELECT e.name, e.salary, d.department_name
FROM employees AS e
INNER JOIN departments AS d
  ON e.department_id = d.id;
```

조건 없이 두 표를 곱하면 첫 표의 각 행이 두 번째 표의 모든 행과 조합되는 카테시안 곱이 된다. 연결 조건이 없거나 잘못되면 결과 행이 폭증할 수 있다.

### INNER JOIN과 OUTER JOIN

`INNER JOIN`은 ON 조건에 양쪽이 모두 맞는 행만 남긴다. `LEFT JOIN`은 왼쪽 표의 행을 모두 보존하고 오른쪽에 대응 행이 없으면 오른쪽 열을 `NULL`로 채운다.

```sql
SELECT d.name, e.name AS employee_name
FROM departments AS d
LEFT JOIN employees AS e
  ON e.department_id = d.id
ORDER BY d.id;
```

위 쿼리는 직원이 아직 없는 부서도 결과에 남긴다. 오른쪽 행의 조건을 `WHERE`에 두면 NULL로 채운 행이 다시 제거되어 LEFT JOIN이 사실상 INNER JOIN처럼 보일 수 있다. 모든 부서를 보존하려는 조건은 `ON`과 `WHERE` 가운데 어디에 둘지 의도를 따져야 한다.

### 자기 조인

한 표 안에 `employee.manager_id`가 `employee.id`를 가리키는 계층 관계가 있다면 동일한 표를 별칭 두 개로 연결한다.

```sql
SELECT worker.name AS worker, manager.name AS manager
FROM employees AS worker
LEFT JOIN employees AS manager
  ON worker.manager_id = manager.id;
```

직속 상사가 없는 최고 관리자도 포함하려면 `LEFT JOIN`이 알맞다. 별칭은 두 역할의 열을 명확하게 구분해 준다.

## 3. 서브쿼리와 파생 테이블

서브쿼리는 다른 SQL 문 안에서 실행되는 `SELECT`다. 먼저 하나의 집계값을 구한 다음 그 값과 비교할 수 있다.

```sql
SELECT name, salary
FROM employees
WHERE salary > (SELECT AVG(salary) FROM employees);
```

여러 값을 돌려주는 서브쿼리는 `IN`처럼 집합을 받는 조건과 결합할 수 있다.

```sql
SELECT name, role
FROM employees
WHERE role IN (
  SELECT role FROM employees WHERE department_id = 10
)
AND department_id <> 10;
```

서브쿼리 결과에 각 부서 평균처럼 계산된 열을 붙여 사용할 때는 `FROM` 절에 넣어 파생 테이블로 만든다. 파생 테이블에는 별칭을 붙인다.

```sql
SELECT e.name, e.department_id, e.salary, dept_avg.avg_salary
FROM employees AS e
JOIN (
  SELECT department_id, AVG(salary) AS avg_salary
  FROM employees
  GROUP BY department_id
) AS dept_avg
  ON dept_avg.department_id = e.department_id
WHERE e.salary > dept_avg.avg_salary;
```

복잡한 문제를 “부서별 통계표를 만든다 → 직원 표와 연결한다 → 비교 조건을 적용한다”처럼 작은 결과 표 단계로 나누면 이해가 쉬워진다. 다만 쿼리 실행기의 실제 최적화가 글에 나타난 논리 순서와 동일하다고 생각해서는 안 된다.

`UNION`은 두 결과 집합을 세로로 합친다. `UNION`은 중복 행을 제거하고 `UNION ALL`은 유지한다. 두 SELECT의 열 개수와 호환 가능한 열 타입을 맞추고, 최종 정렬은 전체 집합 뒤에서 지정한다.

## 실습: 직원과 부서 없는 행까지 보기

다음 요구를 만족하는 SQL을 작성해 보자.

1. 모든 부서와 직원 이름을 표시한다.
2. 직원이 없는 부서도 남긴다.
3. 부서 ID 오름차순, 직원 이름 오름차순으로 정렬한다.

**정답:**

```sql
SELECT d.id, d.name AS department, e.name AS employee
FROM departments AS d
LEFT JOIN employees AS e ON e.department_id = d.id
ORDER BY d.id, e.name;
```

이제 부서별 평균보다 급여가 높은 직원만 원래 부서 평균과 함께 보여 주려면 `GROUP BY` 파생 테이블을 먼저 만들고 직원 표와 `JOIN`한 뒤 `WHERE e.salary > avg_salary`로 비교한다.

## 연습 문제와 정답

1. `LENGTH(name)`과 `CHAR_LENGTH(name)`의 차이는?
2. 왼쪽 표의 행을 전부 살리려면 어떤 조인을 선택하는가?
3. 두 SELECT의 결과를 중복을 제거하지 않고 합치려면?
4. 부서별 평균이 2,000보다 큰 그룹을 선택하는 조건은 WHERE인가 HAVING인가?
5. 연결 조건을 빼고 두 표를 조회하면 어떤 결과 위험이 있는가?
6. MD5 해시로 사용자의 비밀번호를 저장해도 안전한가?

**정답:** 1) `LENGTH`는 바이트 수, `CHAR_LENGTH`는 문자 수를 센다. 2) `LEFT JOIN`. 3) `UNION ALL`. 4) `HAVING AVG(salary) > 2000`. 5) 모든 행 조합으로 결과가 급증할 수 있다. 6) 아니다. MD5는 비밀번호 저장용으로 안전하지 않다. 현대 서비스에서는 검증된 비밀번호 해시(예: Argon2id, bcrypt, scrypt)와 적절한 비용 설정을 사용하며, MySQL의 `PASSWORD()` 역시 앱 사용자 비밀번호 저장 수단으로 사용하지 않는다. 원문에 MD5/`PASSWORD()`를 비밀번호 보호 방법처럼 제시하는 부분은 현재 보안 지침과 맞지 않아 여기서는 명시적으로 정정했다.

## 용어집

| 용어 | 뜻 |
|---|---|
| 함수 | 입력 값을 계산하거나 변환해 새 값을 반환하는 SQL 표현식 |
| Cartesian product | 두 행 집합에서 가능한 모든 조합을 만드는 연산 |
| JOIN | 연결 조건에 따라 여러 표의 열과 행을 결합하는 구문 |
| INNER JOIN | 연결 조건에 양쪽 모두 맞는 행만 남기는 조인 |
| LEFT JOIN | 왼쪽 행을 보존하고 오른쪽 미일치 열을 NULL로 채우는 조인 |
| Self join | 하나의 표를 역할이 다른 별칭으로 두 번 사용한 조인 |
| Subquery | 다른 SQL 안에 포함된 SELECT |
| Derived table | FROM 절의 서브쿼리 결과를 임시 표처럼 사용하는 형태 |
| UNION / UNION ALL | SELECT 결과를 세로로 합치며, ALL은 중복을 보존 |
| EXPLAIN | 쿼리 실행 계획과 인덱스 사용을 확인하는 명령 |

## 원문 출처와 확인 범위

- [MySQL #8 — 함수: 날짜·문자열·숫자·IFNULL (ID 143416157)](https://lvynote.blog.csdn.net/article/details/143416157) — 본문 전체 확인.
- [MySQL #9 — 다중 테이블 조회·자기 조인·서브쿼리·집합·외부 조인 (ID 143434178)](https://lvynote.blog.csdn.net/article/details/143434178) — 본문 전체 확인.

해설과 예제는 학습을 위해 새로 구성했다. 원문에서 MySQL 내장 비밀번호 함수/MD5를 보안 저장 수단처럼 설명한 대목은 안전하지 않으므로 권장하지 않는다. 함수의 가용성·세부 동작 및 실행 계획은 목표 MySQL 버전에서 검증한다.
