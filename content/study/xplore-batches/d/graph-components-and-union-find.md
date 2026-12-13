---
title: "그래프 연결 관계: Union-Find와 컴포넌트 추적"
description: "분리 집합의 경로 압축·크기 기준 합치기와 간선 추가 문제를 구현한다."
stage: graph-components-and-union-find
order: 82
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["144519573", "149453122"]
---

# 그래프 연결 관계: Union-Find와 컴포넌트 추적

분리 집합(Disjoint Set Union, DSU)은 원소들을 서로 겹치지 않는 그룹으로 관리한다. 핵심 연산은 대표(root) 찾기와 두 그룹 합치기다. 연결 그래프에서 간선을 하나씩 추가하며 두 정점이 같은 컴포넌트인지 빠르게 확인할 때 적합하다.

```cpp
struct DSU {
  vector<int> parent, size;
  int sets;
  explicit DSU(int n) : parent(n), size(n, 1), sets(n) {
    iota(parent.begin(), parent.end(), 0);
  }
  int find(int x) {
    if (parent[x] != x) parent[x] = find(parent[x]); // 경로 압축
    return parent[x];
  }
  bool unite(int a, int b) {
    a = find(a); b = find(b);
    if (a == b) return false;
    if (size[a] < size[b]) swap(a, b);
    parent[b] = a; size[a] += size[b]; --sets;
    return true;
  }
};
```

작은 트리를 큰 트리 밑에 붙이고 경로 압축을 적용하면 연산은 실용상 거의 상수 시간이다. `sets`는 서로 다른 집합 수다. 외부 문자열 이름을 다루면 먼저 이름↔정수 인덱스를 대응시킨다.

## 응용: 공유/개별 간선을 가진 연결성 문제

원문의 유형 3 간선은 두 사용자 모두 공유하고, 유형 1/2는 각자만 쓸 수 있는 경우를 예로 든다. 공유 간선을 먼저 두 DSU에 반영하고, 이후 각자 전용 간선을 처리한다. 이미 같은 집합을 연결하는 간선은 제거해도 연결성을 해치지 않는다. 마지막에 두 DSU의 `sets == 1`을 확인해 전체 연결 여부를 검증한다.

**연습:** 간선 `(0,1)`, `(1,2)`, `(0,2)`를 순서대로 처리한다. `unite` 성공 횟수와 최종 컴포넌트 수는?

**정답:** 처음 3개 컴포넌트. 첫 두 합치기는 성공, 세 번째는 이미 같은 루트를 가져 false. 최종 1개다.
