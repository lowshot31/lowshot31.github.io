---
source_ids: [143315181, 143304019, 143245417, 143220213]
publish: true
coverage_status: authored_from_read_bodies
title: "MySQL 기초, 데이터 모델에서 제약과 쿼리까지"
description: "MySQL 기초, 데이터 모델에서 제약과 쿼리까지의 개념과 예제를 익힌다."
stage: mysql-foundation
order: 50
kind: 원문 기반 심화 교재
---

# MySQL 기초, 데이터 모델에서 제약과 쿼리까지

이 장은 X-Plore의 MySQL #1–#4 원문 네 편을 실제로 읽고 공통 흐름을 다시 구성한 학습서입니다. 원문을 문장 단위로 옮기지 않고 핵심 개념을 묶어 설명하고 새 예제 스키마를 만들었습니다. MySQL 버전과 SQL 모드에 따라 결과가 달라지는 부분은 따로 짚습니다.

## 1. 서버와 데이터베이스

`mysqld`는 요청을 처리하는 서버 프로세스이고 `mysql`은 접속 클라이언트입니다. 클라이언트가 SQL을 보내면 서버가 연결·권한을 확인하고 문장을 해석한 뒤 스토리지 엔진에 읽기·쓰기 작업을 요청합니다. 데이터베이스는 서버가 관리하는 논리 공간이고, 테이블은 행과 열로 모델링한 데이터 구조입니다. 파일의 구체 형식은 엔진이 담당하므로 애플리케이션은 데이터 디렉터리를 직접 편집하지 않습니다.

파일 하나에 데이터를 쌓으면 조건 검색, 동시 쓰기, 무결성 검사를 직접 만들어야 합니다. 관계형 DB는 SQL, 인덱스, 제약, 트랜잭션으로 이를 제공합니다. `CREATE DATABASE`가 파일 시스템에 어떤 파일을 만드는지는 버전·엔진·운영 환경에 따라 달라질 수 있으므로 “디렉터리를 만든다”는 설명을 구현 계약처럼 취급하지 않습니다.

```bash
mysql -h 127.0.0.1 -P 3306 -u app_user -p
```

`-h`, `-P`, `-u`는 호스트, 포트, 사용자입니다. `-p`는 비밀번호 프롬프트를 띄웁니다. 비밀번호를 명령행에 직접 적으면 셸 기록이나 프로세스 목록에 노출될 수 있습니다.

## 2. 스키마는 데이터 계약

다음은 학생, 강좌, 신청의 관계를 나눈 예입니다. 복합 키는 같은 학생이 같은 강좌에 중복 신청하는 것을 막습니다.

```sql
CREATE DATABASE study_lab CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE study_lab;
CREATE TABLE student (
  student_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  display_name VARCHAR(80) NOT NULL,
  email VARCHAR(254) NOT NULL,
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (student_id), UNIQUE KEY uq_student_email (email)
) ENGINE=InnoDB;
CREATE TABLE course (
  course_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(120) NOT NULL, PRIMARY KEY (course_id)
) ENGINE=InnoDB;
CREATE TABLE enrollment (
  student_id BIGINT UNSIGNED NOT NULL,
  course_id BIGINT UNSIGNED NOT NULL,
  score TINYINT UNSIGNED NULL,
  PRIMARY KEY (student_id, course_id),
  CONSTRAINT fk_enrollment_student FOREIGN KEY (student_id) REFERENCES student(student_id),
  CONSTRAINT fk_enrollment_course FOREIGN KEY (course_id) REFERENCES course(course_id),
  CONSTRAINT ck_enrollment_score CHECK (score IS NULL OR score <= 100)
) ENGINE=InnoDB;
```

`utf8mb4`는 일반적인 유니코드 텍스트에 적합합니다. Collation은 비교·정렬 규칙을 정하고 `UNIQUE`의 문자열 중복 판정에도 영향을 줍니다. 서버 버전에서 지정한 Collation을 지원하는지 확인합니다.

자료형은 허용할 값을 좁힙니다. 정수 점수에는 정수형을, 금액에는 부동소수점 오차를 피하는 `DECIMAL`을 고려합니다. 일정한 길이의 코드는 `CHAR`, 길이가 달라지는 이름은 `VARCHAR`가 알맞습니다. 길이 단위와 최대 행 크기는 문자셋과 다른 열에도 영향을 받습니다.

## 3. NULL, 기본값, 키

`NOT NULL`은 명시적인 NULL을 막고, `DEFAULT`는 열을 생략했을 때 넣을 값을 지정합니다.

