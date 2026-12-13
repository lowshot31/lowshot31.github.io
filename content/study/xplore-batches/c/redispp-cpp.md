---
source_ids: [144176847, 144193200]
publish: true
coverage_status: authored_from_read_bodies
title: "C++에서 redis++ 다루기: 응답형·컨테이너·삽입 반복자"
description: "C++에서 redis++ 다루기: 응답형·컨테이너·삽입 반복자의 개념과 예제를 익힌다."
stage: redispp-cpp
order: 58
kind: 원문 기반 심화 교재
---
# C++에서 redis++ 다루기: 응답형·컨테이너·삽입 반복자

## 학습 목표

Redis 명령의 핵심을 이해한 다음 C++ 클라이언트 `redis++`에서 값을 전달하고 응답을 받는 방법을 익힌다. 단일 값과 `nil` 가능 응답의 차이, 여러 값을 넣는 초기화 목록·반복자 오버로드, 출력 삽입 반복자를 연습한다.

> API 오버로드와 반환 형식은 redis++ 버전에 따라 다를 수 있다. 아래 예제는 원문에서 설명하는 인터페이스 패턴을 보여 준다. 프로젝트가 설치한 라이브러리 버전의 헤더와 공식 API 문서에서 최종 서명을 확인한다.

## 1. Redis 응답은 값이 없을 수도 있다

`GET`은 키가 없으면 Redis `nil`을 반환한다. 이를 C++의 문자열 하나로만 받으면 값 없음과 빈 문자열을 구분하기 어렵다. redis++는 보통 `OptionalString` 같은 선택형 결과로 이 상태를 표현한다.

```cpp
#include <iostream>
#include <sw/redis++/redis++.h>

void read_name(sw::redis::Redis& redis) {
    auto value = redis.get("user:42:name");
    if (value) {
        std::cout << *value << '\n';
    } else {
        std::cout << "키가 없습니다\n";
    }
}
```

환경에 따라 `value.value()` 또는 `*value`를 사용할 수 있다. `value()`는 값이 없는 경우 예외를 던질 수 있으므로 먼저 조건을 확인한다. `OptionalString`은 `std::string*`처럼 직접 메모리 소유권을 관리하지 않고도 값 없음을 나타낸다.

## 2. 여러 값의 전달: 초기화 목록과 반복자

간단한 고정 데이터는 초기화 목록으로 전할 수 있고, 런타임에 개수가 바뀌는 값은 표준 컨테이너와 반복자 오버로드로 보낸다.

```cpp
#include <string>
#include <utility>
#include <vector>
#include <sw/redis++/redis++.h>

void write_many(sw::redis::Redis& redis) {
    redis.mset({{"feature:search", "on"}, {"feature:beta", "off"}});

    std::vector<std::pair<std::string, std::string>> pairs = {
        {"user:42:name", "민지"},
        {"user:42:city", "서울"}
    };
    redis.mset(pairs.begin(), pairs.end());
}
```

컨테이너의 `value_type`은 API가 기대하는 쌍과 맞아야 한다. 함수 템플릿의 오류 메시지가 복잡해질 때는 `std::vector<std::pair<std::string, std::string>>`처럼 실제 타입을 명시해 디버깅한다.

## 3. 여러 응답은 삽입 반복자로 받는다

`MGET`, `LRANGE`, `SMEMBERS`, `ZRANGE`처럼 다수 결과를 받는 함수는 출력 반복자를 받아 컨테이너에 결과를 넣을 수 있다.

```cpp
#include <iterator>
#include <string>
#include <vector>
#include <sw/redis++/redis++.h>

void read_many(sw::redis::Redis& redis) {
    std::vector<sw::redis::OptionalString> values;
    auto out = std::back_inserter(values);
    redis.mget({"user:42:name", "user:42:city", "user:404:name"}, out);

    for (const auto& value : values) {
        if (value) {
            std::cout << *value << '\n';
        } else {
            std::cout << "값 없음\n";
        }
    }
}
```

`std::back_inserter`는 컨테이너의 `push_back`으로 원소를 추가한다. `std::inserter`는 삽입 위치를 받아 `set` 같은 연관 컨테이너에 쓸 수 있다. 결과 원소 타입도 중요하다. 값만 받으면 `std::vector<std::string>`, ZSet 점수까지 받으면 보통 `std::vector<std::pair<std::string, double>>` 같은 타입으로 받는다.

```cpp
std::vector<std::pair<std::string, double>> ranked;
auto ranked_out = std::back_inserter(ranked);
redis.zrange("game:rank", 0, 9, ranked_out);

for (const auto& [member, score] : ranked) {
    std::cout << member << ": " << score << '\n';
}
```

## 4. String·Hash·List·Set·ZSet 예제

### String 조회와 카운터

```cpp
auto count = redis.incr("video:77:views");
std::cout << "조회 수=" << count << '\n';
```

반환값은 정수형 카운터다. 카운터에 정수가 아닌 문자열이 있으면 Redis 명령이 오류를 낼 수 있다. 초기값·키 네임스페이스·테스트 데이터를 분리한다.

### List에서 읽기

```cpp
redis.rpush("queue:demo", {"job-1", "job-2"});
std::vector<std::string> jobs;
redis.lrange("queue:demo", 0, -1, std::back_inserter(jobs));
```

