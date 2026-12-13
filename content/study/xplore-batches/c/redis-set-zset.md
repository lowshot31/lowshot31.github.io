---
source_ids: [144069194, 144114125]
publish: true
coverage_status: authored_from_read_bodies
title: "Redis Set과 Sorted Set: 중복 제거에서 실시간 랭킹까지"
description: "Redis Set과 Sorted Set: 중복 제거에서 실시간 랭킹까지의 개념과 예제를 익힌다."
stage: redis-set-zset
order: 56
kind: 원문 기반 심화 교재
---
# Redis Set과 Sorted Set: 중복 제거에서 실시간 랭킹까지

## 학습 목표

Set으로 중복 없는 멤버 집합을 저장하고 여러 집합의 교집합·합집합·차집합을 계산한다. Sorted Set에서는 멤버별 점수로 순위를 만들고 점수 범위와 순위를 조회하는 법을 익힌다. 전체 멤버 반환 비용, UV의 메모리 규모, 점수 설계의 함정을 함께 살핀다.

## 1. Set은 순서 없는 유일 멤버 모음

List는 순서와 중복을 허용하지만 Set은 순서가 없고 같은 멤버를 두 번 담지 않는다.

```redis
SADD user:42:tags backend redis backend
SMEMBERS user:42:tags
SISMEMBER user:42:tags redis
SCARD user:42:tags
```

반복 실행해도 `backend`는 하나만 유지된다. `SADD`의 반환값은 이번에 새로 추가된 멤버 수다. `SMEMBERS`는 모든 멤버를 반환하므로 집합이 클 때 큰 응답을 만들 수 있다. 특정 멤버 존재 여부는 `SISMEMBER`, 크기는 `SCARD`를 사용한다.

### 집합 연산

```redis
SADD course:redis alice bob chris
SADD course:sql bob chris dana
SINTER course:redis course:sql
SUNION course:redis course:sql
SDIFF course:redis course:sql
```

- `SINTER`: 두 강의를 모두 듣는 사용자.
- `SUNION`: 적어도 한 강의를 듣는 전체 사용자.
- `SDIFF A B`: A에는 있고 B에는 없는 사용자.
- 결과를 저장하려면 `SINTERSTORE`, `SUNIONSTORE`, `SDIFFSTORE`를 쓴다.

차집합은 방향이 있다. `SDIFF A B`와 `SDIFF B A`는 다른 결과다. 집합 연산의 계산량은 입력 집합의 크기에 영향을 받으므로 대규모 멤버 집합에 자주 수행한다면 실제 데이터 크기로 부하를 측정한다.

`SPOP`은 멤버를 집합에서 제거하고 반환하며, 어떤 멤버가 나올지는 정해져 있지 않다. `SRANDMEMBER`는 무작위 멤버를 조회하지만 제거하지 않는다. 무작위 추출 결과를 제품의 공정성·통계 기준으로 사용할 때는 원하는 분포가 실제로 맞는지 검토해야 한다.

### 응용 1: 태그와 공통 친구

```redis
SADD user:42:tags "백엔드" "Redis" "학습중"
SADD user:42:friends user:7 user:18 user:21
SADD user:31:friends user:18 user:21 user:90
SINTER user:42:friends user:31:friends
```

Set은 태그 중복 제거와 공통 멤버 계산에 적합하다. 민감한 개인 특성으로 사용자 태그를 만들거나 추천에 쓰는 경우에는 별도 개인정보·편향 정책을 고려해야 한다.

### 응용 2: UV(순 방문자)

```redis
SADD daily:2026-12-07:uv user-42
SADD daily:2026-12-07:uv user-42
SCARD daily:2026-12-07:uv
```

같은 식별자의 반복 방문은 한 번만 센다. 하지만 매일 방문자 원식별자를 전부 보관하면 메모리 비용이 커질 수 있고, 보존 기간·식별자 해시·개인정보 처리·일별 키 만료도 설계해야 한다. 근사치로 충분한 분석인지 판단하여 HyperLogLog 같은 선택지를 비교할 수 있다.

## 2. Sorted Set은 멤버와 점수를 함께 관리한다

Sorted Set(명령에서는 ZSet)은 멤버가 중복되지 않고, 멤버마다 score가 있다. Redis가 score 순서로 정렬하므로 순위·범위 검색에 쓸 수 있다.

```redis
ZADD game:rank 1200 player:42 980 player:31 1500 player:7
ZREVRANGE game:rank 0 9 WITHSCORES
ZRANK game:rank player:42
ZREVRANK game:rank player:42
ZSCORE game:rank player:42
ZINCRBY game:rank 35 player:42
```

`ZRANGE`는 점수 오름차순, `ZREVRANGE`는 내림차순의 순위 구간을 반환한다. 순위 인덱스는 0부터 시작한다. 동점 멤버는 정방향 조회에서 바이트열의 사전식 순서, 역방향 조회에서 그 반대 순서다. 먼저 도착한 사람이 동점에서 우선이라면 도착 순서를 별도로 기록해야 한다.

`ZRANGE key 0 9`의 숫자는 점수값이 아니라 순위 인덱스다. 점수 구간을 조회할 때는 `ZRANGEBYSCORE key min max` 또는 해당 Redis 버전에서 권장되는 `ZRANGE`의 `BYSCORE` 옵션을 사용한다. 범위의 경계는 기본적으로 닫힌 구간이며 `(10`처럼 괄호를 붙여 열린 경계를 표현할 수 있다. 버전별 문법은 배포 환경의 도움말을 확인한다.

