---
source_ids: [144122840]
publish: true
coverage_status: authored_from_read_bodies
title: "Redis 확장 자료형: Streams, 좌표, 근사 카운터와 비트"
description: "Redis 확장 자료형: Streams, 좌표, 근사 카운터와 비트의 개념과 예제를 익힌다."
stage: redis-advanced-types
order: 51
kind: 원문 기반 심화 교재
---
# Redis 확장 자료형: Streams, 좌표, 근사 카운터와 비트

## 학습 목표

기본 String/Hash/List/Set/ZSet이 해결하기 어려운 문제에 Redis의 특수 자료형을 적용한다. 각 자료형이 보존하는 정보와 버리는 정보를 비교하고, 업무 요구에 따라 정확한 Set, 메모리 절약형 HyperLogLog, Bitmap 중 어떤 선택이 맞는지 판단한다.

## 1. Stream: 이벤트 로그와 소비자 그룹

List 기반 `LPUSH + BRPOP`은 단순 큐를 만들 수 있지만, 꺼낸 항목을 즉시 제거한다. Stream은 이벤트를 ID가 붙은 로그 항목으로 추가하고, 범위를 읽으며, consumer group으로 소비 진행 상태를 추적할 수 있다. 따라서 이벤트를 잠시 보관하고 소비 실패를 확인·재처리하려는 경우에 List보다 적합하다.

```redis
XADD orders * order_id 501 status created
XADD orders * order_id 501 status paid
XRANGE orders - +
```

`*`는 Redis가 항목 ID를 생성하게 한다. 소비자 그룹을 만드는 대표 흐름은 다음과 같다.

```redis
XGROUP CREATE orders billing 0 MKSTREAM
XREADGROUP GROUP billing worker-1 COUNT 10 BLOCK 5000 STREAMS orders >
```

`>`는 아직 그룹에 전달되지 않은 새 항목을 요청한다. 처리에 성공한 메시지는 `XACK orders billing <id>`로 확인 응답하고, 처리 중 소비자가 사라진 항목은 pending 상태를 점검해 회수 정책을 정한다. Stream이 메시지 처리의 정확히 한 번 실행을 자동 보장하는 것은 아니다. 재전달 가능성에 대비해 업무 처리를 멱등하게 만들고, 보존 길이 제한·pending 적체·재시도·죽은 편지 큐 정책을 정한다.

## 2. Geospatial: 좌표와 거리 기반 조회

Geospatial 자료형은 경도·위도 좌표를 멤버에 연결해 저장하고, 특정 좌표 주변의 장소를 찾는 데 쓴다.

```redis
GEOADD stores 126.9780 37.5665 seoul-center
GEOADD stores 127.0276 37.4979 gangnam
GEOSEARCH stores FROMLONLAT 126.9780 37.5665 BYRADIUS 5 km WITHDIST
```

좌표 기반 후보 검색은 편리하지만, 실제 위치 서비스에서 좌표 정밀도, 거리 계산 기준, 오래된 좌표, 사용자 동의와 위치정보 보관 기간을 함께 설계해야 한다. 주소나 영업시간 같은 상점의 원본 정보를 통째로 Geospatial에 넣는 대신 좌표 검색 결과를 다른 키와 연결할 수 있다.

## 3. HyperLogLog: 정확한 목록 대신 고유 수의 근삿값

Set은 중복 제거와 정확한 멤버 목록을 제공하지만, 멤버 수에 비례해 메모리를 사용한다. HyperLogLog는 각 원소의 특징을 요약해 고유 원소 개수를 작게 추정한다. 본문에서는 최대 약 12KB와 표준 오차 약 0.81%를 설명한다. 실제 수치·동작은 Redis 버전과 구현 기준을 함께 확인한다.

```redis
PFADD uv:today user-1 user-2 user-1
PFCOUNT uv:today
```

HyperLogLog는 누가 방문했는지 열거하거나 한 사용자의 상세 행동을 복원할 수 없다. 결과는 추정값이므로 청구·정산·권한처럼 정확성이 필요한 데이터에는 쓰지 않는다. 서로 다른 기간의 추정 집합을 합칠 때는 `PFMERGE`를 사용할 수 있다.

## 4. Bitmap: 정수 인덱스별 참/거짓 기록

Bitmap은 String의 바이트를 비트 단위로 다루는 패턴이다. 숫자 ID를 위치로 정할 수 있는 문제(예: 날짜별 사용자 활동 여부)에 메모리를 아끼는 데 쓸 수 있다.

```redis
SETBIT active:2026-12-07 42 1
GETBIT active:2026-12-07 42
BITCOUNT active:2026-12-07
```

비트 인덱스 42는 사용자 ID 42가 활동했음을 표시하는 모델이다. 다만 ID 공간이 아주 넓고 희소하면 가장 큰 인덱스까지의 바이트 공간이 필요해 낭비가 커질 수 있다. 짧은 사용자 문자열을 직접 비트맵에 담는 것이 아니라, 충돌·재사용이 없도록 정수 인덱스 체계를 설계해야 한다.

## 5. Bitfield: 비트 구간을 정수 필드처럼 읽고 쓰기

Bitfield는 String 내부의 비트 범위를 부호 있는/없는 정수 필드처럼 취급한다. 여러 작은 숫자를 고정 비트 폭으로 포장해 공간을 줄일 수 있지만, 필드 배치·부호·범위 넘침 규칙을 알아야 한다.

