---
title: 연결 리스트 문제를 포인터 불변식으로 푸는 법
description: 교차 노드, 구간 역순, 사이클 입구를 단계별 포인터 이동으로 설명하고 원문 속 배열 filter 메모도 구분한다.
stage: linked-list-patterns-and-js-filter
order: 117
kind: 원문 기반 알고리즘 노트
publish: true
source_ids: [148857373]
coverage_status: authored_from_read_bodies
---

# 연결 리스트 포인터 패턴

원문은 코딩 테스트 복습 노트로, 교차 리스트·구간 뒤집기·사이클 입구 같은 연결 리스트 문제와 쿼드트리·게임 DP·우선순위 큐 등 별도 주제, JavaScript `reduce` 기반 filter 예를 한 페이지에 모았다. 모든 주제가 한 흐름은 아니므로 이 장은 세 연결 리스트 패턴을 중심으로 하고 나머지는 주제 혼합 메모였음을 명시한다.

## 1. 교차 노드: 경로 길이 차이를 없애기

두 입력은 각각 끝이 있는 비순환 단일 연결 리스트로 가정한다. 두 포인터를 각 리스트의 머리에서 시작하고, 한 포인터가 끝에 이르면 다른 리스트의 머리로 보낸다. 각각 `A+B`, `B+A` 경로를 따라 길이 차이를 상쇄한다. 교차가 없으면 둘 다 null에서 만나고, 있으면 첫 공통 노드에서 만난다. 순환을 허용한 입력은 이 종료 조건을 보장할 수 없으므로 다음 절의 사이클 검사를 먼저 적용한다.

## 2. 구간 역순: 더미 노드와 head-insertion

가상 더미 노드는 구간이 리스트의 첫 노드부터 시작해도 같은 연결 규칙을 쓰게 한다. `prev`는 역순 구간 앞의 노드에 두고, `cur` 뒤의 노드를 하나씩 떼어 `prev` 바로 다음에 삽입한다. 구간 길이가 1이면 반복은 0회라 원래 연결을 유지한다.

```text
더미 → A → B → C → D
구간 B..D를 앞 삽입
더미 → A → D → C → B
```

각 회차마다 `next`를 저장한 뒤 `cur.next`, `next.next`, `prev.next` 세 연결을 갱신한다. 다음 노드를 저장하기 전에 현재 연결을 바꾸면 나머지 리스트를 잃기 쉽다.

## 3. 사이클 입구: 첫 만남 뒤 같은 속도로

slow가 한 칸, fast가 두 칸 이동해 만난 뒤 fast를 head로 되돌리고 둘 다 한 칸씩 움직이면, 사이클 입구에서 다시 만난다. 리스트에 사이클이 없다면 fast 또는 fast.next가 null인지 먼저 검사한다. 이 불변식은 노드 값이 같은지를 비교하는 것이 아니라 **노드 주소(identity)**가 같은지를 비교한다.

### 연습

`head → 1 → 2 → 3 → 4`, 구간 `[2,4]`를 뒤집은 결과는 무엇인가?

<details><summary>정답</summary>

`head → 1 → 4 → 3 → 2`다. 구간 밖의 접두 노드 1은 유지되고 구간 뒤의 연결이 원래 없으므로 새 꼬리 2의 `next`는 null이어야 한다.

</details>

### 별도 메모: JS filter와 reduce

원문은 다음 패턴도 적는다. 초기 누산기를 빈 배열로 시작하고 조건이 참이면 원소를 추가한다.

```js
const filterBy = (items, predicate) =>
  items.reduce((out, item, index) => {
    if (predicate(item, index)) out.push(item);
    return out;
  }, []);
```

현대 JavaScript에는 같은 의미의 `items.filter(predicate)`가 내장되어 있다. 직접 구현은 `reduce` 동작을 학습할 때 쓰고, 실무 코드에서는 의도를 직접 표현하는 기본 메서드를 우선한다.

### 용어

- **더미 노드:** 가장자리 예외를 줄이기 위해 리스트 앞에 임시로 붙이는 노드.
- **포인터 불변식:** 반복 각 단계에서 항상 유지되어야 하는 연결 조건.
- **노드 identity:** 값이 아니라 동일한 노드 객체인지 판정하는 성질.
- **누산기:** `reduce`가 반복마다 갱신하는 결과 값.

<details><summary>원문 출처</summary>

- [원문 148857373 — 연결 리스트 알고리즘 복습 노트](https://lvynote.blog.csdn.net/article/details/148857373)

</details>