```redis
ZCOUNT game:rank 1000 1400
ZRANGEBYSCORE game:rank 1000 1400 WITHSCORES LIMIT 0 20
ZPOPMIN game:rank
ZPOPMAX game:rank
```

`ZPOPMIN`·`ZPOPMAX`는 가장 낮거나 높은 멤버를 반환하면서 제거한다. `BZPOPMIN`·`BZPOPMAX`는 대상 집합이 비어 있으면 대기할 수 있다. `ZREM`은 명시한 멤버를 삭제하고, `ZREMRANGEBYRANK`와 `ZREMRANGEBYSCORE`는 순위·점수 범위를 삭제한다. 운영 데이터에 범위 삭제를 실행할 때는 대상 키와 범위를 먼저 확인한다.

## 3. 여러 점수 집합의 결합

`ZUNIONSTORE`와 `ZINTERSTORE`는 여러 집합을 멤버 기준으로 합치고, 가중치와 집계 규칙으로 결과 점수를 계산한다.

```redis
ZADD metric:likes 10 post:1 4 post:2
ZADD metric:views 100 post:1 40 post:3
ZUNIONSTORE metric:hot 2 metric:likes metric:views WEIGHTS 3 0.2 AGGREGATE SUM
ZREVRANGE metric:hot 0 9 WITHSCORES
```

합집합에는 어느 한쪽에만 있는 멤버도 들어오며, 한 멤버가 양쪽에 있으면 `AGGREGATE`에 따라 점수를 합산·최솟값·최댓값으로 정한다. 교집합은 모든 입력 집합에 존재하는 멤버만 결과에 남는다. `numkeys`는 뒤에 올 입력 키의 개수이므로 정확히 입력한다. 가중치가 점수에 곱해지는 방식과 score의 단위·정규화 기준을 문서화해야 운영 중 순위 해석이 바뀌지 않는다.

예: 점수 공식이 `좋아요×3 + 조회수×0.2`라면 글 A의 좋아요 10, 조회수 100 점수는 50이다. 단, 이 계산은 ZSet에 저장된 값이 그 집계 시점의 스냅샷이다. 원천 지표가 갱신될 때 언제 재계산할지 정해야 한다.

## 4. 내부 표현은 구현 세부사항

작은 집합은 정수 멤버 전용 표현, 작은 ZSet은 압축된 표현을 사용할 수 있고, 크기나 값 조건이 달라지면 해시 테이블·스킵리스트 같은 표현으로 바뀔 수 있다. 내부 표현의 구체적인 임계값은 버전과 설정 영향을 받는다. 외부 명령의 의미와 성능 특성을 우선 이해하고, 메모리 조사에는 `OBJECT ENCODING`을 관찰용으로만 이용한다.

정렬 범위가 중요한 ZSet은 평균적으로 빠른 검색을 제공하는 skiplist와 멤버 조회용 구조를 함께 활용한다. 디스크 데이터베이스 인덱스의 B+Tree와 목적이 다르다. 특정 자료 구조를 암기하는 것보다 응용 요구(멤버 유일성, 점수 정렬, 범위 조회)에 맞춰 자료형을 고르는 일이 중요하다.

## 실습: 게임 순위표

```redis
ZADD lab:rank 1300 sora 920 min 1300 jun
ZREVRANGE lab:rank 0 -1 WITHSCORES
ZREVRANK lab:rank sora
ZINCRBY lab:rank 80 min
ZRANGEBYSCORE lab:rank 1000 1400 WITHSCORES
```

1. 점수가 같은 `sora`, `jun`의 순서를 관찰한다.
2. `min`을 80점 올린 후 순위가 어떻게 바뀌는지 확인한다.
3. 1000~1400점 구간 조회와 상위 2명 조회가 서로 다른 기준임을 설명한다.

## 연습 문제

1. `A={a,b,c}`, `B={b,c,d}`일 때 교집합, 합집합, `A-B`를 적어라.
2. 중복 방문을 한 번만 세는 Set 명령 조합을 적어라.
3. ZSet에서 `ZRANGE rank 0 4`의 `0`, `4`는 무엇을 뜻하는가?
4. 같은 score의 순위가 동점 규칙을 따르지 않을 수 있는 이유는?
5. 좋아요 점수×2와 조회수 점수×0.1을 합산해 합집합을 저장하는 명령을 구성하라.

### 답

1. `{b,c}`, `{a,b,c,d}`, `{a}`.
2. `SADD daily:uv <visitor-id>`를 실행하고 `SCARD daily:uv`로 확인한다.
3. 오름차순 정렬에서 0부터 시작하는 순위 인덱스 구간이다.
4. 같은 점수에서는 정방향이면 멤버의 사전식 순서, 역방향이면 반대 순서가 적용된다. 도착 순서 같은 제품 규칙에는 추가 데이터가 필요하다.
5. `ZUNIONSTORE hot 2 likes views WEIGHTS 2 0.1 AGGREGATE SUM`.

## 용어집

- **멤버(member)**: Set 또는 ZSet 안의 원소.
- **기수(cardinality)**: 집합의 고유 원소 개수.
- **UV**: 일정 기간 방문한 고유 방문자 수.
- **score**: ZSet 멤버를 정렬하는 수치.
- **스킵리스트**: 계층 링크로 정렬된 원소를 빠르게 탐색하는 구조.
- **가중 합산**: 입력 점수마다 계수를 곱한 뒤 합치는 집계.

## 원문 근거

- X-Plore 자원 414: [Redis#7 Set 명령, 집합 연산과 활용](https://lvynote.blog.csdn.net/article/details/144069194)
- X-Plore 자원 413: [Redis#8 ZSet 명령, 순위와 점수 범위](https://lvynote.blog.csdn.net/article/details/144114125)
