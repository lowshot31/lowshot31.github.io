---
title: "C++ 알고리즘 선택법: 반복자, nth_element와 수치 경계"
description: "반복자 범주가 알고리즘 복잡도에 미치는 영향과 nth_element·clamp·numeric_limits 활용을 학습한다."
stage: cpp-order-statistics-iterators-numeric
order: 67
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["154803137", "153273803", "153527146"]
---

# C++ 알고리즘 선택법: 반복자, nth_element와 수치 경계

표준 알고리즘을 효과적으로 쓰려면 함수 이름뿐 아니라 입력 반복자의 능력과 요구 복잡도를 확인해야 한다. 정렬된 범위에서 경계 원소를 찾을 때도 컨테이너 멤버 함수와 전역 알고리즘의 차이를 알아야 한다. 전체 정렬이 필요 없으면 `nth_element`처럼 필요한 위치만 확정하는 도구가 더 적합할 수 있다.

## 학습 목표

- 단방향·양방향·랜덤 액세스 반복자의 차이를 안다.
- `std::upper_bound`와 컨테이너 멤버 `upper_bound`의 복잡도 차이를 이해한다.
- `std::nth_element`로 k번째 순서 통계량을 찾는다.
- `std::clamp`와 `std::numeric_limits`로 범위를 표현한다.

## 1. 반복자 범주와 실제 복잡도

반복자는 컨테이너 원소를 가리키는 추상 인터페이스이며, 지원하는 연산에 따라 범주가 다르다.

- **Forward iterator**: 앞으로 `++` 이동.
- **Bidirectional iterator**: `++`, `--` 이동.
- **Random access iterator**: 임의 위치로 산술 이동하고 거리 계산을 상수 시간에 수행.

`list`, `set`, `multiset` 반복자는 양방향이라 `it + n`처럼 임의 점프할 수 없다. 전역 `std::upper_bound(first, last, value)`는 이진 탐색 비교 횟수를 줄여도 반복자를 중간으로 이동하는 비용 때문에 양방향 범위에서 이동 총량은 선형일 수 있다. `set`/`multiset`의 멤버 `upper_bound(value)`는 트리 구조를 활용해 로그 시간 탐색을 제공한다.

```cpp
auto it1 = values.upper_bound(key); // set/multiset의 멤버 함수
auto it2 = std::upper_bound(vec.begin(), vec.end(), key); // 정렬 vector 등
```

항상 컨테이너 타입과 반복자 범주를 확인한다. `upper_bound`는 정렬 조건을 만족하는 범위에서 `value`보다 큰 첫 원소 위치를 찾는다.

## 2. 전체 정렬 대신 nth_element

`std::nth_element(first, nth, last)`는 지정 위치의 원소가 전체 정렬을 했을 때의 같은 위치 원소가 되도록 재배열한다. 그 앞 원소들은 해당 위치 원소보다 크지 않고, 뒤 원소들은 작지 않다는 분할 조건이 성립하지만, 앞·뒤 구간 각각은 정렬되지 않는다.

```cpp
#include <algorithm>
#include <vector>

int kthLargest(std::vector<int> values, std::size_t k) {
    if (k == 0 || k > values.size()) throw std::out_of_range("k");
    const auto index = values.size() - k;
    std::nth_element(values.begin(), values.begin() + index, values.end());
    return values[index];
}
```

0부터 시작하는 오름차순 인덱스 `n-k`가 k번째 큰 원소 위치다. 중복 원소도 순위에 포함하는 정의다. 전체 순서가 필요하면 `sort`를 사용하고, 한 위치의 값만 필요하면 선택 알고리즘을 고려한다. 일반적인 평균 실행 시간은 선형이지만, 표준은 특정 최악 성능을 `sort`와 같은 방식으로 보장하지 않으므로 요구 조건에 맞춰 선택한다.

## 3. 값의 범위 제한과 numeric_limits

C++17의 `std::clamp(value, low, high)`는 값이 경계를 벗어나면 경계로 제한한다. `<algorithm>`에 있으며 `low <= high`가 전제 조건이다. 반환값은 입력 또는 경계에 대한 참조이므로 임시 값으로 호출할 때 결과 참조를 저장하지 않도록 조심한다.

```cpp
#include <algorithm>
#include <limits>

int normalize(int value) {
    return std::clamp(value, 0, 100);
}

static_assert(std::numeric_limits<int>::max() >= 100);
```

정수·부동소수점 타입의 최댓값과 정밀도는 `<limits>`의 `std::numeric_limits<T>`에서 얻는다. `min()`은 부호 있는 부동소수점에서 가장 작은 양의 정규화 값이고, 가장 작은 음수 값은 `lowest()`다. 정수의 경우 `min()`은 최소 표현 값이다. `MAX_INT` 같은 매크로보다 타입을 명시하는 `numeric_limits`가 안전하다.

## 실습: 백분위 점수 정규화

외부 입력 점수를 0~100으로 제한한 뒤, 여러 점수 중 세 번째로 높은 값을 찾는다.

### 풀이

```cpp
std::vector<int> scores{120, 70, -3, 99, 80};
for (int& score : scores) score = std::clamp(score, 0, 100);
int third = kthLargest(scores, 3); // 값은 80
```

입력 범위를 제한하는 목적이 실제 데이터 검증인지 단순 표시 보정인지 먼저 구분한다. 잘못된 입력을 조용히 경계값으로 바꾸면 오류를 감출 수 있으므로 도메인 정책을 따라야 한다.

## 확인 문제

1. `multiset`에서 `std::upper_bound` 대신 멤버 함수를 쓰는 실용적인 이유는 무엇인가?
2. `nth_element` 호출 뒤 전체 구간이 정렬되어 있는가?
3. 내림차순으로 k번째 큰 값을 구할 때 nth 위치 인덱스는 무엇인가?
4. 부동소수점 타입에서 가장 작은 음수 유한값을 얻는 멤버 함수는 무엇인가?

### 정답

1. 양방향 반복자 범위를 전역 이진 탐색에 주면 반복자 이동이 선형이 될 수 있지만 멤버 함수는 내부 트리 탐색을 이용하기 때문이다.
2. 아니다. nth 위치가 확정되고 양쪽의 대소 관계만 보장된다.
3. 비교자가 내림차순이면 0부터 센 인덱스 `k - 1`이다. `1 <= k <= n`을 확인한다. 오름차순 비교에서 같은 순위를 찾는 경우에는 `n - k`다.
4. `std::numeric_limits<T>::lowest()`다.

## 용어 정리

- **반복자 범주**: 반복자가 지원하는 이동과 접근 능력의 분류.
- **순서 통계량**: 정렬했을 때 특정 순위에 놓이는 값.
- **부분 정렬**: 전체 정렬 없이 선택 위치의 원소와 분할 조건을 정하는 것.
- **numeric_limits**: 수치 타입의 범위와 속성을 제공하는 템플릿.

## 출처

- [upper_bound와 반복자 사례](https://lvynote.blog.csdn.net/article/details/154803137) — multiset에서 반복자 범주와 탐색 비용을 설명한 부분을 직접 읽었다.
- [C++20 nth_element 사례](https://lvynote.blog.csdn.net/article/details/153273803) — 부분 선택과 k번째 큰 값의 위치 논리를 직접 읽었다.
- [clamp와 numeric_limits](https://lvynote.blog.csdn.net/article/details/153527146) — 경계 제한, 수치 타입 경계 내용을 직접 읽었다.
- 본문 구현은 표준 라이브러리 동작을 토대로 새로 작성했다.
