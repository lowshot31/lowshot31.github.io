---
title: "해시와 윈도우: 빈도 유지, 역방향 해시, 쌍 세기"
description: "윈도우 불변식과 해시 키 변환으로 중복·구간·쌍 문제를 선형 시간에 다룬다."
stage: hash-windows-and-pair-counting
order: 93
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["147552785", "148879879", "147526930", "147266145", "147345850"]
---

# 해시와 윈도우: 빈도 유지, 역방향 해시, 쌍 세기

해시 테이블은 값이나 변환된 키의 빈도를 평균적으로 빠르게 세는 도구다. 슬라이딩 윈도우는 왼쪽·오른쪽 경계를 이동하면서 현재 구간에 대한 요약 정보를 갱신한다. 둘을 합치면 가능한 모든 구간을 다시 훑지 않고도 조건을 계산할 수 있다.

## 필요한 종류의 값 수를 유지하는 윈도우

원문 147526930은 배열 전체의 서로 다른 값 개수 `need`를 먼저 센 다음, 윈도우 안의 서로 다른 값 개수 `have`를 유지한다. `have == need`가 되는 순간 현재 왼쪽 경계부터 가능한 구간 수를 한꺼번에 더할 수 있다.

```cpp
long long countComplete(const vector<int>& a) {
    unordered_set<int> all(a.begin(), a.end());
    int need = (int)all.size(), have = 0, left = 0;
    unordered_map<int,int> freq;
    long long answer = 0;
    for (int right = 0; right < (int)a.size(); ++right) {
        if (++freq[a[right]] == 1) ++have;
        while (have == need) {
            answer += (int)a.size() - right;
            if (--freq[a[left]] == 0) { freq.erase(a[left]); --have; }
            ++left;
        }
    }
    return answer;
}
```

조건을 만족하는 윈도우 `[left,right]`가 있으면 오른쪽을 더 늘린 모든 구간도 조건을 유지하므로 `n-right`개가 된다. 이 “한 번에 더하기”가 `O(n²)` 완전 탐색을 `O(n)`으로 줄인다.

## 쌍 조건을 해시 키 동등성으로 바꾸기

원문 147345850은 나쁜 쌍의 조건 `j-i != nums[j]-nums[i]`를 정리해 좋은 쌍의 조건 `nums[i]-i == nums[j]-j`로 바꾼다. 같은 키를 가진 원소 수가 `c`이면 좋은 쌍이 `c(c-1)/2`개다. 전체 쌍 `n(n-1)/2`에서 좋은 쌍을 빼면 나쁜 쌍이다.

```cpp
long long countBadPairs(const vector<int>& nums) {
    unordered_map<long long,long long> freq;
    long long n = nums.size(), good = 0;
    for (long long i = 0; i < n; ++i) {
        long long key = (long long)nums[i] - i;
        good += freq[key]; // 이전에 같은 키를 본 개수만큼 새 좋은 쌍
        ++freq[key];
    }
    return n * (n - 1) / 2 - good;
}
```

중간 곱은 32비트를 넘을 수 있으므로 64비트 정수로 계산한다. 원문은 해시 집계 후 이항계수를 합산하는 방식도 보인다.

## 고정 길이 윈도우와 빈도 상태

원문 148879879의 부분문자열 해시는 다항 해시 `Σ val(s[i])·power^i mod M`를 사용한다. 정방향으로 왼쪽 문자를 제거하려면 나머지 연산에서 `power`로 나누어야 해 역원이 필요할 수 있다. 원문은 이를 피해 문자열 오른쪽에서 왼쪽으로 창을 이동한다. 이전 창에서 꼬리 항을 제거한 뒤 해시에 `power`를 곱해 지수를 한 칸 옮기고 새 머리 값을 더한다.

```text
새 해시 = (새 머리값 + power × (현재 해시 - 제거할 꼬리값 × power^(k-1))) mod M
```

뺄셈 결과가 음수가 되지 않도록 먼저 `M`을 더하고 다시 나머지를 취한다. `power^(k-1) mod M`은 빠른 거듭제곱으로 한 번 계산해 재사용한다. 해시는 충돌 가능성이 있으므로 문제에서 해시값 비교를 요구하는지, 별도 검증이 필요한지 확인한다.

## 행·열 방향의 존재 여부

원문 147552785는 격자 건물 네 방향에 다른 건물이 있는지를 해시 집합으로 찾다가 전 범위 반복이 시간 초과한 뒤 행별·열별 최솟값과 최댓값을 전처리한다. 각 건물 `(x,y)`가 같은 행의 양쪽 경계 안쪽이고 같은 열의 위아래 경계 안쪽인지 판정한다. 전체 좌표 범위를 매 건물마다 순회하는 대신 `O(n)` 전처리와 `O(n)` 검사로 줄일 수 있다.

이런 최적화는 문제의 정확한 의미가 “네 방향 모두에 최소 하나 존재”일 때 경계값만으로 충분하다. 벽이나 장애물처럼 중간에 가로막는 조건이 있다면 최솟값·최댓값만으로는 판정할 수 없으니 자료구조 선택을 다시 해야 한다.

## 큐로 최근 시간 범위 유지

원문 147266145의 `RecentCounter`는 요청 시각 `t`를 큐에 넣고, `t-3000`보다 작은 시각을 앞에서 제거한다. 남은 큐 크기가 최근 3000ms 구간의 요청 수다. 시간순으로 요청이 들어온다는 전제가 있어 오래된 요소가 항상 큐 앞에 놓인다.

## 연습과 답

**연습:** `nums=[4,1,2,5]`에서 `nums[i]-i` 키를 적어 좋은 쌍의 개수를 세라.

**답:** 키는 `[4,0,0,2]`이다. 키 `0`이 두 번 나오므로 좋은 쌍 하나, 전체 쌍은 6개이므로 나쁜 쌍은 5개다.

## 용어

- **슬라이딩 윈도우:** 구간 경계를 이동하면서 빈도·합 등 상태를 갱신하는 기법.
- **해시 키 변환:** 원래 조건을 같은 키를 갖는지 비교하는 문제로 대수적으로 바꾸는 것.
- **다항 해시:** 문자 값을 거듭제곱 가중치로 합산한 뒤 모듈러 연산을 한 문자열 지문.
- **전처리:** 반복 질의의 비용을 줄이기 위해 필요한 요약값을 미리 계산하는 단계.

## 원문 출처

- [147552785 — 건물 네 방향 검사 및 행·열 극값 최적화](https://lvynote.blog.csdn.net/article/details/147552785)
- [148879879 — 역방향 다항 해시 슬라이딩 윈도우](https://lvynote.blog.csdn.net/article/details/148879879)
- [147526930 — 서로 다른 값을 모두 포함하는 부분 배열](https://lvynote.blog.csdn.net/article/details/147526930)
- [147266145 — 최근 요청 큐와 좋은 부분 배열](https://lvynote.blog.csdn.net/article/details/147266145)
- [147345850 — 좋은 쌍을 세어 나쁜 쌍 계산](https://lvynote.blog.csdn.net/article/details/147345850)
