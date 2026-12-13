---
title: "MySQL 클라이언트 연결: Workbench와 C API"
description: DB 서버와 GUI 클라이언트의 경계를 이해하고 C API 연결·쿼리·결과 해제 흐름을 구현한다.
stage: mysql-client
order: 222
kind: 원문 기반 실습 교재
publish: true
source_ids: [149429537, 149406967]
coverage_status: authored_from_read_bodies_title_scope_caveat
---

# MySQL 클라이언트 연결: Workbench와 C API

## 원문 범위 확인

Workbench 글의 앞부분은 GUI 연결 설정을 설명하지만 본문에는 앞 글에서 이어진 C API의 결과 행·열·필드명 조회와 트랜잭션 함수도 들어 있다. 제목의 “Workbench”만으로 전체 내용을 판단하지 않는다. Connector/C++ 글은 실제 예제 코드 일부가 페이지에서 보이지 않고 C API의 핵심 함수 설명에 집중한다. 이 장은 화면 위치나 생략된 소스 코드를 지어내지 않고, 읽을 수 있었던 API 흐름을 실행 가능한 최소 형태로 정리한다.

## 서버와 클라이언트는 다르다

MySQL 서버는 데이터베이스를 관리하고 네트워크 연결을 받는다. MySQL Workbench는 서버 그 자체가 아니라 SQL 편집, 스키마 탐색, 관리 작업을 위한 클라이언트다. 연결 프로필에서 호스트, 포트, 사용자 이름을 입력한다. 원문에서는 클라우드 서버 공인 IP를 호스트로 넣는 구성을 설명하지만, 데이터베이스 포트를 인터넷 전체에 노출하는 설정을 권하지 않는다. 가능한 경우 VPN·SSH 터널·사설 네트워크를 쓰고, 인바운드 IP 제한과 TLS·최소 권한 DB 계정을 적용한다.

```text
Workbench (클라이언트) ── TCP/TLS ──> MySQL Server
호스트명: 접근 가능한 DNS/IP
포트: 서버 설정값(기본값을 단정하지 말고 실제 설정 확인)
사용자: 최소 권한 계정
```

원문은 `SHOW GLOBAL VARIABLES LIKE 'port';`로 서버 설정 포트를 조회하고, Workbench에서 Test Connection으로 연결을 확인하는 흐름을 언급한다. 클라우드 보안 그룹, 서버 bind 주소, 방화벽, 계정 host 허용 범위까지 맞아야 접속된다. 포트를 바꾸는 것만으로 외부 공개가 안전해지는 것은 아니다.

## C API의 연결·쿼리·결과 수명

원문에서 설명하는 C API 흐름은 다음과 같다.

1. `mysql_init()`으로 `MYSQL` 핸들을 초기화한다.
2. `mysql_real_connect()`로 서버·사용자·비밀번호·DB·포트에 연결한다.
3. 필요하면 `mysql_set_character_set()`으로 연결 문자셋을 설정한다.
4. `mysql_query()`로 SQL을 보낸다.
5. 조회 결과는 `mysql_store_result()`로 받는다.
6. `mysql_fetch_row()`로 행을 읽고, 완료 후 `mysql_free_result()`를 호출한다.
7. 마지막에 `mysql_close()`로 연결을 해제한다.