```redis
BITFIELD sensor:42 SET u8 0 21 SET u16 8 1500
BITFIELD sensor:42 GET u8 0 GET u16 8
BITFIELD sensor:42 OVERFLOW SAT INCRBY u8 0 1
```

위 예제는 첫 8비트와 다음 16비트를 각각 정수 필드로 사용한다. 필드 오프셋·폭을 바꾸면 데이터 해석이 깨지므로 포맷 버전을 관리한다. 오버플로 정책은 `WRAP`, `SAT`, `FAIL` 중 요구에 맞게 고르고, 비트 배치가 복잡해지면 Hash처럼 명시적인 필드 표현이 더 안전할 수 있다.

## 6. 자료형 선택표

| 요구 | 우선 검토 | 핵심 제한 |
| --- | --- | --- |
| 고유 멤버를 열거하고 정확히 세기 | Set | 멤버 수에 따라 메모리 증가 |
| 정확한 방문자 ID 목록은 필요 없고 총 고유 수만 알기 | HyperLogLog | 추정 오차, 원소 복원 불가 |
| 조밀한 정수 ID의 출석/활동 여부 | Bitmap | 큰 인덱스·희소 ID의 공간 낭비 |
| 이벤트 보관, 그룹 소비, 미확인 항목 추적 | Stream | pending·재시도·보존 정책 필요 |
| 좌표 반경 검색 | Geospatial | 위치 데이터의 정밀도·민감도 정책 |
| 작은 정수 필드를 비트 단위로 포장 | Bitfield | 포맷과 오버플로 관리가 복잡함 |

## 실습

### A. Set과 HyperLogLog 차이

```redis
SADD lab:uv:set u1 u2 u1
PFADD lab:uv:hll u1 u2 u1
SCARD lab:uv:set
PFCOUNT lab:uv:hll
```

두 결과가 모두 2로 보일 수 있어도 Set은 멤버를 열거할 수 있고 HyperLogLog는 추정 카운트만 제공한다. 많은 값을 넣어 오차와 메모리 사용 차이를 관찰한다.

### B. Stream 이벤트 처리 흐름

1. `XADD lab:events * type signup user 42`로 이벤트를 추가한다.
2. `XGROUP CREATE lab:events analytics 0 MKSTREAM`으로 그룹을 준비한다.
3. `XREADGROUP GROUP analytics worker-a COUNT 5 BLOCK 1000 STREAMS lab:events >`로 새 항목을 받는다.
4. 소비자가 처리했다고 가정한 항목의 ID를 확인하고 `XACK`으로 확인 응답한다.
5. 처리 전/후 `XPENDING`을 확인해 pending 상태의 의미를 설명한다.

### C. Bitmap 인덱스 설계

사용자 ID를 42와 90으로 정해 `SETBIT`, `GETBIT`, `BITCOUNT`를 실행한다. 10억에 가까운 ID가 들어오면 Bitmap의 메모리 요구가 어떻게 커지는지 바이트 단위로 계산하고, 희소 ID에는 다른 자료형을 선택할지 토론한다.

## 연습 문제

1. 중복 제거한 정확한 ID 목록이 필요할 때 HyperLogLog를 쓰면 안 되는 이유는?
2. 하루 고유 방문자 수의 대략적인 추정만 필요하다. 어떤 자료형과 명령을 택할까?
3. Stream 소비자가 메시지를 가져간 뒤 확인 응답 전에 죽었다. 어떤 상태를 확인하며 어떤 재처리가 필요한가?
4. Bitmap에서 사용자 ID를 비트 번호로 직접 쓰기 전에 확인할 공간 문제는 무엇인가?
5. Geospatial 인덱스가 상점 주소 전체를 대체하지 못하는 이유는?

### 답

1. HyperLogLog는 개별 원소를 저장·열거하지 않고 고유 수만 추정한다.
2. HyperLogLog와 `PFADD`/`PFCOUNT`를 선택하되, 오차 허용 여부를 확인한다.
3. 해당 메시지가 pending에 남을 수 있다. pending 상태·소비자 생존·idle 시간 기준을 살핀 뒤 회수 및 중복 안전 처리를 한다.
4. 큰 ID는 높은 인덱스까지 공간을 확장하고, 희소한 ID 집합은 낭비가 심해질 수 있다.
5. Geospatial은 좌표 기반 검색 구조이지 주소·영업시간 같은 전체 도메인 레코드 저장 모델은 아니다.

## 용어집

- **이벤트 로그**: 시간 흐름에 따라 추가되는 사건 기록.
- **consumer group**: Stream 항목을 여러 소비자가 나눠 처리하도록 관리하는 단위.
- **pending**: 전달됐지만 아직 확인 응답이 오지 않은 Stream 항목 상태.
- **근사 카운트**: 작은 메모리로 정확한 수 대신 오차가 있는 고유 개수를 계산하는 방식.
- **비트맵**: 각 비트가 한 상태를 나타내는 조밀한 비트 배열.
- **희소 데이터**: 가능한 인덱스 공간에 비해 실제 값이 드문 데이터.

## 원문 근거

- X-Plore 자원 412: [Redis#9 Stream·Geospatial·HyperLogLog·Bitmap·Bitfield](https://lvynote.blog.csdn.net/article/details/144122840)