`BLPOP`은 값이 없으면 지정한 기간 동안 대기한다. 원문 예시처럼 여러 키 중 하나에서 결과가 오면 키와 값 쌍이 선택형으로 반환될 수 있다.

```cpp
using namespace std::chrono_literals;
auto item = redis.blpop({"queue:a", "queue:b"}, 5s);
if (item) {
    std::cout << "key=" << item->first << ", value=" << item->second << '\n';
} else {
    std::cout << "timeout\n";
}
```

### Set 전체 결과

```cpp
redis.sadd("course:cpp", {"alice", "bob", "chris"});
std::set<std::string> members;
redis.smembers("course:cpp", std::inserter(members, members.end()));
```

Set은 중복 없는 집합이므로 결과 컨테이너로 `std::set`을 선택하면 로컬에서도 중복을 제거하고 정렬된 순회가 가능하다. 다만 로컬 컨테이너의 정렬 순서가 Redis의 반환 순서를 뜻하지는 않는다.

### Hash와 선택형 값

```cpp
redis.hset("user:42", "name", "민지");
auto name = redis.hget("user:42", "name");
if (name) std::cout << *name << '\n';

std::vector<std::string> fields = {"name", "city"};
std::vector<sw::redis::OptionalString> result;
redis.hmget("user:42", fields.begin(), fields.end(), std::back_inserter(result));
```

결과 벡터는 요청한 필드 순서를 따른다. 빠진 필드는 값 없는 `OptionalString`이며, 빈 문자열 값과 구별한다. [redis++ Hash 명령 예제](https://github.com/sewenew/redis-plus-plus#hash)

### ZSet 점수 결과

```cpp
redis.zadd("game:rank", "min", 980.0);
redis.zadd("game:rank", "sora", 1200.0);
std::vector<std::pair<std::string, double>> scores;
redis.zrange("game:rank", 0, -1, std::back_inserter(scores));
```

출력 컨테이너 원소가 `std::string`인지 `(member, score)` 쌍인지에 따라 결과 형식이 달라질 수 있다. 컴파일 오류가 나면 설치 버전의 API 시그니처를 확인하고 반환 컨테이너의 형식을 맞춘다.

## 5. 테스트 데이터와 위험한 명령

원문 테스트는 간결한 상태를 위해 `FLUSHALL`을 사용하지만, 이것은 Redis 인스턴스의 모든 데이터베이스 데이터를 지운다. 개발자가 연결 정보를 잘못 설정하면 다른 테스트 데이터까지 삭제할 수 있다. 실습 코드에서는 전용 Redis 인스턴스/컨테이너를 쓰고, 삭제 대신 `lab:<실험번호>:` 같은 네임스페이스를 사용한다. 검증이 필요하면 실험 키만 지운다.

```cpp
redis.set("lab:redispp:status", "ok");
auto result = redis.get("lab:redispp:status");
if (result) std::cout << *result << '\n';
redis.del("lab:redispp:status");
```

`redis.flushall()`을 배포 환경 연결 가능성이 있는 예제에서 실행하지 않는다. 커넥션 URL을 환경 설정에서 분리하고, 테스트 코드가 접속한 호스트·포트를 시작 때 출력해 잘못된 DB에 연결하지 않도록 한다.

## 실습 과제

1. 선택형 결과를 안전하게 확인하는 `GET` 함수를 작성한다.
2. `std::vector<std::pair<std::string,std::string>>`로 3개 키를 준비해 반복자 기반 `MSET`을 호출한다.
3. `SMEMBERS` 결과를 `std::set<std::string>`에 삽입 반복자로 받는다.
4. ZSet 멤버와 score를 동시에 받아 출력한다.
5. 실험 키에 TTL 30초를 설정하고 TTL을 출력하라. `FLUSHALL`은 사용하지 않는다.

### 풀이 방향

- 결과가 비어 있을 수 있는 함수는 `if (optional)`을 먼저 검사한다.
- `std::back_inserter`는 `vector`처럼 `push_back`이 있는 컨테이너에 쓴다.
- `std::inserter(set, set.end())`는 `set`에 값을 삽입한다.
- ZSet 점수 조회 컨테이너는 멤버와 `double`의 `pair`를 사용한다.
- TTL은 `redis.set(key, value, 30s)`처럼 기간을 인자로 받는 오버로드를 버전 문서에서 확인한다.

## 용어집

- **OptionalString**: 값이 있거나 Redis `nil`일 수 있는 문자열 응답형.
- **삽입 반복자**: 알고리즘·라이브러리가 결과를 컨테이너에 추가하도록 연결하는 반복자 어댑터.
- **초기화 목록**: `{...}` 문법으로 여러 값을 간결하게 전달하는 C++ 기능.
- **왕복 시간**: 클라이언트 요청이 서버에 도달하고 응답이 돌아오기까지 드는 네트워크 시간.
- **네임스페이스 키**: `lab:...`처럼 실험·업무 범위를 구분하는 키 접두사.

## 원문 근거

- X-Plore 자원 411: [Redis#12 redis++ String·List 인터페이스](https://lvynote.blog.csdn.net/article/details/144176847)
- X-Plore 자원 410: [Redis#13 redis++ Set·Hash·ZSet 인터페이스](https://lvynote.blog.csdn.net/article/details/144193200)