```sql
CREATE TABLE preference (
  user_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  locale VARCHAR(12) NOT NULL DEFAULT 'ko-KR',
  nickname VARCHAR(40) NULL DEFAULT NULL
);
INSERT INTO preference (user_id) VALUES (1);
SELECT locale, nickname, nickname IS NULL AS nickname_missing FROM preference;
```

결과의 `locale`은 `ko-KR`, `nickname`은 SQL NULL입니다. 빈 문자열 `''`은 NULL과 다릅니다. NULL 검사는 `IS NULL`을 사용합니다.

기본 키는 한 행을 식별하는 하나의 제약입니다. 여러 열을 묶을 수도 있습니다. `UNIQUE` 역시 중복을 제한하지만 기본 키와 의미·NULL 규칙은 같지 않습니다. 인덱스는 검색을 돕는 자료구조이고, 제약은 허용할 데이터를 정하는 규칙입니다.

원문은 `ZEROFILL`로 숫자 표시 자릿수를 채우는 예도 소개합니다. 숫자값을 바꾸지는 않으며, 최신 MySQL에서는 정수 표시 폭과 `ZEROFILL`이 deprecated 대상입니다. `0012`처럼 식별자에 선행 0이 의미가 있으면 숫자로 저장하지 말고 코드 문자열로 보존하거나 애플리케이션에서 포맷합니다.

## 4. CRUD 실습

```sql
INSERT INTO student (display_name, email) VALUES ('김하늘', 'sky@example.test');
SET @student_id = LAST_INSERT_ID();
INSERT INTO course (title) VALUES ('데이터베이스 기초');
SET @course_id = LAST_INSERT_ID();
INSERT INTO enrollment (student_id, course_id, score) VALUES (@student_id, @course_id, NULL);
SELECT s.display_name, c.title, e.score
FROM enrollment e JOIN student s ON s.student_id=e.student_id
JOIN course c ON c.course_id=e.course_id
WHERE e.student_id=@student_id AND e.course_id=@course_id;
UPDATE enrollment SET score=92 WHERE student_id=@student_id AND course_id=@course_id;
```

같은 접속을 유지하고 각 INSERT 직후 `LAST_INSERT_ID()`로 실제 생성된 ID를 저장합니다. INSERT의 열 목록에는 값의 순서와 의미가 드러납니다. UPDATE·DELETE 전에 같은 조건으로 SELECT를 실행해 대상 행을 확인합니다.

## 5. 확인 문제와 해답

1. 이전 절의 신청 INSERT를 같은 변수 값으로 다시 실행하면? 기본 키 중복 오류가 나고 기존 점수 92는 유지됩니다.
2. 존재하지 않는 학생으로 신청하면? 외래 키가 거부합니다.
3. 점수 101을 넣으면? CHECK가 적용되는 버전에서 거부됩니다. `SHOW CREATE TABLE`로 제약이 설치됐는지 확인합니다.
4. `nickname = NULL`은 올바른 검사인가? 아닙니다. `IS NULL`을 씁니다.
5. email 검색이 인덱스를 사용하는지 어떻게 보나? `EXPLAIN SELECT ... WHERE email=...`로 확인합니다. 옵티마이저는 통계와 테이블 크기에 따라 다른 계획을 선택할 수 있습니다.

```sql
SHOW CREATE TABLE enrollment;
SHOW INDEX FROM student;
DELETE FROM enrollment WHERE student_id=@student_id AND course_id=@course_id;
```

## 용어 정리

- **스토리지 엔진**: 테이블 데이터와 인덱스의 저장·읽기·쓰기 동작을 구현한다.
- **문자셋**: 문자를 저장하는 인코딩.
- **Collation**: 문자열 비교와 정렬 규칙.
- **NULL**: 값이 없거나 알려지지 않은 상태. 0, 빈 문자열과 다르다.
- **복합 기본 키**: 여러 열을 하나의 행 식별 조건으로 묶는다.
- **인덱스**: 탐색을 줄이는 보조 자료구조. 공간과 쓰기 비용이 든다.

## 실제 읽은 원문

- [MySQL #1: 데이터베이스·아키텍처·스토리지 엔진](https://lvynote.blog.csdn.net/article/details/143220213) (143220213)
- [MySQL #2: 데이터베이스·테이블·CRUD·문자셋](https://lvynote.blog.csdn.net/article/details/143245417) (143245417)
- [MySQL #3: 자료형·문자열·시간·ENUM·SET](https://lvynote.blog.csdn.net/article/details/143304019) (143304019)
- [MySQL #4: NULL·DEFAULT·키·자동 증가·인덱스](https://lvynote.blog.csdn.net/article/details/143315181) (143315181)

본문과 SQL을 대조해 예제를 새로 만들었습니다. 여기에 적지 않은 다른 ID의 내용을 읽었다고 주장하지 않습니다.
