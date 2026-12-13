---
title: "업무 관리 API 설계: 관계형 스키마에서 CRUD 테스트까지"
description: "부서·직원·이력 데이터를 정규화하고 REST 자원 계약과 오류 응답을 검증한다."
stage: rest-api-and-relational-schema
order: 76
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["146355312", "146463967"]
---

# 업무 관리 API 설계: 관계형 스키마에서 CRUD 테스트까지

원문은 부서·직원·직원 이력 세 테이블을 설계하고 부서 관리 CRUD API를 만든 뒤 API 테스트 도구로 점검하는 학습 일지를 보여준다. 핵심은 코드를 빨리 생성하는 일이 아니라 데이터 제약과 HTTP 계약을 테스트 가능한 형태로 고정하는 것이다.

## 관계와 제약을 모델링하기

`dept(id, name)`과 `emp(dept_id, ...)`는 일대다 관계다. `emp_expr(emp_id, begin, end, ...)`는 직원 한 명의 여러 경력 행을 담는다. 원문 예시는 외래 키 정의를 충분히 다루지 않으므로 실제 스키마에서는 `emp.dept_id`와 `emp_expr.emp_id`의 참조 무결성, 삭제 정책, nullable 정책, 인덱스를 결정한다. 사용자 비밀번호를 평문 기본값으로 저장하는 예시는 따라 하면 안 된다. 비밀번호는 검증된 해시 알고리즘으로 저장하고, 데모 데이터도 실사용 자격 증명처럼 보이지 않게 한다.

```sql
CREATE TABLE department (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE employee (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  department_id BIGINT,
  FOREIGN KEY (department_id) REFERENCES department(id)
);
```

## HTTP 계약과 오류

리소스 중심 API는 `GET /departments` 조회, `POST /departments` 생성, `GET /departments/{id}` 단건, `PUT/PATCH` 변경, `DELETE` 제거처럼 동작을 메서드와 경로에 나눈다. 응답은 일관된 JSON 스키마와 상태 코드를 가져야 한다. 요청 형식 오류는 400, 없는 ID는 404, 이름 중복 같은 충돌은 409, 예상하지 못한 서버 문제는 500으로 구분한다. 상세 구현에서는 인증/인가와 입력 검증도 API 계약에 포함한다.

## 테스트 흐름

API 도구로 성공 케이스만 누르지 않는다. 생성 후 목록/단건 조회에서 값이 유지되는지, 존재하지 않는 ID, 잘못된 타입/필수값 누락, 중복 이름, 삭제 후 조회를 확인한다. 원문 후속 메모처럼 DB 연결 오류로 500이 나면 테스트 데이터만 바꾸기 전에 연결 문자열, DB 실행 여부, 사용자 권한, 스키마 버전을 확인한다.

**실습 답안 체크리스트:** 생성은 성공 시 자원 ID 반환, 조회는 존재하지 않으면 404, 이름 중복은 409, 유효성 실패는 400, 데이터베이스 장애는 내부 상세를 노출하지 않는 500 응답이어야 한다.
