---
title: "STL 반복자 범위: [begin, end)와 end 센티널"
description: "표준 알고리즘이 왼쪽 닫힘·오른쪽 열림 범위를 쓰는 이유와 begin/end 경계 사용법을 익힌다."
stage: cpp-half-open-ranges
order: 75
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["146260528"]
---

# STL 반복자 범위: [begin, end)와 end 센티널

STL 알고리즘 대부분은 `[first, last)` 범위, 즉 시작 위치는 포함하고 끝 위치는 포함하지 않는 범위를 받는다. `end()`는 마지막 원소가 아니라 마지막 원소 바로 다음 위치를 나타내는 센티널이다. 이 규칙을 익히면 빈 범위, 부분 범위와 반복 종료 조건을 같은 방식으로 다룰 수 있다.

## 학습 목표

- `[begin, end)`에서 포함되는 원소를 계산한다.
- `end()`를 역참조하면 안 되는 이유를 설명한다.
- 정렬·역순·반복에서 범위 경계를 맞춘다.
- `swap`이 원소 하나씩 복사하는 작업과 다른 점을 안다.

## 1. 왼쪽 포함, 오른쪽 제외

```cpp
std::vector<int> values{5, 3, 7, 1};
std::sort(values.begin(), values.begin() + 2);
```

`begin()`은 인덱스 0, `begin()+2`는 인덱스 2에 해당하는 위치를 가리킨다. 알고리즘은 인덱스 0과 1만 정렬하고 인덱스 2는 범위에서 제외한다. 랜덤 액세스 가능한 `vector`라서 `begin()+2`가 가능하다.

범위 길이는 `last - first`로 구할 수 있는 반복자에서는 차이로 계산된다. 원소가 하나도 없는 범위는 `first == last`다. 같은 경계 규칙으로 전체 컨테이너를 `begin(), end()`에 전달한다.

## 2. end는 역참조하지 않는다

```cpp
for (auto it = values.begin(); it != values.end(); ++it) {
    std::cout << *it << ' ';
}
```

반복은 현재 위치가 `end()`와 같아지면 멈춘다. `end()` 자체는 유효한 원소를 가리키지 않으므로 `*values.end()`는 사용하면 안 된다. 역방향으로 마지막 원소를 확인할 때는 비어 있지 않음을 확인한 뒤 `std::prev(values.end())`를 사용하거나 `rbegin()`을 사용한다.

## 3. 전체 범위 연산

```cpp
std::sort(values.begin(), values.end());
std::reverse(values.begin(), values.end());
```

두 알고리즘은 모두 `[begin,end)` 규칙을 따른다. `vector::swap(other)`는 두 컨테이너의 내용을 교환하는 멤버 연산이다. 실제 구현의 세부 방식은 표준 라이브러리와 allocator 조건에 따르지만, 원소를 직접 하나씩 바꾸는 루프를 작성할 필요는 없다.

## 실습: 앞의 두 원소만 뒤집기

`{1,2,3,4}`에서 앞의 두 원소만 뒤집는다. 범위를 어떻게 전달할까?

### 풀이

```cpp
std::vector<int> v{1, 2, 3, 4};
std::reverse(v.begin(), v.begin() + 2);
// 결과: {2, 1, 3, 4}
```

두 번째 인자는 인덱스 2의 위치이므로 원소 0, 1만 포함한다.

## 확인 문제

1. `std::sort(v.begin(), v.begin()+3)`은 어떤 인덱스를 정렬하는가?
2. `v.end()`는 마지막 원소를 가리키는가?
3. 빈 범위는 어떤 관계로 표현되는가?

### 정답

1. 0, 1, 2 인덱스다.
2. 아니다. 마지막 원소 다음 위치다.
3. `first == last`다.

## 용어 정리

- **반열린 범위**: 시작은 포함하고 끝은 제외하는 `[first,last)` 범위.
- **end 센티널**: 마지막 원소 다음 위치를 표시하는 반복자.
- **역참조**: `*iterator`로 반복자가 가리키는 원소에 접근하는 연산.

## 출처

- [STL begin/end의 반개방 구간](https://lvynote.blog.csdn.net/article/details/146260528) — `[begin,end)`와 `end()` 위치 및 sort/reverse 예시를 직접 읽었다.
- 실습은 원문 개념으로 새로 작성했다.
