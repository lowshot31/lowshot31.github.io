---
title: "알고리즘 심화 경로: 패턴의 조건과 정답의 근거"
description: "Re:Algo의 학습법을 한국어로 읽고, 배열과 그래프부터 백트래킹·DP·탐욕까지 네 단계로 실습한다."
stage: branch-algorithms
order: 12
kind: 심화 경로
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, algorithm]
parent: "[[01. Projects/X-Plore/X-Plore MOC]]"
source_ids: [145970938, 146165252, 146190941, 146329248, 146463490, 146394374, 146541082, 146769412, 147340192, 147539504]
created: 2026-12-13
---

# 알고리즘 심화 경로: 패턴의 조건과 정답의 근거

**시작 조건** 배열을 반복문으로 순회하고 함수로 분리할 수 있으면 개발 기초와 병행할 수 있습니다. 코드 블록은 각각 Python 파일로 복사해 실행합니다. `assert`는 예제의 기대 결과를 확인하므로 별도 출력 없이 종료하면 통과입니다.

## Re:Algo가 제안하는 학습법

원저자 lvy-는 강의와 블로그에서 배운 내용을 자기 분류표에 모아 두고, 새 문제를 풀 때 풀이를 그 분류표에 다시 넣는 방법을 제안합니다. 원문은 대표 문제, 재귀·탐색·백트래킹, 동적 계획법, 탐욕 전략을 예로 듭니다. 대표 문제 묶음에는 비트 연산, 시뮬레이션, 분할 정복도 들어 있습니다. 풀고 나서 문제 유형, 풀이 과정, 자주 틀린 조건을 남깁니다. 두 힙을 이용하는 데이터 스트림 중앙값 문제는 이런 풀이 노트의 사례로 소개됩니다. [X-Plore Re:Algo 원문](https://github.com/lvy010/X-Plore/blob/d45d18d05ac57df4050e87bbc1f5eeeb227c27c8/%E4%BB%8E%E9%9B%B6%E5%BC%80%E5%A7%8B%E7%9A%84X%E5%AD%A6%E4%B9%A0%E4%B9%8B%E8%B7%AF/%E4%BB%8E%E9%9B%B6%E5%BC%80%E5%A7%8B%E7%9A%84%E7%AE%97%E6%B3%95%E5%AD%A6%E4%B9%A0%E4%B9%8B%E8%B7%AF.md) · [중앙값·우선순위 큐 원문](https://lvynote.blog.csdn.net/article/details/146329248)

원문에서 **풀기 전에는 입력과 상태를 손으로 그려 보고, 풀고 난 뒤에는 핵심 전이를 다시 정리하는** 방식이 나옵니다. 저자는 관계도에 draw.io, 분류 정리에 XMind, 손풀이에 Goodnotes, 순서가 중요한 예시에는 화면 녹화를 사용했습니다. 복습할 때는 휴대전화로 예전 풀이를 다시 읽어 주석을 다는 방법을 소개합니다. 실제 문제 연습에는 디버거 환경과 주제별 문제 목록을 준비합니다. 오래 막히면 몸을 움직이거나 화면에서 벗어나는 것도 학습 습관의 일부로 봅니다. [Re:Algo의 복습과 문제 풀이](https://raw.githubusercontent.com/lvy010/X-Plore/d45d18d05ac57df4050e87bbc1f5eeeb227c27c8/%E4%BB%8E%E9%9B%B6%E5%BC%80%E5%A7%8B%E7%9A%84X%E5%AD%A6%E4%B9%A0%E4%B9%8B%E8%B7%AF/%E4%BB%8E%E9%9B%B6%E5%BC%80%E5%A7%8B%E7%9A%84%E7%AE%97%E6%B3%95%E5%AD%A6%E4%B9%A0%E4%B9%8B%E8%B7%AF.md)

아래 순서는 이 원문과 기존 한국어 교재를 바탕으로 재구성했습니다. 방문 순서, 상태 정의, 버려도 되는 후보를 직접 적고 예제로 확인합니다.

## 1. 배열·해시·투 포인터

배열 문제에서 세 가지를 먼저 적습니다. 입력이 정렬되어 있는지, 위치가 연속이어야 하는지, 중복 값을 어떻게 다루는지입니다. 정렬된 배열에서 두 수의 합을 찾을 때 양끝의 합이 목표보다 작으면 왼쪽 원소를 제외할 수 있습니다. 현재 오른쪽 원소가 그 왼쪽과 짝지을 수 있는 가장 큰 값이기 때문입니다. 정렬되지 않은 입력에서 원래 위치를 반환해야 한다면 앞서 본 값과 위치를 해시 맵에 저장해 보수를 조회합니다. 연속 구간 안의 문자 중복을 관리할 때는 왼쪽 경계와 마지막 출현 위치를 함께 저장합니다. [두 수의 합과 해시 원문](https://lvynote.blog.csdn.net/article/details/146165252) · [중복 없는 구간과 슬라이딩 윈도 원문](https://lvynote.blog.csdn.net/article/details/145970938)

### 실습 · 목표 합을 만드는 두 원소와 중복 없는 최장 로그 구간 찾기

첫 함수는 두 원소가 목표 합을 만족하는 원래 인덱스 쌍 하나를 반환합니다. 해시 맵에는 현재 위치보다 앞선 값만 들어 있습니다. 두 번째 함수는 중복된 코드가 없는 가장 긴 연속 구간을 `[왼쪽, 오른쪽)` 형태로 반환합니다. 같은 길이가 여럿이면 먼저 나온 구간을 고릅니다.

```python
def first_pair(values, target):
    earlier = {}
    for right, value in enumerate(values):
        needed = target - value
        if needed in earlier:
            return earlier[needed], right
        earlier.setdefault(value, right)
    return None


def longest_unique_span(codes):
    last_seen = {}
    left = 0
    best_start, best_end = 0, 0
    for right, code in enumerate(codes):
        left = max(left, last_seen.get(code, -1) + 1)
        last_seen[code] = right
        if right + 1 - left > best_end - best_start:
            best_start, best_end = left, right + 1
    return best_start, best_end


assert first_pair([9, 3, 3, 6], 6) == (1, 2)
assert first_pair([3], 6) is None
assert longest_unique_span(["A", "B", "A", "C"]) == (1, 4)
assert longest_unique_span("abba") == (0, 2)
assert longest_unique_span([]) == (0, 0)
```

해시 조회가 평균 `O(1)`이면 두 함수는 각각 평균 `O(n)` 시간입니다. 해시 맵은 최대 `O(n)` 공간을 사용합니다. 연속 구간의 합을 여러 번 구한다면 누적합으로 질의 하나를 `O(1)`에 처리할 수 있습니다. 양수의 합으로 최단 창을 찾는 경우에는 원소를 추가할 때 합이 감소하지 않는다는 조건까지 확인합니다. 예를 들어 음수가 포함된 `[1, -1, 4]`에서 합이 4 이상인 창을 기존 양수 규칙으로 줄이면 첫 값 1을 뺀 순간 합이 3으로 내려가 `[4]`를 놓칩니다. [배열 패턴과 누적합 심화 본문](./array-window-two-pointer-prefix.md)

**연습** `A, B, B, A, C`에서 인덱스 2의 `B`와 인덱스 3의 `A`를 처리한 직후 왼쪽 경계는 각각 어디인가요?

**해설** 인덱스를 0부터 셉니다. 두 번째 `B`가 인덱스 2에 올 때 이전 `B`의 인덱스가 1이므로 왼쪽을 2로 옮깁니다. 인덱스 3의 `A`는 이전 위치 0이 이미 구간 밖이어서 왼쪽을 2에 둡니다. 인덱스 4까지 읽으면 `[2, 5)`의 `B, A, C`가 최장 구간입니다.

## 2. 스택·큐·트리·그래프

자료구조는 앞으로 어떤 항목을 꺼내야 하는지에 따라 선택합니다. 백스페이스처럼 가장 최근 입력부터 취소할 때는 스택을 씁니다. 이동 규칙이 같은 그래프에서 가까운 정점부터 방문할 때는 큐를 씁니다. 트리의 레벨 순회는 루트를 시작점으로 하는 너비 우선 탐색(BFS)입니다. 데이터가 들어올 때마다 중앙값을 확인하려면 낮은 값 절반의 최댓값과 높은 값 절반의 최솟값을 두 힙에 유지해 양쪽 크기를 맞추는 방법을 생각할 수 있습니다. [스택의 취소 규칙 원문](https://lvynote.blog.csdn.net/article/details/146190941) · [두 힙과 데이터 스트림 원문](https://lvynote.blog.csdn.net/article/details/146329248)

### 실습 · 각 방에서 가장 가까운 안내소까지의 거리 구하기

모든 통로는 양방향이고 통로 하나를 지나가는 비용은 1입니다. 두 안내소를 거리 0으로 큐에 넣으면 가까운 방부터 차례로 꺼내집니다. 이웃을 큐에 넣는 순간 거리를 기록하면 두 안내소에서 같은 방으로 향해도 방 하나가 여러 번 들어가지 않습니다. 양방향이라 안내소에서 방까지의 최단 거리와 그 방에서 안내소까지의 최단 거리가 같습니다. 일방통행 건물에서 방마다 안내소까지의 최단 거리를 구하려면 모든 통로의 방향을 뒤집은 목록을 만들어 안내소에서 탐색합니다. [다중 시작점 BFS 원문](https://lvynote.blog.csdn.net/article/details/146463490)

```python
from collections import deque


def distances_from_stations(graph, stations):
    distance = dict.fromkeys(stations, 0)
    queue = deque(distance)
    while queue:
        room = queue.popleft()
        for neighbor in graph[room]:
            if neighbor in distance:
                continue
            distance[neighbor] = distance[room] + 1
            queue.append(neighbor)
    return distance


building = {
    "lab": ["hall", "yard"],
    "hall": ["lab", "help", "gate"],
    "yard": ["lab", "store"],
    "store": ["yard", "help"],
    "help": ["hall", "store"],
    "gate": ["hall"],
    "closed": [],
}

steps = distances_from_stations(building, ["lab", "store"])
assert [steps[room] for room in ["lab", "yard", "help", "gate"]] == [0, 1, 1, 2]
assert "closed" not in steps
assert distances_from_stations(building, []) == {}
```

정점 수를 `V`, 인접 목록에 들어 있는 간선 수를 `E`라고 하면 시간은 `O(V + E)`, 입력 외 공간은 `O(V)`입니다. 유효한 시작점과 모든 이웃 이름이 `graph`에 있다는 전제입니다. 같은 BFS라도 영역 칠하기는 연결 여부를 구하는 작업이고, 위상 정렬에서 큐에 들어갈 자격은 **진입 차수가 0**이라는 조건으로 정합니다. [스택·큐·연결 리스트](./stacks-queues-linked-lists.md) · [Flood Fill과 위상 정렬](./graph-topology-multisource-floodfill.md)

**연습** `A → B` 9분, `A → C` 1분, `C → B` 1분이라면 BFS의 최소 간선 경로와 최소 시간 경로는 각각 무엇인가요?

**해설** 최소 간선 경로는 `A → B` 한 번입니다. 최소 시간은 `A → C → B`의 2분입니다. 양의 간선 비용을 기준으로 최단 경로를 구하려면 누적 비용이 작은 후보부터 확장하는 다익스트라 알고리즘을 적용합니다.

## 3. 재귀·탐색·백트래킹

이 경로에서는 하노이 탑으로 재귀 호출을 살펴본 뒤, 괄호 생성으로 백트래킹을 연습합니다. 일반적인 그래프 BFS처럼 재귀 없이 구현할 수 있는 탐색도 있습니다. 재귀는 호출 방식, 탐색은 상태를 방문하는 절차로 구별하면 같은 문제를 재귀·명시적 스택·큐로 바꿔 풀 때 불변식이 보입니다. 괄호 생성에서 닫는 괄호가 여는 괄호보다 많아지는 접두사는 그 뒤에 어떤 괄호를 붙여도 올바른 답이 될 수 없어 버릴 수 있습니다. [재귀와 하노이 탑 원문](https://lvynote.blog.csdn.net/article/details/146394374) · [괄호 생성과 조합 원문](https://lvynote.blog.csdn.net/article/details/146541082)

### 실습 · 제한 시간 안에 두 활동 고르기

활동마다 서로 다른 이름과 양의 소요 시간이 있습니다. 활동은 한 번만 선택하고, `(A, D)`와 `(D, A)`는 같은 조합으로 셉니다. 다음에 볼 인덱스를 계속 늘리면 같은 조합의 순서를 바꿔 다시 만들지 않습니다. 현재 골라야 하는 수보다 남은 후보가 적으면 분기를 끝내고, 시간이 모자란 활동은 건너뜁니다.

```python
def choose_activities(activities, count, budget):
    if count < 0 or budget < 0:
        raise ValueError("선택 수와 시간 한도는 0 이상이어야 합니다")
    if any(minutes <= 0 for _, minutes in activities):
        raise ValueError("활동 시간은 양수여야 합니다")

    answers = []
    selected = []

    def visit(start, remaining):
        needed = count - len(selected)
        if needed == 0:
            answers.append(tuple(selected))
            return

        last_candidate = len(activities) - needed
        for i in range(start, last_candidate + 1):
            name, minutes = activities[i]
            if minutes <= remaining:
                selected.append(name)
                visit(i + 1, remaining - minutes)
                selected.pop()

    visit(0, budget)
    return answers


activities = [("A", 2), ("B", 4), ("C", 3), ("D", 1)]
assert choose_activities(activities, 2, 5) == [
    ("A", "C"), ("A", "D"), ("B", "D"), ("C", "D"),
]
assert choose_activities(activities, 2, 2) == []
assert choose_activities(activities, 0, 0) == [()]
```

`selected.pop()`으로 이전 분기가 추가한 항목을 제거해야 형제 분기가 같은 출발 상태를 씁니다. 정답을 튜플로 복사하는 이유도 여기에 있습니다. 탐색이 끝날 때까지 같은 가변 리스트를 쓰기 때문에 리스트 자체를 저장하면 이미 찾은 결과도 바뀝니다. 실행 시간은 방문한 부분 조합과 검사한 후보 수에 좌우됩니다. 모든 활동이 1분이고 3개를 골라야 하는데 2분만 쓸 수 있다면 정답은 0개여도 여러 부분 조합을 살핍니다. 해답을 저장할 때마다 선택한 `count`개 항목을 튜플로 복사하는 비용이 더해집니다. [연결 리스트·하노이 탑·재귀](./recursion-lists-search-backtracking.md) · [결정 트리와 조합 심화](./backtracking-combinatorial-enumeration.md)

**연습** 시간 한도를 4로 줄이면 어떤 답이 남나요? `A`를 고른 뒤 후보 `B`를 버릴 수 있는 근거는 무엇인가요?

**해설** `(A, D)`와 `(C, D)`가 남습니다. `A`를 고르면 2분만 남아 4분이 필요한 `B`를 포함하는 조합은 한도를 넘습니다. 이후 후보 `D`에는 1분이 필요하므로 `B`를 버린 뒤에도 탐색을 계속합니다.

## 4. 동적 계획법·탐욕의 증명

원문은 앞선 몇 항의 결과를 재사용하는 트리보나치와 계단 문제로 시작해 1차원, 격자 경로, 다중 상태, 부분수열, 문자열 매칭, 배낭으로 넘어갑니다. DP 표를 만들기 전에 `best[c]` 같은 상태의 문장을 먼저 정합니다. 같은 물건을 한 번만 담는 경우와 여러 번 담는 경우에는 이전 상태를 읽는 시점이 달라집니다. [트리보나치와 계단 원문](https://lvynote.blog.csdn.net/article/details/146769412) · [0/1 배낭 원문](https://lvynote.blog.csdn.net/article/details/147340192)

탐욕 전략을 공부할 때 원문은 선택이 맞는 이유까지 검토하라고 권합니다. 겹치지 않는 회의의 **개수**를 최대화하려면 가장 빨리 끝나는 회의를 먼저 고릅니다. 최적 일정의 첫 회의를 더 빨리 끝나는 후보로 바꾸면 지금까지 선택한 회의 수는 같고, 그 뒤에 배치할 수 있던 회의는 모두 그대로 가능합니다. 같은 교환을 남은 일정에도 적용합니다. 구간을 합치는 문제나 선택한 회의의 **가치 합**을 크게 만드는 문제에서는 목표가 달라지므로 이 증명만으로 선택을 정할 수 없습니다. [구간 합치기와 구간 선택 원문](https://lvynote.blog.csdn.net/article/details/147539504)

### 실습 · 학습 자료를 한 번씩 골라 점수 높이기

시간 한도 `capacity`는 0 이상의 정수이고 자료의 소요 시간 `minutes`는 양의 정수입니다. 두 값은 모두 분 단위입니다. 0.5분 단위를 다룰 때는 모든 시간과 한도를 30초 단위의 정수로 환산합니다. `best[c]`는 현재까지 읽은 후보에서 일부를 골라 **시간 `c`분 이하**로 얻는 최대 점수입니다. 아무 자료도 고르지 않으면 0점이므로 모든 칸을 0으로 시작합니다. 자료 한 건을 처리할 때 `c`를 큰 쪽부터 갱신하면 `best[c - minutes]`는 아직 이 자료가 반영되기 전 값입니다. 공간을 한 줄로 줄이면서도 같은 자료가 연달아 담기지 않습니다.

```python
def best_reading_score(materials, capacity):
    if capacity < 0:
        raise ValueError("시간 한도는 0 이상이어야 합니다")

    best = [0] * (capacity + 1)
    for minutes, score in materials:
        if minutes <= 0:
            raise ValueError("자료를 읽는 시간은 양수여야 합니다")
        for c in range(capacity, minutes - 1, -1):
            best[c] = max(best[c], best[c - minutes] + score)
    return best[capacity]


assert best_reading_score([(2, 3), (3, 5), (4, 6)], 5) == 8
assert best_reading_score([(2, 3)], 4) == 3
assert best_reading_score([(2, 3)], 0) == 0
```

### 실습 · 서로 겹치지 않는 회의 최대 개수 구하기

회의 시간은 끝점을 포함하지 않는 `[start, end)`입니다. 먼저 선택한 회의의 끝 시각에 다음 회의가 시작할 수 있습니다. 입력은 `start < end`인 구간으로 제한합니다.

```python
def choose_meetings(meetings):
    chosen = []
    last_end = None
    for start, end in sorted(meetings, key=lambda meeting: meeting[1]):
        if last_end is None or start >= last_end:
            chosen.append((start, end))
            last_end = end
    return chosen


assert choose_meetings([(0, 4), (0, 2), (2, 4), (3, 5)]) == [(0, 2), (2, 4)]
assert choose_meetings([]) == []
```

**연습** 첫 실습의 `[(2, 3)]`, 시간 한도 4에서 용량을 작은 쪽부터 갱신하면 어떤 값이 나올까요? 두 번째 실습에서 `(0, 2)`, `(2, 4)`, `(3, 5)`의 가치가 각각 3점이고 `(0, 4)`가 9점이라면 어떤 일정의 가치가 가장 높을까요?

**해설** 2분 칸의 점수 3을 같은 차례의 4분 칸에서 또 가져와 6이 됩니다. 자료를 한 번만 고르면 기대 결과는 3입니다. 회의 문제에서 개수를 최대로 하면 짧은 두 구간을 선택하지만, 가치 합이 목표이면 `(0, 4)` 하나가 9점으로 더 높습니다. 문제의 상태와 목표가 바뀌면 갱신식과 증명도 다시 세웁니다. [격자·다중 상태 DP](./dp-multistate-grid-and-basics.md) · [배낭과 문자열 상태](./dp-knapsack-string-state-models.md) · [탐욕의 증명과 반례](./greedy-strategies-practice.md)

## 학습 완료 점검

새 문제 하나를 골라 입력 조건, 상태 또는 불변식, 후보를 버릴 수 있는 이유, 시간·공간 복잡도를 줄마다 적어 보세요. 기본 예제 외에 빈 입력, 중복 값, 이미 답이 없는 경우 중 두 가지를 검증합니다. 다시 풀 때는 원래 풀이를 가린 상태에서 이 기록만 읽고 코드를 작성합니다. [Re:Algo 입문 본문](../../algorithm.md)

## 출처와 번역 범위

- [lvy010의 Re:Algo, 고정 리비전 d45d18d](https://github.com/lvy010/X-Plore/blob/d45d18d05ac57df4050e87bbc1f5eeeb227c27c8/%E4%BB%8E%E9%9B%B6%E5%BC%80%E5%A7%8B%E7%9A%84X%E5%AD%A6%E4%B9%A0%E4%B9%8B%E8%B7%AF/%E4%BB%8E%E9%9B%B6%E5%BC%80%E5%A7%8B%E7%9A%84%E7%AE%97%E6%B3%95%E5%AD%A6%E4%B9%A0%E4%B9%8B%E8%B7%AF.md)에서 학습법, 대표 문제 분류, 복습과 실전 연습에 관한 본문을 읽고 한국어로 재구성했습니다.
- CSDN의 세부 문제는 원문 목록과 본문 열람 기록이 있는 기존 한국어 교재를 대조했습니다. 각 단계의 코드와 연습, 반례는 이번 경로에 맞게 새로 작성했습니다.
- [재귀·하노이 탑 원문](https://lvynote.blog.csdn.net/article/details/146394374)은 기존 교재에서 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 표시를 확인한 자료입니다.
