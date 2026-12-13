---
title: "C++ 시퀀스 컨테이너와 문자열: vector·list·stack·queue"
description: "컨테이너의 메모리 구조, 용량, 반복자 무효화와 어댑터 사용을 문제 중심으로 익힌다."
stage: cpp-sequence-containers-string-adapters
order: 45
kind: 원문 기반 실습 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["138948264", "139021610", "139031207", "139445375"]
---

# C++ 시퀀스 컨테이너와 문자열

컨테이너를 고를 때는 이름보다 작업 패턴을 먼저 봅니다. 인덱스로 자주 읽는지, 끝에서 추가하는지, 중간 삽입·삭제가 많은지, 반복자를 오래 보관하는지에 따라 적합한 구조가 달라집니다. 이 장에서는 직접 관리하는 동적 배열과 연결 리스트를 비교하고, `stack`, `queue`, `priority_queue`가 기존 컨테이너를 감싸는 어댑터라는 점을 익힙니다.

## 학습 목표

- `vector`의 `size`와 `capacity`, 재할당과 반복자 무효화를 설명한다.
- `list`의 양방향 반복자와 노드 삭제 후 반복자 규칙을 이해한다.
- `stack`·`queue`·`priority_queue`의 순서 원칙과 지원 인터페이스를 선택한다.
- 문자열의 널 종료, 깊은 복사, 자원 소유권과 기본 연산을 설명한다.
- 컨테이너 선택 시 시간 복잡도와 실제 접근 패턴을 함께 비교한다.

## 1. `vector`: 연속 메모리의 동적 배열

`std::vector<T>`는 원소를 연속 공간에 저장합니다. 배열처럼 인덱스로 임의 접근할 수 있고, 원소를 뒤에 추가·삭제하기 편합니다. 저장 공간이 부족하면 더 큰 메모리를 할당하고 원소를 옮겨야 하므로, 재할당 시에는 비용이 커지고 기존 원소를 가리키던 포인터·참조·반복자가 무효화될 수 있습니다.

- `size()`: 현재 실제 원소 수.
- `capacity()`: 현재 저장 공간에 재할당 없이 담을 수 있는 전체 원소 수. 새로 추가할 수 있는 개수는 `capacity() - size()`입니다.
- `reserve(n)`: 최소한 n개를 담을 공간을 확보하되 원소 수는 바꾸지 않습니다.
- `resize(n)`: 원소 수를 바꾸며 새 원소를 기본값 또는 지정 값으로 초기화합니다.

```cpp
#include <iostream>
#include <vector>

int main() {
    std::vector<int> values;
    values.reserve(5); // 용량 확보; size는 여전히 0
    values.push_back(10);
    values.resize(3, 7); // 결과: 10, 7, 7

    for (int value : values) std::cout << value << ' ';
}
```

표준 라이브러리는 용량을 얼마나 크게 늘리는지 고정 비율을 약속하지 않습니다. 특정 컴파일러에서 1.5배나 2배처럼 보였던 동작을 코드의 가정으로 만들지 마세요. 삽입 개수를 아는 경우 `reserve`는 재할당 횟수를 줄이는 데 도움이 됩니다.

### 반복자 무효화

`vector`의 삽입·삭제로 요소 위치가 바뀌면 보관 중인 반복자와 참조가 더 이상 유효하지 않을 수 있습니다. 특히 재할당이 발생하는 `push_back`, `insert`, `reserve`, `resize` 등을 수행한 뒤에는 기존 포인터와 반복자를 다시 사용하지 말고 새로 얻으세요. 중간에서 요소를 지우면 뒤 요소가 이동하므로 삭제 지점 뒤 반복자도 영향을 받습니다.

```cpp
#include <algorithm>
#include <vector>

std::vector<int> values{1, 2, 3, 4, 5};
auto it = std::find(values.begin(), values.end(), 3);
if (it != values.end()) {
    it = values.erase(it); // erase가 다음 요소를 가리키는 유효한 반복자를 반환
}
```

삭제하면서 순회할 때 반환 반복자를 활용하면 안전합니다.

```cpp
for (auto it = values.begin(); it != values.end(); ) {
    if (*it % 2 == 0) it = values.erase(it);
    else ++it;
}
```

## 2. `list`: 노드 연결로 원소를 보관하는 구조

`std::list<T>`는 양방향 연결 리스트입니다. 노드가 연속 메모리에 놓이지 않으므로 임의 인덱스 접근은 제공하지 않으며, 특정 위치까지 접근하려면 반복자를 따라가야 합니다. 이미 위치를 가리키는 반복자가 있으면 해당 위치 앞뒤 삽입·삭제가 효율적이고, 다른 노드의 반복자는 보통 유지됩니다.

```cpp
#include <list>

std::list<int> tasks{10, 20, 30};
auto pos = tasks.begin();
++pos;                       // 두 번째 노드
tasks.insert(pos, 15);      // 10, 15, 20, 30
pos = tasks.erase(pos);     // 20을 지우고 다음 노드를 받음
```

삭제된 노드를 가리키던 반복자는 더 이상 사용할 수 없습니다. 다음처럼 `erase` 반환값을 이어받습니다.

