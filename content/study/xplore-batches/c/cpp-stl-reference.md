---
source_ids: [146261031]
publish: true
coverage_status: authored_from_read_bodies
title: "C++ STL 빠른 참조: 컨테이너·알고리즘·입력"
description: "C++ STL 빠른 참조: 컨테이너·알고리즘·입력의 개념과 예제를 익힌다."
stage: cpp-stl-reference
order: 47
kind: 원문 기반 심화 교재
---
# C++ STL 빠른 참조: 컨테이너·알고리즘·입력

## 학습 목표

경쟁 프로그래밍과 작은 실험에서 자주 쓰이는 C++ 표준 라이브러리 요소를 묶어 연습한다. 헤더를 명시하고, 문자열·vector·stack·queue·unordered_map·set의 기본 선택과 `sort`의 비교 함수를 익힌다.

## 1. 필요한 헤더를 직접 포함하기

대회용 GCC 환경에서는 `#include <bits/stdc++.h>`를 자주 쓰지만 이는 C++ 표준 헤더가 아니라 특정 구현의 편의 헤더다. 이식 가능한 코드와 제품 코드는 실제로 쓰는 헤더를 포함한다.

```cpp
#include <algorithm>
#include <iostream>
#include <queue>
#include <set>
#include <stack>
#include <string>
#include <unordered_map>
#include <vector>
```

전역 `using namespace std;`는 짧은 풀이에는 편하지만 이름 충돌 가능성이 있다. 프로젝트 헤더에서는 `std::vector`처럼 범위를 명확히 쓰거나 필요한 이름만 선언한다.

## 2. 입력과 문자열

```cpp
int n;
std::string line;
std::cin >> n;          // 공백 전까지 하나의 토큰
std::getline(std::cin >> std::ws, line); // 앞 공백/개행을 넘기고 한 줄 읽기
```

`operator>>` 직후 `getline`을 바로 부르면 남아 있는 개행만 읽어 빈 줄이 될 수 있다. 위처럼 `std::ws`를 넣거나 개행을 별도로 처리한다. 입력 자료에 선행 공백이 의미가 있으면 `std::ws`가 공백을 제거하므로 적용하지 않는다.

```cpp
std::string s = "Hello";
s.push_back('!');
s.insert(s.begin() + 3, 'X');
s.erase(2, 3);      // 인덱스 2부터 길이 3 제거
std::string part = s.substr(0, 4);
```

문자 변환은 locale과 signed char 문제를 고려해야 한다. ASCII 입력만 다루는 단순 과제라면 `std::transform`을 쓸 수 있다.

```cpp
#include <cctype>
#include <algorithm>
std::transform(s.begin(), s.end(), s.begin(),
    [](unsigned char ch) { return static_cast<char>(std::toupper(ch)); });
```

## 3. 연속 자료와 양끝 자료

`vector`는 크기가 바뀌는 연속 메모리 배열로, 인덱스 접근과 순회가 쉽다. 정렬도 바로 적용할 수 있다.

```cpp
std::vector<int> values{3, 1, 4};
std::sort(values.begin(), values.end());
values.erase(values.begin() + 1); // 정렬 후 두 번째 값 삭제
```

중간 삽입·삭제 뒤에는 원소가 이동할 수 있고 반복자·참조가 무효화될 수 있다. 무조건 `emplace_back`이 `push_back`보다 빠른 것은 아니다. 생성할 때 임시 객체를 줄일 여지가 있는 경우 의미가 있으며, 가독성과 실제 비용을 기준으로 선택한다.

Stack은 후입선출(LIFO), Queue는 선입선출(FIFO) 인터페이스다.

```cpp
std::stack<int> history;
history.push(10);
int latest = history.top();
history.pop();

std::queue<std::string> tasks;
tasks.push("task-1");
std::string next = tasks.front();
tasks.pop();
```

`top()`/`front()` 전에 `empty()`를 확인해야 한다. `pop()`은 값을 반환하지 않으므로 읽고 나서 제거한다.

## 4. 정렬 비교 규칙

오름차순은 기본 정렬이다. 비교 함수는 “왼쪽 원소가 오른쪽보다 먼저 와야 한다”를 반환한다.

```cpp
struct Node { int score; std::string name; };
std::vector<Node> players{{91, "mina"}, {91, "jun"}, {84, "sora"}};
std::sort(players.begin(), players.end(), [](const Node& a, const Node& b) {
    if (a.score != b.score) return a.score > b.score; // 점수 내림차순
    return a.name < b.name;                           // 이름 오름차순
});
```

비교 함수는 strict weak ordering 규칙을 따라야 한다. 같은 원소에 대해 `compare(a,a)`가 참이 되거나 비교 관계가 추이적이지 않으면 정렬 알고리즘의 요구사항을 위반한다. 이 경우 알고리즘의 동작을 가정할 수 없다.

## 5. 키 조회: unordered_map과 set

`unordered_map`은 키로 값을 찾는 해시 맵이다. 평균적으로 빠른 탐색을 기대하지만 반복 순서는 정해져 있지 않다.

```cpp
std::unordered_map<int, std::string> names;
names.emplace(1, "Tom");
if (auto it = names.find(1); it != names.end()) {
    std::cout << it->second << '\n';
}
```

`operator[]`는 키가 없으면 값 초기화로 새 항목을 삽입한다. 단순 조회에서 `find()`는 키가 없을 때 `end()`를 반환하고, `at()`은 `std::out_of_range`를 던진다. `set`은 같은 키를 한 번만 저장하고 키 순서대로 순회한다.

```cpp
std::set<int> unique_ids{5, 2, 5};
if (unique_ids.contains(5)) {  // C++20
    unique_ids.erase(5);
}
```

C++17 이하에서는 `contains` 대신 `find(5) != end()`를 사용한다.

## 연습 문제

1. 벡터 `{7,2,9}`를 오름차순으로 정렬하는 코드 한 줄은?
2. 점수 기준 내림차순, 동점은 이름 오름차순으로 정렬하는 비교식을 작성하라.
3. map에서 존재하지 않는 키를 조회만 하고 싶다. 왜 `map[key]`를 피할 수 있는가?
4. `std::cin >> n` 뒤 `getline`이 빈 줄을 반환할 수 있는 이유는?
5. `#include <bits/stdc++.h>`를 제품 코드에서 피하는 이유는?

### 답

1. `std::sort(v.begin(), v.end());`.
2. `a.score != b.score ? a.score > b.score : a.name < b.name`.
3. `operator[]`는 키가 없으면 새 값을 삽입한다. 누락을 정상 흐름으로 처리한다면 `find()`와 `end()`를 비교한다. 키가 반드시 존재해야 한다면 `at()`의 예외로 계약 위반을 발견할 수 있다.
4. 토큰 입력 뒤 개행이 입력 버퍼에 남아 있다.
5. 표준에 없는 GCC 계열 편의 헤더라 이식성과 명시적 의존성 관리에 적합하지 않다.

## 용어집

- **반복자 무효화**: 컨테이너 변경 후 기존 반복자·참조가 더 이상 유효하지 않게 되는 현상.
- **LIFO**: 마지막에 넣은 항목을 먼저 꺼내는 규칙.
- **FIFO**: 먼저 넣은 항목을 먼저 꺼내는 규칙.
- **해시 맵**: 키의 해시값을 이용해 값을 찾는 연관 컨테이너.
- **strict weak ordering**: 정렬 비교 함수가 만족해야 하는 일관된 순서 관계.

## 원문 근거

- X-Plore 자원 420: [C++ STL OJ 자주 쓰는 API](https://lvynote.blog.csdn.net/article/details/146261031)
