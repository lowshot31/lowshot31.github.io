---
title: "C++ 상태 키와 순위 자료 구조: pair 해시와 GNU PBDS"
description: "복합 상태를 unordered_map 키로 쓰는 방법과 표준 컨테이너·GNU PBDS의 선택 기준을 익힌다."
stage: cpp-pbds-hash-state
order: 71
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["151825957", "150500868"]
---

# C++ 상태 키와 순위 자료 구조: pair 해시와 GNU PBDS

그래프 탐색이나 동적 계획법에서는 여러 값으로 이루어진 상태를 방문 집합이나 메모이제이션 테이블의 키로 저장한다. `std::pair<int,int>`는 `std::map`의 키로 쓰기 쉽지만, `std::unordered_map`에서는 해시 가능해야 하므로 표준 구현에서 직접 해시 함수를 제공하지 않는 조합을 사용할 경우 별도의 해시 정책이 필요하다. 또 순위 질의가 필요한 경우 표준 `set`과 GNU 전용 PBDS의 기능·이식성 차이를 고려한다.

## 학습 목표

- 정렬 기반 `map`과 해시 기반 `unordered_map`의 요구 조건을 구별한다.
- 복합 상태 타입을 해시하는 방법을 구현한다.
- 직접 인코딩할 때 충돌 없는 범위 조건을 확인한다.
- PBDS의 순위 질의 기능과 비표준성의 비용을 설명한다.

## 1. pair 상태를 저장하기

물통 두 개에 든 물의 양 `(a,b)`처럼 상태가 두 값으로 구성된 탐색은 다음 형태의 키가 편리하다.

```cpp
using State = std::pair<int, int>;
std::map<State, bool> visited; // pair의 사전식 순서를 이용
```

`map`은 키 비교로 균형 트리를 유지한다. `unordered_map`은 키의 동등 비교와 해시 함수가 필요하다. 직접 해시 정책을 전달할 수 있다.

```cpp
#include <cstddef>
#include <functional>
#include <utility>

struct StateHash {
    std::size_t operator()(const std::pair<int, int>& state) const noexcept {
        const auto h1 = std::hash<int>{}(state.first);
        const auto h2 = std::hash<int>{}(state.second);
        // 해시 충돌은 가능하며 unordered_map이 equality로 구분한다.
        return h1 ^ (h2 + std::size_t{0x9e3779b9} + (h1 << 6) + (h1 >> 2));
    }
};
```

해시 값은 고유 ID가 아니다. 서로 다른 상태가 같은 해시를 만들 수 있으며, `unordered_map`은 `operator==`로 실제 키를 판별한다. 직접 `a << 32 | b`로 결합하는 방식은 정수 폭, 부호, 값 범위를 엄격히 보장할 때만 사용해야 한다.

## 2. 표준 map과 unordered_map 선택

- `std::map`: 키의 정렬 순서가 필요하거나 해시를 설계하고 싶지 않을 때. 로그 시간 조회·삽입.
- `std::unordered_map`: 평균 상수 시간 조회가 중요하고, 키에 대한 안정적인 해시 정책을 제공할 때.

작은 탐색 상태 공간이라면 `map`이 단순하고 디버깅하기 쉬울 수 있다. 성능을 이유로 바꾸기 전 상태 수와 실제 병목을 측정한다. DFS 메모이제이션에서는 방문 상태를 완료 전에 표시해야 순환 재진입을 막는지 여부도 문제 정의에 맞춰 판단한다.

## 3. GNU PBDS와 순위 질의

GNU PBDS의 `tree`는 정책 기반 자료 구조 확장으로, 정렬 집합에 원소의 순위와 k번째 원소 질의를 추가할 수 있다.

```cpp
#include <ext/pb_ds/assoc_container.hpp>
#include <ext/pb_ds/tree_policy.hpp>

using ordered_set = __gnu_pbds::tree<
    int, __gnu_pbds::null_type, std::less<int>,
    __gnu_pbds::rb_tree_tag,
    __gnu_pbds::tree_order_statistics_node_update>;

int main() {
    ordered_set values;
    for (int value : {1, 3, 4, 7}) {
        values.insert(value);
    }
    auto rank = values.order_of_key(4); // 4보다 작은 값의 개수: 2
    auto it = values.find_by_order(2); // 0 기반 세 번째 원소: 4
}
```

PBDS는 GNU libstdc++ 확장이지 C++ 표준 라이브러리 기능이 아니다. MSVC나 다른 표준 라이브러리에서 바로 사용할 수 없을 수 있으므로 이식 가능한 제품 코드에서는 표준 컨테이너나 별도 순서 통계 트리를 검토한다. 중복을 허용하려면 값과 고유 식별자를 함께 저장하는 식으로 중복 원소를 구별해야 한다.

## 실습: 방문 상태 기록

상태 `(x,y)`가 이전에 방문했는지 기록한다. GNU 확장에 의존하지 않는 버전과 평균 조회 속도를 고려한 해시 버전을 비교한다.

### 풀이

```cpp
std::map<std::pair<int,int>, bool> orderedVisited;
std::unordered_map<std::pair<int,int>, bool, StateHash> fastVisited;

orderedVisited[{2, 5}] = true;
fastVisited[{2, 5}] = true;
```

한 문제에 하나만 선택해 사용한다. `map`은 표준이며 순서가 유지되고, `unordered_map`은 해시를 제공해야 하며 순서가 보장되지 않는다.

## 확인 문제

1. `unordered_map`에서 해시 값이 같으면 키가 같은 것으로 처리되는가?
2. PBDS는 모든 C++ 컴파일러에서 쓸 수 있는 표준 기능인가?
3. `find_by_order(0)`은 몇 번째 원소를 반환하는가?

### 정답

1. 아니다. 해시는 버킷 탐색에 사용되고 동등 비교로 키를 구분한다.
2. 아니다. GNU libstdc++의 비표준 확장이다.
3. 가장 작은 원소, 즉 0 기반 첫 번째 원소를 반환한다.

## 용어 정리

- **복합 키**: 여러 필드로 한 레코드나 상태를 식별하는 키.
- **해시 함수**: 키를 버킷 인덱스에 대응시키는 함수.
- **충돌**: 서로 다른 키가 같은 해시 값을 만드는 상황.
- **순서 통계 트리**: 키 정렬 순위를 유지하며 순위/인덱스 질의를 지원하는 트리.
- **PBDS**: GNU C++ 표준 라이브러리가 제공하는 정책 기반 확장 자료 구조.

## 출처

- [PBDS와 STL 비교](https://lvynote.blog.csdn.net/article/details/151825957) — ordered set, 순위·k번째 질의 및 GNU 확장의 이식성 주의를 직접 읽었다.
- [pair 상태의 unordered_map 해시](https://lvynote.blog.csdn.net/article/details/150500868) — pair 키로 인한 컴파일 문제와 사용자 해시·map·정수 인코딩 대안을 직접 읽었다.
- 해시 결합 코드는 학습용으로 새로 작성했다.
