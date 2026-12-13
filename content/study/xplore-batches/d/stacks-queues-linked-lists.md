---
title: "스택·큐·연결 리스트: 인터페이스 뒤의 구조"
description: "LIFO/FIFO 불변식, 컨테이너 어댑터, 포인터 연결과 삭제를 예제로 이해한다."
stage: stacks-queues-linked-lists
order: 91
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["147718711", "147718551"]
---

# 스택·큐·연결 리스트: 인터페이스 뒤의 구조

## 스택과 큐는 접근 규칙이다

**스택**은 마지막에 넣은 요소를 먼저 꺼내는 LIFO, **큐**는 먼저 넣은 요소를 먼저 꺼내는 FIFO 구조다. C++ 표준 라이브러리의 `std::stack`과 `std::queue`는 임의 위치 탐색을 제공하지 않고 `push`, `pop`, `top`/`front` 같은 제한된 인터페이스만 제공한다. 따라서 일반 컨테이너라기보다 기존 컨테이너를 감싼 **컨테이너 어댑터**라고 부른다.

기본 내부 컨테이너는 구현체·표준 버전에 따라 확인해야 한다. 원문에서 소개한 SGI STL 구현은 `deque`를 기본으로 사용하고 `vector`, `list` 등도 밑 컨테이너로 지정할 수 있다고 설명한다. 특정 구현의 내부를 모든 C++ 구현에 그대로 일반화하지 말고, API 문서나 현재 표준 라이브러리의 구현을 확인하자.

## 스택 두 개로 큐 만들기

`in`에는 새 요소를 넣고, `out`에서는 오래된 요소부터 꺼낸다. `out`이 비었을 때만 `in`의 모든 요소를 옮기면 순서가 뒤집혀 FIFO가 된다.

```cpp
class MyQueue {
    stack<int> in, out;
    void moveIfNeeded() {
        if (!out.empty()) return;
        while (!in.empty()) { out.push(in.top()); in.pop(); }
    }
public:
    void push(int x) { in.push(x); }
    int peek() { moveIfNeeded(); return out.top(); }
    int pop() { moveIfNeeded(); int x = out.top(); out.pop(); return x; }
    bool empty() const { return in.empty() && out.empty(); }
};
```

각 원소는 `in`에서 `out`으로 최대 한 번 이동하므로 여러 연산을 합쳐 본 상환 시간은 연산당 `O(1)`이다. 매번 이동할 필요는 없다. `out`에 이전 요소가 남아 있을 때 새 입력이 들어와도 먼저 들어온 요소를 다 꺼낸 뒤에 옮긴다.

## 연결 리스트와 포인터 조작

배열은 메모리 연속 구간에 놓여 인덱스 접근이 `O(1)`이다. 연결 리스트는 노드가 메모리 여기저기 있어도 `next` 포인터로 이어지며 길이를 동적으로 바꾸기 쉽다. 원하는 위치를 찾는 데는 `O(n)`이지만, 이미 이전 노드를 알고 있다면 삽입·삭제는 링크 몇 개만 바꾸면 되어 `O(1)`이다.

```cpp
struct Node {
    int value;
    Node* next;
    explicit Node(int v) : value(v), next(nullptr) {}
};

// prev 뒤의 노드가 target일 때 제거한다.
void removeAfter(Node* prev) {
    if (!prev || !prev->next) return;
    Node* victim = prev->next;
    prev->next = victim->next;
    delete victim; // 소유권이 이 코드에 있을 때 메모리 해제
}
```

첫 노드 삭제는 앞선 노드가 없다는 특수성이 있다. 더미 헤드(dummy/sentinel)를 두면 `head` 앞에도 가상의 노드가 있다고 생각해 삭제 로직을 통일할 수 있다. C++에서는 제거한 노드의 소유권과 `delete` 책임을 명확히 해야 한다. GC 언어는 메모리를 직접 해제하지 않지만 참조를 끊는 일은 여전히 필요하다.

단일 연결 리스트는 앞으로만 이동한다. 이중 연결 리스트는 `prev`와 `next`를 함께 두어 양방향 탐색을 허용한다. 원형 리스트는 꼬리 노드가 헤드를 가리켜 순환 순회가 가능하며, 원문은 요세푸스 순환 제거 문제를 예로 든다.

## 손으로 추적하기

`in=[1,2]`로 입력한 뒤 `peek()`을 호출하면 `out`이 비어 있으므로 `2`와 `1`을 옮겨 `out`의 top이 `1`이 된다. `pop()`은 `1`을 반환하고, 이후 `push(3)`은 다시 `in`에 둔다. 다음 pop은 `out`에 남은 `2`를 먼저 반환한다. 결과는 FIFO 순서다.

## 연습과 답

**연습:** 단일 연결 리스트 `A → B → C`에서 `B`를 삭제하려면 어떤 링크를 바꾸며, C++에서 무엇을 정리해야 하는가?

**답:** `A.next = B.next`로 `A → C`를 만든다. 노드 소유권이 현재 코드에 있다면 `B`를 `delete`해 메모리를 해제한다.

## 용어

- **LIFO/FIFO:** 후입선출/선입선출 접근 규칙.
- **컨테이너 어댑터:** 내부 컨테이너의 연산을 제한된 인터페이스로 감싼 타입.
- **더미 헤드:** 실제 데이터 노드 앞에 두어 경계 조건을 단순화하는 가짜 노드.
- **상환 분석:** 여러 연산 전체 비용을 합산한 뒤 연산당 평균 비용을 평가하는 방법.

## 원문 출처

- [147718711 — 스택과 큐 기초 및 스택으로 큐 구현](https://lvynote.blog.csdn.net/article/details/147718711)
- [147718551 — 연결 리스트 유형·메모리·삽입 삭제](https://lvynote.blog.csdn.net/article/details/147718551)
