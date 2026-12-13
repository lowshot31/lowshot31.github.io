---
source_ids: [144000628, 143994667]
publish: true
coverage_status: authored_from_read_bodies
title: "Redis 시작하기: 문자열 명령과 운영 감각"
description: "Redis 시작하기: 문자열 명령과 운영 감각의 개념과 예제를 익힌다."
stage: redis-string-basics
order: 57
kind: 원문 기반 심화 교재
---
# Redis 시작하기: 문자열 명령과 운영 감각

## 학습 목표

Redis에서 가장 단순하면서도 활용 범위가 넓은 String을 다룬다. 문자열 명령, 만료 시간, 원자적 카운터, 캐시·세션·인증 코드의 기본 설계를 익히고, 키 공간과 단일 명령의 실행 비용을 함께 고려한다.

## 1. String은 텍스트만 저장하는 타입이 아니다

Redis 키 이름은 문자열이다. 값은 String, Hash, List, Set, Sorted Set, Stream 등 Redis가 제공하는 자료 구조 중 하나가 된다. 여기서 String 값은 UTF-8 문장만을 뜻하지 않는다. Redis String은 바이트열로 취급하므로 숫자 문자열, JSON, XML, 이미지 등 바이너리 데이터도 저장할 수 있다. 다만 개별 String은 최대 512 MiB까지 가능하다는 사실과 실제 운영상 적정 크기는 별개다. 큰 값을 자주 보내면 네트워크 전송과 메모리 사용량, 단일 명령 점유 시간이 함께 커진다.

문자 인덱스가 아니라 바이트 오프셋을 쓰는 명령도 주의해야 한다. 한글은 UTF-8에서 여러 바이트를 차지하므로 `GETRANGE`로 중간을 잘라 읽으면 문자가 깨질 수 있다. 사용자에게 보여 줄 텍스트 조각은 애플리케이션에서 유니코드 문자 경계를 고려해 자른다.

## 2. 기본 명령과 만료 시간

```redis
SET user:42:name "민지"
GET user:42:name
MSET feature:a on feature:b off
MGET feature:a feature:b
```

`MSET`·`MGET`은 같은 명령에 여러 키를 묶어 왕복 횟수를 줄인다. 단, 키를 무한정 묶으면 한 명령이 오래 걸릴 수 있으므로 요청 크기를 제한하고 측정한다.

`SET`은 조건과 만료를 함께 지정할 수 있다.

```redis
SET session:abc123 "user=42" EX 1800
SET lock:invoice:9 "<new-random-token-per-acquisition>" NX EX 15
SET profile:42 "...json..." XX EX 3600
```

- `EX seconds`와 `PX milliseconds`는 TTL을 설정한다.
- `NX`는 키가 없을 때만 설정하고, `XX`는 키가 있을 때만 갱신한다.
- 단일 Redis 잠금 예제에서 토큰 자리에는 같은 작업자라도 매번 새로 생성한 값을 넣는다. 해제는 저장된 토큰과의 비교 및 삭제를 한 번의 원자적 연산으로 처리한다. Redis 8.4의 `DELEX key IFEQ token` 또는 이전 버전의 서버 측 Lua를 사용할 수 있다. 잠금 만료 뒤에도 이전 작업이 외부 시스템에 쓰지 않도록 별도의 보호가 필요하다. [Redis 잠금 문서](https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/)
- `XX` 갱신 시 TTL이 의도대로 보존되는지 명령 옵션을 확인한다. 캐시 갱신 경로에서 TTL이 사라지면 키가 영구 잔류할 수 있다.

TTL 점검:

```redis
EXPIRE session:abc123 1800
TTL session:abc123
PTTL session:abc123
```

`TTL`의 `-1`은 만료 시간이 없는 키, `-2`는 없는 키를 뜻한다. 만료 키 삭제는 주기적 샘플 검사와 키 접근 시 확인이 결합되는 방식이므로 TTL이 지난 순간 모든 메모리가 즉시 회수된다고 가정하지 않는다. 메모리 상한과 eviction 정책은 별도 설정·관찰 대상이다.

## 3. 숫자형 String과 카운터

```redis
SET video:77:views 0
INCR video:77:views
INCRBY video:77:views 5
DECRBY video:77:views 2
INCRBYFLOAT product:9:score 0.25
```

`INCR` 계열 명령은 Redis가 명령을 순서대로 처리하기 때문에 여러 클라이언트가 동시에 증가시켜도 각 증가가 원자적으로 반영된다. 이는 단일 카운터 명령의 성질이다. 카운터를 MySQL에 언제 동기화할지, 장애 때 최근 증가분을 잃어도 되는지, 중복 이벤트를 어떻게 제거할지는 별도의 데이터 설계 문제다.

그 외 문자열 조작:

```redis
APPEND notice:today " 점검 22:00"
GETRANGE greeting 0 4
SETRANGE buffer 4 "DATA"
STRLEN greeting
```

`STRLEN`은 바이트 길이를 돌려준다. `GETRANGE`와 `SETRANGE`의 오프셋도 바이트 단위다. 없는 키에 큰 오프셋부터 `SETRANGE`하면 그 앞 영역을 0 바이트로 채울 수 있으므로 입력을 검증한다.

## 4. 캐시 읽기 흐름

캐시는 원본 데이터의 대체 저장소가 아니라 재생성 가능한 복사본이다. 캐시 미스는 정상 흐름으로 취급한다.

```text
getUser(42):
  value = GET user:42
  if value exists:
      return decode(value)

  row = SELECT user WHERE id = 42
  if row does not exist:
      return NotFound

  SET user:42 encode(row) EX 900
  return row
```