```cpp
for (auto it = tasks.begin(); it != tasks.end(); ) {
    if (*it < 20) it = tasks.erase(it);
    else ++it;
}
```

`vector`와 `list` 중 하나가 모든 경우에 더 빠른 것은 아닙니다. `vector`는 캐시 친화적이고 임의 접근이 빠르며, `list`는 노드 위치가 확정된 상황의 삽입·삭제에 강합니다. 탐색을 위해 매번 리스트를 처음부터 순회한다면 삽입 비용 절감이 사라질 수 있습니다. 기본 선택은 대개 `vector`이며, 목록 중간에서 자주 연결을 바꾸는 요구가 확인될 때 `list`를 고려하세요.

## 3. 컨테이너 어댑터 세 가지

어댑터는 기존 컨테이너의 모든 기능을 공개하지 않고, 특정 접근 규칙만 제공합니다. 반복자와 임의 접근이 필요 없고 제한된 끝에서만 작업한다면 어댑터의 인터페이스가 의도를 더 잘 드러냅니다.

### `stack`: 후입선출

마지막에 넣은 원소를 먼저 꺼냅니다. 대표 인터페이스는 `push`, `top`, `pop`, `empty`, `size`입니다. `pop()`은 반환값이 없으므로 값을 쓰려면 `top()`으로 읽은 뒤 `pop()`을 호출합니다.

```cpp
#include <stack>
#include <string>

std::stack<std::string> history;
history.push("홈");
history.push("문서");
std::string current = history.top();
history.pop(); // 이제 top은 "홈"
```

### `queue`: 선입선출

먼저 들어온 원소를 먼저 꺼냅니다. 뒤쪽에 `push`, 앞쪽에서 `front`를 확인하고 `pop`합니다.

```cpp
#include <queue>

std::queue<int> jobs;
jobs.push(101);
jobs.push(102);
int next = jobs.front(); // 101
jobs.pop();
```

### `priority_queue`: 우선순위가 가장 높은 원소

기본 `priority_queue<int>`는 가장 큰 값을 `top()`으로 보여 줍니다. 작은 값을 먼저 처리하고 싶다면 `std::greater<T>` 비교자를 지정해 최소 힙처럼 구성할 수 있습니다.

```cpp
#include <functional>
#include <queue>
#include <vector>

std::priority_queue<int, std::vector<int>, std::greater<int>> deadlines;
deadlines.push(30);
deadlines.push(10);
deadlines.push(20);
int soonest = deadlines.top(); // 10
```

`priority_queue`는 전체 정렬 목록을 제공하지 않습니다. 가장 높은 우선순위 원소만 빠르게 꺼내야 하는 작업 스케줄러나 후보 관리에 사용합니다. 동점 처리 순서가 중요하면 우선순위 키에 보조 순번을 포함하는 정책을 설계하세요.

## 4. `deque`: 양쪽 끝 작업을 위한 기반 구조

`deque`는 양쪽 끝에서 삽입·삭제를 제공하고 인덱스 접근도 지원합니다. 일반적으로 `vector`처럼 하나의 긴 연속 버퍼에만 의존하지 않고 여러 블록을 관리하므로, 내부 반복자는 복잡해질 수 있습니다. 원문 설명처럼 `stack`과 `queue`의 기본 기반 컨테이너로 사용됩니다. 이 어댑터들은 보통 전체 순회를 필요로 하지 않기 때문에, 양 끝 조작과 저장 관리의 조합이 맞습니다.

직접 컨테이너를 선택할 때는 `deque`가 언제나 빠르다고 생각하지 마세요. 연속 데이터의 순회·캐시 지역성이 중요한 작업은 `vector`가 적합할 수 있고, 양 끝에서 많이 넣고 빼는 작업은 `deque`가 편리할 수 있습니다.

## 5. 문자열 구현에서 배우는 소유권

문자열은 문자 배열과 원소 수, 할당 용량을 함께 관리합니다. C 문자열을 담을 때는 마지막 널 문자 `\0` 공간까지 확보해야 합니다. 소유 문자열을 직접 구현하면 복사 시 별도 저장 공간을 만들어야 합니다. 단순 포인터 복사는 두 객체가 같은 배열을 해제하게 만들거나 한쪽 수정이 다른 쪽을 바꾸는 얕은 복사 문제가 생깁니다.

```cpp
#include <algorithm>
#include <cstring>
#include <utility>

class OwnedText {
public:
    explicit OwnedText(const char* text = "")
        : size_(std::strlen(text)), data_(new char[size_ + 1]) {
        std::memcpy(data_, text, size_ + 1); // 널 문자 포함
    }

    OwnedText(const OwnedText& other)
        : size_(other.size_), data_(new char[other.size_ + 1]) {
        std::memcpy(data_, other.data_, size_ + 1); // 깊은 복사
    }

    OwnedText& operator=(OwnedText other) noexcept {
        swap(other); // 값으로 받은 복사본과 교환
        return *this;
    }

    ~OwnedText() { delete[] data_; }

    const char* c_str() const { return data_; }
    std::size_t size() const { return size_; }

    void swap(OwnedText& other) noexcept {
        using std::swap;
        swap(size_, other.size_);
        swap(data_, other.data_);
    }

private:
    std::size_t size_;
    char* data_;
};
```

