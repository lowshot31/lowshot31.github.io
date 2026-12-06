---
title: Re Algo 읽기 — 문제를 분류하고 풀이를 설명하기
description: 원문의 학습법을 정리하고 투 포인터·동적 계획법을 직접 실습한다.
stage: algorithm
order: 9
kind: 저장소 내용 해설과 자체 실습
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study]
parent: "[[01. Projects/X-Plore/X-Plore MOC]]"
created: 2026-12-06
---

# Re Algo 읽기 — 문제를 분류하고 풀이를 설명하기

X-Plore의 알고리즘 학습 글은 자료를 분류해 지식의 틀을 만들고, 주기적으로 복습하며, 실제 문제를 푸는 흐름을 제안합니다. 원문의 문제 묶음에는 투 포인터, 슬라이딩 윈도, 누적 합, 비트 연산, 해시, 문자열, 스택·큐, 그래프 탐색, 백트래킹, 동적 계획법과 탐욕 전략이 포함됩니다. 도구 자체보다 풀이 구조를 설명하고 다시 읽는 과정에 의미가 있습니다.

이하의 설명과 코드는 그 분류를 활용해 이 블로그에서 새로 만든 실습입니다.

## 알고리즘을 이름으로만 외우지 않기

“투 포인터 문제”라고 이름 붙이는 것만으로는 충분하지 않습니다. 두 위치가 무엇을 가리키고, 어느 조건에서 이동하는지, 놓치는 답이 없는 이유를 설명해야 합니다. 같은 배열을 다루더라도 정렬 여부나 음수 허용 여부에 따라 사용할 전략이 달라집니다.

## 투 포인터: 정렬된 배열의 두 수

오름차순 배열에서 합이 목표값인 두 원소를 찾습니다. 양끝의 합이 작으면 왼쪽을 오른쪽으로 움직여 합을 키웁니다. 합이 크면 오른쪽을 왼쪽으로 움직여 합을 줄입니다.

```python
def two_sum_sorted(values, target):
    left, right = 0, len(values) - 1
    while left < right:
        total = values[left] + values[right]
        if total == target:
            return left, right
        if total < target:
            left += 1
        else:
            right -= 1
    return None

assert two_sum_sorted([1, 3, 4, 8, 10], 11) == (0, 4)
assert two_sum_sorted([1, 2], 9) is None
assert two_sum_sorted([], 1) is None
```

합이 작을 때 현재 왼쪽 원소와 더 작은 오른쪽 원소를 조합해도 목표에 도달할 수 없습니다. 따라서 왼쪽을 버릴 수 있습니다. 이 판단은 배열이 정렬돼 있다는 조건에 의존합니다. 포인터는 각각 한 방향으로 이동하므로 시간은 O(n), 추가 공간은 O(1)입니다.

## 동적 계획법: 최소 동전 수

금액 a를 만드는 최소 동전 수를 `dp[a]`라고 정합니다. 마지막에 동전 c를 썼다면 그 이전 금액은 `a-c`입니다. 가능한 마지막 동전을 비교해 가장 작은 값을 고릅니다.

```python
def min_coins(coins, amount):
    if amount < 0 or any(c <= 0 for c in coins):
        raise ValueError("금액은 0 이상, 동전은 양수여야 합니다")
    unreachable = amount + 1
    dp = [0] + [unreachable] * amount
    for value in range(1, amount + 1):
        for coin in coins:
            if coin <= value:
                dp[value] = min(dp[value], dp[value - coin] + 1)
    return None if dp[amount] == unreachable else dp[amount]

assert min_coins([1, 3, 4], 6) == 2
assert min_coins([2], 3) is None
assert min_coins([1], 0) == 0
```

동전 종류가 m개, 목표 금액이 A라면 시간은 O(mA), 공간은 O(A)입니다. 이 예제는 각 동전을 여러 번 사용할 수 있는 문제입니다. 한 번만 쓸 수 있는 문제로 바뀌면 상태와 반복 순서를 다시 검토해야 합니다.

## 탐욕 전략은 반례와 함께

큰 동전부터 고르면 항상 최소 개수가 될까요? 동전이 1, 3, 4이고 금액이 6이라면 큰 것부터 고르는 방식은 4+1+1의 세 개를 고르지만, 3+3이면 두 개면 됩니다. 탐욕 전략이 틀리는 반례입니다.

특정 문제에서 탐욕 선택이 정답이라는 주장을 하려면 국소 선택이 이후의 최적해를 해치지 않는 이유를 보여야 합니다. 익숙한 예제 몇 개의 성공은 증명이 아닙니다.

## 복습 노트의 네 줄

문제마다 입력 조건, 핵심 상태, 상태를 바꾸는 규칙, 실패한 접근의 반례를 적습니다. 풀었던 코드를 다시 볼 때는 주석 없이 핵심 규칙을 설명해 보고, 입력 조건 하나를 바꿨을 때도 같은 풀이가 성립하는지 확인합니다.

## 출처와 작성 범위

원문의 학습 구조와 주제 목록은 [X-Plore의 알고리즘 학습 글](https://github.com/lvy010/X-Plore/blob/d45d18d05ac57df4050e87bbc1f5eeeb227c27c8/%E4%BB%8E%E9%9B%B6%E5%BC%80%E5%A7%8B%E7%9A%84X%E5%AD%A6%E4%B9%A0%E4%B9%8B%E8%B7%AF/%E4%BB%8E%E9%9B%B6%E5%BC%80%E5%A7%8B%E7%9A%84%E7%AE%97%E6%B3%95%E5%AD%A6%E4%B9%A0%E4%B9%8B%E8%B7%AF.md)를 요약했습니다. 문제 풀이와 예제 코드는 자체 작성했습니다. 원문 전체의 번역본은 아닙니다.