키 이름을 `서비스:도메인:식별자`처럼 정하면 충돌과 운영 조회를 줄일 수 있다. 예: `shop:user:42`. 만료 시간을 모든 키에 똑같이 주면 인기 키가 동시에 만료될 수 있다. 실제 서비스에서는 제한된 무작위 편차를 더하는 방안을 고려한다. 잘못된 캐시 값, 동시 미스, 원본 DB 부하, 직렬화 실패, 삭제·갱신 시 일관성 정책도 함께 설계한다.

## 5. 세션과 인증 코드

여러 웹 서버가 같은 사용자를 처리한다면 각 서버의 메모리에 세션을 저장하는 방식은 요청이 다른 서버로 갈 때 상태를 잃을 수 있다. Redis를 공용 세션 저장소로 쓰면 각 서버가 같은 `session:<id>` 값을 읽는다. 세션 ID는 추측하기 어렵게 만들고 쿠키 보안 속성, 로그 노출, 만료·폐기 정책도 점검해야 한다.

실습용 값의 저장·조회 예:

```redis
SET otp:phone-hash 731204 EX 300
GET otp:phone-hash
```

이 명령 두 개는 인증 절차를 구현하지 않는다. 실제 인증에서는 제출값이 일치하면 해당 챌린지를 한 번의 원자적 연산으로 소비한다. 같은 코드가 동시에 제출되어도 한 요청만 성공하는지 검사한다. 불일치 시에는 성공으로 처리하거나 유효한 코드를 소비하지 않고 시도 횟수 정책을 적용한다. 만료, 재발급 제한, 검증 횟수 제한은 별도로 설계하고 코드와 개인정보는 로그에서 제외한다.

## 6. 전역 명령의 운영 위험

`EXISTS key1 key2`처럼 여러 키를 한 번에 확인하면 왕복을 줄일 수 있다. 반면 `KEYS *`는 키 전체를 검색하면서 Redis 명령 처리를 오래 점유할 수 있다. 운영 점검에는 `SCAN` 계열을 사용해 페이지 단위로 훑고, 반환 결과가 중복될 수 있음을 고려한다. `FLUSHALL`은 전체 DB의 데이터를 지우는 파괴적 명령이므로 운영 작업에서 접근을 제한한다.

`TYPE key`는 외부 자료 구조 타입을 알려 준다. `OBJECT ENCODING key`는 내부 표현을 관찰하는 진단 도구다. 내부 인코딩은 Redis 버전과 설정에 따라 달라질 수 있으므로 영구 API처럼 의존하지 않는다.

## 실습: 만료되는 조회 카운터

Redis CLI에서 실행한다.

```redis
SET lab:article:8:views 0 EX 60
INCR lab:article:8:views
INCRBY lab:article:8:views 3
GET lab:article:8:views
TTL lab:article:8:views
```

예상 결과는 카운터 `4`와 0–60 사이 TTL이다. 이후 `SET lab:article:8:views 10`을 실행해 TTL이 어떻게 변하는지 확인한다. 기본 `SET`으로 덮으면 만료가 제거된다. 다시 TTL이 필요한 키라면 `SET ... EX`를 사용한다.

## 연습 문제

1. 세션 값을 20분 뒤 만료되게 저장하고, 이미 같은 키가 존재할 때는 덮어쓰지 않는 명령을 작성하라.
2. 숫자형 String의 값을 한 번에 12 증가시키는 명령은?
3. Redis String의 길이와 범위 오프셋을 문자 수로 해석하면 왜 문제가 되는가?
4. 운영 중 `KEYS *`를 피해야 하는 이유와 대안을 설명하라.
5. `TTL`이 `-1`인 세션 키를 발견했다. 가능한 원인과 점검 지점을 두 가지 적어라.

### 정답 및 해설

1. `SET session:<id> <value> NX EX 1200`.
2. `INCRBY <key> 12`.
3. 명령이 바이트열 기준이기 때문이다. UTF-8 한글은 한 글자가 여러 바이트라 경계 중간을 자를 수 있다.
4. 많은 키를 한 명령으로 검색해 Redis의 단일 명령 처리 흐름을 막을 수 있다. `SCAN`으로 나누어 조사한다.
5. 저장·갱신 경로에서 만료 옵션이 빠졌거나, 기본 `SET`으로 덮으면서 TTL을 제거했는지 살핀다. 세션 생성과 갱신 코드를 함께 확인한다.

## 용어집

- **TTL**: 키가 만료되기까지 남은 시간.
- **캐시 미스**: 원하는 데이터가 캐시에 없어 원본을 조회하는 상태.
- **바이너리 안전**: 특정 문자열 인코딩을 가정하지 않고 바이트를 저장·반환하는 성질.
- **원자적 명령**: 다른 명령이 중간에 끼지 않는 하나의 처리 단위.
- **내부 인코딩**: 외부 명령으로 드러나는 자료 구조를 Redis가 메모리에 표현하는 방식.

## 원문 근거

이 장은 본문을 직접 확인한 다음 자료를 바탕으로 개념을 재구성하고, 실무에서 필요한 주의사항과 예제를 추가했다.

- X-Plore 자원 417: [Redis#4 String, 명령과 활용](https://lvynote.blog.csdn.net/article/details/144000628)
- X-Plore 자원 418: [Redis#3 일반 명령, 자료형, 내부 인코딩, 단일 스레드](https://lvynote.blog.csdn.net/article/details/143994667)