```c
#include <mysql/mysql.h>
#include <stdio.h>

int main(void) {
    MYSQL *conn = mysql_init(NULL);
    if (conn == NULL) return 1;

    if (mysql_real_connect(conn, "127.0.0.1", "app_reader", "<secret>",
                           "school", 3306, NULL, 0) == NULL) {
        fprintf(stderr, "connect failed: %s\n", mysql_error(conn));
        mysql_close(conn);
        return 1;
    }

    if (mysql_set_character_set(conn, "utf8mb4") != 0) {
        fprintf(stderr, "charset failed: %s\n", mysql_error(conn));
        mysql_close(conn);
        return 1;
    }

    if (mysql_query(conn, "SELECT student_id, name FROM student") != 0) {
        fprintf(stderr, "query failed: %s\n", mysql_error(conn));
        mysql_close(conn);
        return 1;
    }

    MYSQL_RES *result = mysql_store_result(conn);
    if (result == NULL) {
        fprintf(stderr, "result unavailable: %s\n", mysql_error(conn));
        mysql_close(conn);
        return 1;
    }

    MYSQL_ROW row;
    while ((row = mysql_fetch_row(result)) != NULL) {
        printf("%s %s\n", row[0] ? row[0] : "NULL", row[1] ? row[1] : "NULL");
    }
    mysql_free_result(result);
    mysql_close(conn);
    return 0;
}
```

예시는 기본 수명 주기를 보이는 스케치다. 실제 코드에서는 DB에 저장된 `NULL`을 검사하고 `mysql_fetch_lengths()`로 바이너리·인코딩 길이를 처리하며, SQL 값은 문자열 이어붙이기 대신 prepared statement로 전달해 인젝션을 막는다. 비밀번호를 코드나 저장소에 넣지 않는다. API의 타입과 헤더 경로는 설치한 Connector/C 버전을 따라야 한다.

## 결과 집합과 메모리

`mysql_store_result()`는 결과를 클라이언트 쪽 결과 객체로 가져온다. 조회가 큰 경우에는 메모리 사용량을 고려해야 한다. `MYSQL_ROW`의 열 값은 문자열 형태의 포인터로 다뤄야 하며 컬럼의 SQL 타입으로 자동 변환됐다고 가정하면 안 된다. 결과의 `NULL` 값은 해당 포인터가 null일 수 있으므로 확인한다. `mysql_num_rows()`는 조회된 행 수, `mysql_num_fields()`는 결과 열 수, `mysql_fetch_fields()`는 열 메타데이터를 확인하는 데 사용한다. 결과를 읽은 뒤 `mysql_free_result()`를 호출하지 않으면 메모리가 누수된다.

트랜잭션 API인 `mysql_autocommit()`, `mysql_commit()`, `mysql_rollback()`은 작업 단위와 오류 처리 방침을 명시할 때 쓸 수 있다. autocommit 기본값과 함수 반환 타입은 라이브러리 버전 및 설정을 확인한다. 부분 성공을 허용하면 안 되는 여러 쿼리는 명시적 트랜잭션으로 묶고 실패 시 rollback 경로를 검사한다.

## 연습과 답

연습: `mysql_store_result()`가 성공한 후 결과 해제를 빠뜨리면 어떤 문제가 생기며, 한 행의 컬럼 값이 SQL 숫자형이라도 왜 문자열처럼 다루는가?

답: 결과 객체가 점유한 메모리가 해제되지 않아 장시간 실행 중 누수가 누적될 수 있다. C API의 `MYSQL_ROW` 값은 결과 데이터의 표현을 가리키며 자동으로 C 정수형 변수로 변환되지 않으므로 `NULL`, 길이, 변환 오류를 검사해 원하는 타입으로 바꿔야 한다.

## 용어

- **Workbench**: MySQL 서버에 접속해 질의·관리하는 GUI 클라이언트.
- **Connector/C**: C 프로그램이 MySQL 프로토콜과 API를 사용하도록 돕는 라이브러리.
- **`MYSQL` / `MYSQL_RES`**: 연결 핸들 / 조회 결과 집합 핸들.
- **`MYSQL_ROW`**: 결과의 한 행을 가리키는 값 포인터 배열.
- **Prepared statement**: 값과 SQL 구조를 분리해 실행하는 질의 방식.

## 원문

- [149429537 — MySQL 연결과 Workbench](https://lvynote.blog.csdn.net/article/details/149429537)
- [149406967 — MySQL Connector/C++ 사용](https://lvynote.blog.csdn.net/article/details/149406967)
- [MySQL C API 공식 문서](https://dev.mysql.com/doc/c-api/8.4/en/)
