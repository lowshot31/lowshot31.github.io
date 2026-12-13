---
source_ids: [144043196, 144062399]
publish: true
coverage_status: authored_from_read_bodies
title: "Redis Hash와 List: 객체 필드와 작업 큐"
description: "Redis Hash와 List: 객체 필드와 작업 큐의 개념과 예제를 익힌다."
stage: redis-hash-list
order: 54
kind: 원문 기반 심화 교재
---
# Redis Hash와 List: 객체 필드와 작업 큐

## 학습 목표

Hash가 객체의 필드별 캐시에 적합한 이유와 String/JSON 방식과의 차이를 설명한다. List의 양 끝 연산, 범위 조회, 블로킹 pop으로 단순 생산자·소비자 흐름을 구성하고, 장애 시 메시지 유실 가능성과 운영상 주의점을 이해한다.

## 1. Hash는 Redis 키 안의 작은 맵이다

Redis의 바깥 구조는 `key -> value`다. Hash를 값으로 선택하면 그 안에 `field -> value` 맵이 한 겹 더 생긴다.

```redis
HSET user:42 name "민지" age 27 city "서울"
HGET user:42 name
HMGET user:42 name city email
HINCRBY user:42 login_count 1
HEXISTS user:42 city
HLEN user:42
```

`HSET`은 여러 필드를 한 번에 넣을 수 있고, `HMGET`은 일부 필드만 가져온다. `HSETNX`는 필드가 없을 때만 설정한다. `HGETALL`은 전체 필드와 값을 가져오지만 필드 수에 비례해 응답이 커진다. 일부 필드만 필요하면 `HMGET`을, 큰 Hash를 전체 순회해야 한다면 `HSCAN`을 고려한다. `HKEYS`, `HVALS`, `HGETALL`의 전체 순회 결과를 대형 데이터에 무심코 요청하지 않는다.

## 2. String, JSON, Hash 중 선택하기

| 방식 | 잘 맞는 경우 | 비용·주의점 |
| --- | --- | --- |
| 필드마다 String 키 | 개별 필드가 독립적으로 자주 바뀌는 작은 데이터 | 키 개수가 늘고 객체 전체가 흩어짐 |
| 객체 전체 JSON String | 대부분 전체를 읽고 쓰며, 애플리케이션에서 직렬화·역직렬화가 자연스러운 데이터 | 한 필드만 바꿔도 전체 JSON을 읽고 다시 써야 함 |
| Hash | 여러 필드 중 일부만 읽고 수정하는 객체형 캐시 | 필드 구조·직렬화 정책 필요, 관계형 조회를 대체하지 않음 |

예를 들어 사용자 프로필의 일부 필드만 수정한다면 Hash가 편리하다.

```redis
HSET cache:user:42 name "민지" age 27 plan "starter"
HMGET cache:user:42 name plan
HSET cache:user:42 plan "team"
EXPIRE cache:user:42 900
```

Hash는 관계형 테이블과 다르다. 사용자마다 필드 구성이 달라도 되고, 외래 키 관계나 JOIN·집계 쿼리를 제공하지 않는다. 원본 데이터의 정합성과 복잡한 탐색은 MySQL 같은 원본 저장소에 맡긴다.

Redis는 작은 Hash를 메모리 효율적인 포맷으로 저장하다가 설정 임계값을 넘으면 해시 테이블 표현으로 바꿀 수 있다. 내부 인코딩의 이름이나 숫자를 코드에서 가정하지 말고, 용량 계획과 진단에 참고만 한다.

## 3. List의 양끝 연산과 인덱스

List는 순서가 있고 중복을 허용하는 문자열 목록이다. 왼쪽을 머리, 오른쪽을 꼬리라고 생각하면 명령을 읽기 쉽다.

```redis
LPUSH tasks "task-1" "task-2"
LRANGE tasks 0 -1
RPUSH tasks "task-3"
LLEN tasks
LPOP tasks
RPOP tasks
```

`LPUSH`는 왼쪽 삽입이므로 여러 항목을 입력한 순서와 결과 순서가 뒤집힌다. `RPUSH`는 오른쪽으로 붙인다. `LRANGE list start stop`은 양끝 포함 구간을 조회하고 음수 인덱스를 지원한다. `LREM key count value`는 count의 부호에 따라 왼쪽 또는 오른쪽부터 제거하며, 0이면 해당 값을 모두 제거한다. `LTRIM`은 범위 밖 데이터를 실제로 제거하므로 최신 N개를 유지할 때 쓸 수 있다.

```redis
RPUSH recent "a" "b" "c" "d"
LTRIM recent 0 2
LRANGE recent 0 -1
```

결과는 `a, b, c`다. 반면 `LRANGE`에서 중간 인덱스를 자주 조회하는 작업은 List의 주된 장점과 맞지 않는다. 랜덤 페이지 조회가 중요하면 다른 자료 구조나 데이터 모델을 선택한다.

## 4. 블로킹 큐 기초

`BLPOP`과 `BRPOP`은 목록이 비어 있으면 클라이언트가 기다리게 한다. 대기 클라이언트가 있는 동안 Redis는 다른 명령도 계속 처리한다.

