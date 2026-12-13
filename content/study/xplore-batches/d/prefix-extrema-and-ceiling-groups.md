---
title: "누적 변화량과 그룹 반올림: 숨은 배열 범위·빈도 묶기"
description: "차분 배열의 누적 최솟값/최댓값으로 시작값 범위를 찾고, 빈도에 맞는 그룹 수를 올림 계산한다."
stage: prefix-extrema-and-ceiling-groups
order: 96
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["147385341"]
---

# 누적 변화량과 그룹 반올림: 숨은 배열 범위·빈도 묶기

이 원문은 서로 다른 두 풀이 기록을 함께 담는다. 하나는 “이웃한 원소의 차이”만 주어진 숨은 배열의 가능한 범위를 계산하고, 다른 하나는 같은 색이라고 응답하는 토끼들의 수를 최소 그룹으로 환산한다.

## 차분 수열의 누적 극값

`differences[i] = hidden[i+1] - hidden[i]`라면 첫 원소를 `h₀`로 두고 누적합 `prefix`를 더해 나머지 배열 원소를 복원할 수 있다. 시작값을 0으로 놓았을 때 누적합의 최솟값 `minPrefix`, 최댓값 `maxPrefix`를 찾는다. 실제 시작값을 `h₀`라고 하면 모든 원소가 `[lower, upper]` 안에 있어야 하므로:

```text
h₀ + minPrefix >= lower  → h₀ >= lower - minPrefix
h₀ + maxPrefix <= upper  → h₀ <= upper - maxPrefix
```

따라서 가능한 시작값 수는 `max(0, (upper-maxPrefix) - (lower-minPrefix) + 1)`이다. 원문은 최고점과 최저점을 가격 변동처럼 비유하며 양쪽 경계를 모두 계산해야 한다고 정정한다.

```cpp
long long countArrays(const vector<int>& diff, long long lower, long long upper) {
    long long sum = 0, lo = 0, hi = 0;
    for (int d : diff) {
        sum += d;
        lo = min(lo, sum);
        hi = max(hi, sum);
    }
    long long firstLo = lower - lo;
    long long firstHi = upper - hi;
    return max(0LL, firstHi - firstLo + 1);
}
```

`long long`을 쓰는 이유는 많은 차분을 누적하면 개별 값 범위를 넘어설 수 있기 때문이다.

## 응답 빈도에서 필요한 그룹 크기 계산

토끼 한 마리가 “나 말고 같은 색 토끼가 `x`마리 더 있다”고 답하면, 해당 색 그룹의 크기는 `x+1`이다. 같은 답 `x`를 한 토끼가 `m`마리 했다면 그룹 크기 `x+1` 단위로 묶어야 한다. 필요한 그룹 수는 `ceil(m/(x+1))`이고, 실제 포함되는 토끼 총수는 `ceil(m/(x+1))·(x+1)`이다.

양의 정수 나눗셈에서 올림은 `(m + groupSize - 1) / groupSize`로 계산할 수 있다. 원문 구현은 `x=0`일 때를 따로 세고, 같은 답의 수가 한 그룹 크기보다 큰 경우 올림 공식으로 묶는다. 예를 들어 답 2인 토끼가 4마리면 그룹 크기 3이므로 2개 그룹, 총 6마리가 필요하다.

## 연습과 답

**연습:** 차분이 `[2,-5,1]`, 허용 범위가 `[1,6]`이다. 시작값을 0으로 둔 누적합과 유효한 `h₀` 개수를 구하라.

**답:** 누적합은 `0,2,-3,-2`라 `min=-3`, `max=2`다. 시작값 범위는 `[1-(-3), 6-2]=[4,4]`, 따라서 가능한 배열은 1개다.

## 용어

- **차분 배열:** 원래 값 대신 인접한 원소 사이의 변화량을 저장한 배열.
- **누적합:** 차분을 앞에서부터 합해 원래 상대 위치를 복원하는 값.
- **올림 나눗셈:** 나머지가 있으면 몫을 하나 더하는 정수 나눗셈.

## 원문 출처

- [147385341 — 토끼 그룹 올림 계산과 숨은 배열의 누적 범위](https://lvynote.blog.csdn.net/article/details/147385341)