이 예제는 copy-and-swap으로 대입의 예외 안전성을 높이지만, 완성된 표준 문자열과 같은 기능을 갖춘 구현은 아닙니다. 직접 구현에서는 이동 생성·이동 대입, 자기 참조 문자열 추가, 버퍼 확장, 범위 검사, 널 종단 유지까지 추가로 다뤄야 합니다. C++ 제품 코드에서는 대부분 `std::string`을 사용하고, 학습 목적으로만 작은 버퍼 클래스를 만들어 소유권을 확인하세요.

원문 문자열 구현에서 그대로 재사용하면 문제를 만들 수 있는 부분도 있습니다.

- `const` 객체의 `operator[]`는 `char&`가 아니라 `const char&`를 반환해야 읽기 전용 규칙이 지켜집니다.
- `clear()`는 문자열 내용뿐 아니라 내부 크기 상태도 0으로 갱신해야 합니다.
- `append(data())`처럼 자기 버퍼를 다시 추가하는 경우 재할당 전후의 포인터가 바뀔 수 있습니다. 별도 처리나 겹치는 메모리 범위에 맞는 연산이 필요합니다.
- 길이와 용량 갱신, 널 문자 기록을 모든 삽입·삭제 경로에서 일관되게 유지해야 합니다.

`std::string`의 `size()`는 바이트 수입니다. UTF-8 한글 문자열의 사용자 인식 문자 수와 같다고 볼 수 없습니다. 화면 글자 수가 필요하면 유니코드 코드 포인트나 grapheme cluster 규칙을 별도로 다뤄야 합니다.

## 6. 연습 문제

1. 10만 개를 앞뒤로 넣고 빼는 작업에서 `vector`의 앞 삽입이 불리한 이유는 무엇인가요?
2. `list.erase(it)` 뒤에 원래 `it`를 바로 증가시켜도 되는지 설명하세요.
3. 브라우저 뒤로 가기 기록은 `stack`과 `queue` 중 어떤 접근이 자연스러운가요? 대기 작업은 어떤가요?
4. `reserve(100)`을 호출하면 `size()`는 100이 되나요?
5. 복사할 수 있는 문자열 객체가 내부 `char*`만 복사하면 어떤 문제가 생기나요?

### 정답

1. 연속 저장 공간이므로 기존 원소를 뒤로 이동시켜야 할 수 있어 O(N) 작업이 됩니다. 앞·뒤 양쪽 삽입이 중심이면 `deque`를 고려합니다.
2. 안 됩니다. 삭제된 노드를 가리키는 반복자는 무효입니다. `it = container.erase(it)`으로 반환된 다음 반복자를 받아야 합니다.
3. 뒤로 가기는 가장 최근 페이지부터 되돌아가므로 `stack`이 자연스럽고, 접수 순으로 처리하는 대기열은 `queue`가 자연스럽습니다.
4. 아닙니다. `reserve`는 저장 공간만 확보합니다. 원소 수를 바꾸는 것은 `resize`입니다.
5. 두 객체가 같은 배열을 공유하게 됩니다. 한쪽 변경이 다른 쪽에 반영되고, 두 소멸자가 같은 포인터를 해제해 이중 해제가 발생할 수 있습니다. 깊은 복사나 표준 문자열을 사용해야 합니다.

## 용어 사전

- **시퀀스 컨테이너:** 원소의 순서를 유지하는 컨테이너 계열.
- **연속 저장(contiguous storage):** 원소들이 메모리에서 이웃해 배치되어 포인터 산술과 캐시 효율을 얻는 방식.
- **size:** 현재 컨테이너가 보유한 실제 원소 개수.
- **capacity:** `vector`가 재할당 없이 저장할 수 있는 현재 공간 규모.
- **반복자 무효화:** 컨테이너 변경으로 이전 반복자가 더는 유효한 원소 위치를 가리키지 않는 상황.
- **컨테이너 어댑터:** 기존 컨테이너의 기능 일부를 감춰 `stack`, `queue` 같은 제한된 인터페이스를 제공하는 래퍼.
- **얕은 복사:** 포인터 값만 복사해 여러 객체가 같은 자원을 공유하는 복사.
- **깊은 복사:** 복사 대상이 독립적인 새 자원 저장 공간을 갖도록 내용까지 복제하는 방식.

## 원문 참고

- 자료 138948264 — [vector 구성·용량·반복자와 사용법](https://lvynote.blog.csdn.net/article/details/138948264)
- 자료 139021610 — [list 반복자·수정 연산·무효화](https://lvynote.blog.csdn.net/article/details/139021610)
- 자료 139031207 — [stack·queue·priority_queue와 어댑터](https://lvynote.blog.csdn.net/article/details/139031207)
- 자료 139445375 — [string 수동 구현과 깊은 복사](https://lvynote.blog.csdn.net/article/details/139445375)
