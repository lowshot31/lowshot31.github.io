---
title: "최소 신장 트리: Prim과 Kruskal을 구분해서 구현하기"
description: "최단 경로와 최소 신장 트리의 목적을 분리하고, 정점 확장과 간선 선택 관점으로 두 알고리즘을 익힌다."
stage: minimum-spanning-tree-prim-kruskal
order: 89
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["149296103"]
---

# 최소 신장 트리: Prim과 Kruskal을 구분해서 구현하기

## 먼저 문제를 구분한다

가중치 그래프에서 **최소 신장 트리(MST)** 는 모든 정점을 연결하는 간선 집합 중 가중치 합이 최소인 트리다. 정점이 `V`개인 연결 그래프의 신장 트리는 간선이 `V-1`개다. MST가 최소화하는 것은 전체 연결 비용이며, 임의의 두 정점 사이 최단 거리를 보장하지 않는다. 한 출발점에서 다른 정점까지의 거리를 최소화하는 **최단 경로** 문제와 혼동하지 말자.

원문은 “Prim은 정점을 더하고, Kruskal은 간선을 더한다”는 관점으로 비교한다. 둘 다 매 단계에서 안전한 최소 간선을 선택하는 탐욕법이지만, 유지하는 상태가 다르다.

## Prim: 연결된 영역을 키운다

시작 정점 하나에서 출발해 이미 선택한 정점 집합을 `T`라고 하자. 각 미선택 정점 `v`에 대해 `dist[v]`를 “현재 `T`와 `v`를 잇는 가장 싼 간선 비용”으로 둔다. 매번 `dist`가 가장 작은 미선택 정점을 MST에 넣고, 새 정점에서 나가는 간선으로 이 값을 낮춘다.

정점 쌍의 맨해튼 거리가 간선 비용인 문제라면 모든 간선을 미리 만들지 않고 좌표에서 비용을 계산할 수 있다.

```cpp
long long prim(const vector<pair<int,int>>& p) {
    const long long INF = LLONG_MAX / 4;
    int n = (int)p.size();
    if (n <= 1) return 0;
    vector<long long> dist(n, INF);
    vector<char> used(n, false);
    dist[0] = 0;
    long long total = 0;

    for (int step = 0; step < n; ++step) {
        int u = -1;
        for (int v = 0; v < n; ++v)
            if (!used[v] && (u == -1 || dist[v] < dist[u])) u = v;
        if (u == -1 || dist[u] == INF) return -1; // 연결되지 않음
        used[u] = true;
        total += dist[u];
        for (int v = 0; v < n; ++v) if (!used[v]) {
            long long w = llabs((long long)p[u].first - p[v].first)
                        + llabs((long long)p[u].second - p[v].second);
            dist[v] = min(dist[v], w);
        }
    }
    return total;
}
```

이 단순 구현은 `O(V²)` 시간, `O(V)` 추가 공간이다. 간선이 희소하고 인접 리스트를 쓸 수 있는 그래프는 우선순위 큐 버전이 보통 `O(E log V)`다. 원문의 코드처럼 거리 배열을 모두 더하는 형태도 가능하지만, 위처럼 정점을 확정할 때 더하면 “아직 무한대인 값”을 실수로 더하는 상황을 분리하기 쉽다.

## Kruskal: 전체 간선을 정렬한다

모든 간선을 비용 오름차순으로 정렬하고, 양 끝점이 아직 서로 다른 컴포넌트에 있을 때만 간선을 채택한다. Union-Find(서로소 집합)가 이미 연결된 두 점인지 빠르게 판정한다. 채택 간선이 `V-1`개가 되면 종료한다.

```cpp
struct DSU {
    vector<int> p, rank;
    DSU(int n) : p(n), rank(n, 0) { iota(p.begin(), p.end(), 0); }
    int find(int x) { return p[x] == x ? x : p[x] = find(p[x]); }
    bool unite(int a, int b) {
        a = find(a); b = find(b);
        if (a == b) return false;
        if (rank[a] < rank[b]) swap(a, b);
        p[b] = a;
        if (rank[a] == rank[b]) ++rank[a];
        return true;
    }
};

// <optional>을 포함한다. 모든 간선의 정점 ID는 0 이상 n 미만이다.
std::optional<long long> kruskal(int n, vector<tuple<int,int,int>> edges) {
    if (n <= 1) return 0;
    sort(edges.begin(), edges.end()); // (비용, u, v)
    DSU dsu(n);
    long long total = 0;
    int chosen = 0;
    for (auto [w, u, v] : edges) if (dsu.unite(u, v)) {
        total += w;
        if (++chosen == n - 1) break;
    }
    if (chosen != n - 1) return std::nullopt;
    return total;
}
```

정렬이 `O(E log E)`이고 Union-Find 연산은 경로 압축과 union-by-rank를 쓰면 거의 상수 시간이다. 간선이 적은 희소 그래프에서 특히 다루기 쉽다.

## 손으로 추적하기

두 구현의 입력 정점 수는 0 이상이다. 이 예제에서는 정점이 하나인 경우와 빈 입력의 연결 비용을 0으로 정의한다.

정점 2개를 비용 `-1`인 간선으로 연결하면 `kruskal(2, {{-1, 0, 1}})`은 값 `-1`을 담아 반환한다. 같은 정점 수에서 간선이 없으면 `kruskal(2, {})`는 `std::nullopt`를 반환한다.

간선이 `A-B: 1`, `B-C: 2`, `A-C: 5`, `C-D: 1`, `B-D: 4`인 그래프를 보자. Kruskal은 비용순으로 `A-B`, `C-D`, `B-C`를 선택한다. 이 세 간선은 네 정점을 연결하고 합은 `4`다. `A-C:5`와 `B-D:4`는 이미 연결된 정점 사이의 순환을 만들므로 버린다. Prim도 어떤 정점에서 시작하든 MST 비용 `4`를 얻지만, 그 과정에서는 현재 연결 영역 경계의 최솟값을 반복해서 고른다.

## 연습과 답

**연습:** 같은 그래프에서 `A-C`의 비용만 1로 바꾸면 MST 비용은 얼마인가? Kruskal은 어떤 간선을 선택하는가?

**답:** `A-B`, `A-C`, `C-D`를 선택할 수 있고 총 비용은 `3`이다. 비용이 같은 대안이 생기면 MST 자체는 여러 개일 수 있지만 최소 총비용은 같다.

## 용어

- **신장 트리:** 그래프의 모든 정점을 연결하면서 사이클이 없는 부분 그래프.
- **MST:** 가중치 합이 가장 작은 신장 트리.
- **컴포넌트:** 서로 경로로 연결되는 정점들의 묶음.
- **Union-Find:** 원소가 어느 집합에 속하는지 관리하고 집합을 합치는 자료구조.

## 원문 출처

- [149296103 — 다익스트라·플로이드 알고리즘과 최소 신장 트리](https://lvynote.blog.csdn.net/article/details/149296103)
