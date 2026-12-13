---
title: "C++ 연관 컨테이너와 경계 안전성: map, set, hash"
description: "map·unordered_map·set·unordered_set의 선택 기준, 중복 제거, find와 인덱스 오류 방지를 정리한다."
stage: cpp-containers-hash-safety
order: 76
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["145951166", "146002207"]
---

# C++ 연관 컨테이너와 경계 안전성: map, set, hash

연관 컨테이너는 키를 기준으로 데이터를 찾는다. `map`과 `set`은 정렬을 유지하고, `unordered_map`과 `unordered_set`은 해시 테이블을 사용한다. 선택 기준은 평균 속도 하나가 아니라 정렬·범위 질의·중복 처리·최악 조건과 키 타입 지원을 함께 봐야 한다.

## 학습 목표

- `map`과 `unordered_map`의 순서와 복잡도 차이를 설명한다.
- `set`/`unordered_set`으로 중복 제거를 구현한다.
- `find`, `count`, `operator[]`를 용도에 맞게 쓴다.
- 컨테이너 크기 경계와 해제 후 포인터 사용을 방지한다.
- AddressSanitizer를 디버깅 도구로 활용한다.

## 1. map, unordered_map, set

| 컨테이너 | 키 순서 | 일반적인 탐색 비용 | 주요 선택 이유 |
| --- | --- | --- | --- |
| `std::map` | 정렬됨 | O(log n) | 순서 순회와 경계 탐색 |
| `std::unordered_map` | 순서 없음 | 평균 O(1), 최악 O(n) | 평균 빠른 키 조회 |
| `std::set` | 정렬됨 | O(log n) | 정렬된 고유 키 집합 |
| `std::unordered_set` | 순서 없음 | 평균 O(1), 최악 O(n) | 고유 키 포함 여부와 중복 제거 |

`unordered_*` 성능은 해시 품질과 부하율에 영향을 받고 순회 순서는 보장되지 않는다. 정렬 출력이나 범위 질의가 필요하면 `map`/`set`이 직접적이다.

`unordered_map[key]`는 키가 없으면 기본값으로 새 항목을 삽입한다. 조회만 하려면 `find` 또는 C++20의 `contains`를 사용한다.

```cpp
if (auto it = counts.find("apple"); it != counts.end()) {
    std::cout << it->second;
}
```

`find`는 반복자를 반환해 값도 접근할 수 있다. `count`는 존재 여부 개수를 반환한다. 고유 키 컨테이너라면 0 또는 1이다.

## 2. 해시 집합으로 중복 제거

```cpp
#include <unordered_set>
#include <vector>

std::vector<int> uniqueInInputOrder(const std::vector<int>& input) {
    std::unordered_set<int> seen;
    std::vector<int> result;
    for (int value : input) {
        if (seen.insert(value).second) result.push_back(value);
    }
    return result;
}
```

집합 자체를 순회하면 원래 입력 순서는 유지되지 않는다. 입력 순서대로 중복을 제거하고 싶으면 위처럼 집합은 포함 여부에 쓰고 결과는 벡터에 따로 쌓는다. 임의의 문자열에 대한 해시값만 저장해 중복을 판단하면 해시 충돌로 서로 다른 값을 같다고 오인할 수 있으므로 실제 키를 저장하거나 충돌 검증을 포함한다.

## 3. 문자열과 범위 순회

문자열은 문자 요소의 범위이므로 문자를 벡터로 복사하지 않고 바로 순회할 수 있다.

```cpp
std::string text = "study";
for (char ch : text) {
    // ch는 문자 값 복사
}
```

UTF-8을 저장한 `std::string`에서는 `char`가 유니코드 글자 단위가 아니라 바이트일 수 있다. 일반 ASCII 연습에는 위 방식이 편하지만 사용자 표시 문자열 처리에서는 문자 인코딩을 확인한다.

## 4. heap-buffer-overflow 방지

벡터 유효 인덱스는 `[0, size())`다. `i <= v.size()` 조건은 마지막에 `v[v.size()]`에 접근할 수 있어 잘못이다.

```cpp
for (std::size_t i = 0; i < values.size(); ++i) {
    use(values[i]);
}
```

수동 메모리를 다룰 때는 할당한 원소 수와 반복 상한을 비교하고, `free`나 `delete` 이후 별칭 포인터도 사용하지 않도록 한다. `vector::at()`은 범위 밖 접근을 예외로 보고해 디버깅에 도움이 된다. AddressSanitizer는 힙 범위 초과와 use-after-free 같은 오류를 런타임에서 발견하는 도구다.

## 실습: 안전한 주파수 집계

문자열에서 문자별 빈도를 계산하고 존재하지 않는 문자를 조회해도 새 항목이 생기지 않도록 작성한다.

### 풀이

```cpp
std::unordered_map<char, std::size_t> frequency;
for (unsigned char ch : text) ++frequency[static_cast<char>(ch)];

auto it = frequency.find('x');
if (it != frequency.end()) {
    std::cout << it->second;
}
```

집계에는 `operator[]`를 사용해 기본 카운트를 생성해도 괜찮지만, 조회는 `find`로 한다. 비 ASCII UTF-8 문자를 문자 단위로 세려면 이 예제만으로 충분하지 않다.

## 확인 문제

1. 키 순서에 따라 출력해야 한다면 어느 컨테이너가 더 자연스러운가?
2. `unordered_map[key]`의 잠재적 부작용은 무엇인가?
3. `i <= vector.size()`가 위험한 이유는 무엇인가?
4. 해시값만 저장해 서로 다른 두 원문을 구분할 때 생길 수 있는 문제는?

### 정답

1. `std::map`이다.
2. 키가 없으면 기본값 항목을 삽입한다.
3. 인덱스 `size()`는 유효 범위 밖이다.
4. 해시 충돌 시 다른 원문을 같은 것으로 판단할 수 있다.

## 용어 정리

- **연관 컨테이너**: 키를 이용해 원소를 찾는 표준 컨테이너 계열.
- **부하율**: 해시 테이블의 원소 수와 버킷 수의 비율.
- **중복 제거**: 이미 등장한 키를 다시 결과에 넣지 않는 처리.
- **heap-buffer-overflow**: 동적 버퍼의 할당 경계를 넘어서 읽거나 쓰는 오류.
- **AddressSanitizer**: 메모리 오류를 실행 시점에 탐지하는 도구.

## 출처

- [set, map, unordered_map 비교](https://lvynote.blog.csdn.net/article/details/145951166) — 연관 컨테이너의 구현 차이와 선택 기준을 직접 읽었다.
- [hash 去重, find/count와 heap-buffer-overflow 사례](https://lvynote.blog.csdn.net/article/details/146002207) — 중복 제거, 문자열 순회와 경계 오류 및 sanitizer 설명을 직접 읽었다.
- 코드와 안정성 설명은 원문 예제를 검토해 학습용으로 다시 작성했다.