```redis
LPUSH queue:email '{"to":"a@example.com","template":"welcome"}'
BRPOP queue:email 5
```

여러 소비자가 같은 큐에서 `BRPOP queue:email 0`을 기다리면 메시지 하나는 한 소비자만 꺼낸다. 실제 서비스에서는 타임아웃, 소비자 식별자, 처리 시간, 실패 로그를 관리해야 한다.

중요한 한계: `BLPOP`/`BRPOP`은 메시지를 큐에서 제거한 뒤 소비자에게 반환한다. 소비자가 가져간 직후 장애가 나면 메시지가 사라질 수 있다. 따라서 이 패턴은 단순한 작업 분배 예제로는 유용하지만, 재시도·가시성 타임아웃·확인 응답이 필요한 내구성 큐로 오해하면 안 된다. 유실 복구가 필요하면 Redis Streams의 consumer group이나 별도 메시지 브로커를 검토한다.

큐가 커지지 않게 대기열 길이를 제한하고, 재시도 횟수와 실패 큐, 중복 처리를 고려한다. 메시지 핸들러는 가능하면 멱등성을 가져야 한다. 파이프라이닝은 여러 명령을 네트워크 왕복 한 번으로 보내는 통신 최적화이지, 여러 명령을 트랜잭션으로 묶거나 성공을 보장하는 기능은 아니다.

## 5. 사용자 타임라인 모델

각 게시물은 Hash에 보관하고 사용자의 타임라인은 게시물 ID를 List로 보관하는 모델을 생각할 수 있다.

```redis
HSET post:501 title "첫 글" author 42 body "내용"
LPUSH timeline:user:42 post:501
LRANGE timeline:user:42 0 9
HMGET post:501 title author
```

타임라인에서 ID 10개를 얻고 각 게시물의 상세를 따로 읽으면 N+1 왕복이 생긴다. 클라이언트 파이프라인으로 요청을 묶거나, 게시물 캐시를 적절한 String(JSON)으로 두어 `MGET`을 쓸 수 있다. 사용자 타임라인이 수만 건으로 커졌을 때 모든 항목을 한 번에 읽지 말고 페이지 크기를 제한한다.

## 실습 1: 최신 항목 3개만 보관

```redis
LPUSH lab:recent "build-101" "build-102" "build-103" "build-104"
LTRIM lab:recent 0 2
LRANGE lab:recent 0 -1
```

목표는 왼쪽에 최신 값을 넣고 최근 3개만 남기는 것이다. 반복해서 새 값을 넣고 길이가 계속 3인지 확인한다.

## 실습 2: 간단한 작업 분배

터미널 A에서 실행:

```redis
BRPOP lab:jobs 10
```

터미널 B에서 실행:

```redis
LPUSH lab:jobs "job-1"
```

터미널 A는 값이 들어오면 큐에서 제거된 메시지를 돌려받는다. 반환된 뒤 소비자 처리를 일부러 중단하고, 대기 중인 다른 소비자가 메시지를 다시 볼 수 있는지 확인해 본다. 이 실험은 기본 List 큐의 유실 가능성을 보여 준다.

## 연습 문제

1. 사용자 `42`의 `name`, `city` 필드를 저장하고 두 필드를 한 번의 명령으로 읽어라.
2. List `feed`의 오른쪽에 `x`, `y`를 붙이고 전체를 출력하라.
3. `LPUSH q a b c` 뒤 목록의 왼쪽부터 실제 순서를 적어라.
4. List를 큐로 사용할 때 메시지를 꺼낸 직후 소비자가 종료되면 어떻게 되는가?
5. Hash의 전체 필드가 아주 많아 전체 응답이 부담스럽다. 선택지를 두 가지 적어라.

### 답

1. `HSET user:42 name ... city ...`; 이어서 `HMGET user:42 name city`.
2. `RPUSH feed x y`, `LRANGE feed 0 -1`.
3. `c, b, a`. LPUSH는 각 값을 왼쪽에 넣으므로 명령 인자 순서가 뒤집힌다.
4. pop과 함께 큐에서 제거되므로 재시도 장치가 없다면 유실된다.
5. 필요한 필드만 `HMGET`하거나 `HSCAN`으로 점진 순회한다.

## 용어집

- **field-value**: Hash 내부의 필드와 해당 값.
- **고내집도**: 한 객체의 관련 속성을 한 자료 구조에 모아 두는 설계.
- **블로킹 pop**: List가 비어 있을 때 메시지가 들어올 때까지 기다렸다가 꺼내는 명령.
- **파이프라이닝**: 여러 Redis 명령을 네트워크 왕복을 줄여 묶어 보내는 클라이언트 기능.
- **멱등성**: 같은 작업을 여러 번 수행해도 최종 결과가 한 번 수행한 것과 같도록 하는 성질.

## 원문 근거

- X-Plore 자원 416: [Redis#5 Hash 명령, 내부 인코딩과 캐시 비교](https://lvynote.blog.csdn.net/article/details/144043196)
- X-Plore 자원 415: [Redis#6 List 명령, 블로킹 큐와 타임라인](https://lvynote.blog.csdn.net/article/details/144062399)
