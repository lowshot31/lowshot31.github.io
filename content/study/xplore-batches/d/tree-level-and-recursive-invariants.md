---
title: "트리 탐색: 레벨 BFS에서 BST 검증까지"
description: "큐의 층 경계를 이용해 트리를 훑고, 재귀 반환값과 중위 순서를 이용해 트리 조건을 검증한다."
stage: tree-level-and-recursive-invariants
order: 103
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["146281585", "146482519", "146447593"]
---

# 트리 탐색: 레벨 BFS에서 BST 검증까지

## 레벨 순회에서는 큐의 크기가 한 층이다

트리의 레벨 순회는 큐에서 현재 노드를 빼고 자식을 뒤에 넣는 BFS다. 한 층만 묶어 결과를 만들려면 해당 층을 처리하기 직전의 `queue.size()`를 `width`에 저장한다. 이 횟수만큼만 빼야 새로 추가된 다음 층의 노드가 현재 결과에 섞이지 않는다. N-ary 트리는 모든 자식, 이진 트리는 왼쪽과 오른쪽 자식을 큐에 넣는다.

```cpp
vector<vector<int>> levelOrder(TreeNode* root) {
    if (!root) return {};
    queue<TreeNode*> q; q.push(root);
    vector<vector<int>> levels;
    while (!q.empty()) {
        int width = (int)q.size();
        vector<int> row;
        while (width--) {
            auto* node = q.front(); q.pop();
            row.push_back(node->val);
            if (node->left) q.push(node->left);
            if (node->right) q.push(node->right);
        }
        levels.push_back(row);
    }
    return levels;
}
```

지그재그 레벨 순회는 큐의 탐색 순서를 바꿀 필요 없이 결과 벡터 한 층만 뒤집어도 된다. 레벨 최대값은 각 층의 초기값을 `INT_MIN`으로 두고 노드를 비교한다.

## 이진 트리의 최대 폭은 위치 번호를 센다

폭은 한 층의 첫 비어 있지 않은 노드와 마지막 비어 있지 않은 노드 사이에 있는 가상 null 자리도 포함한다. 따라서 단순히 그 층에 실제 노드가 몇 개인지만 세면 안 된다. 완전 이진 트리의 배열 위치 규칙에 따라 왼쪽 자식은 `2*i`, 오른쪽 자식은 `2*i+1`로 번호를 매기면 폭은 `rightIndex-leftIndex+1`이다. 깊은 트리에서는 절대 번호가 자료형 한계를 넘어갈 수 있다. 각 층의 첫 번호를 빼서 0부터 다시 번호를 매기고, 너비가 보장된 범위 내인지 문제 제약과 함께 점검한다.

## BST 검증은 전역 범위 또는 중위 단조성

각 노드는 바로 부모보다 작은/큰지만 확인하면 안 된다. 왼쪽 깊은 곳의 값도 조상보다 작아야 하고 오른쪽 서브트리 전체도 조상보다 커야 한다. 따라서 재귀 함수에 `(최소 허용값, 최대 허용값)`을 전달하거나, 중위 순회에서 이전 값보다 현재 값이 항상 커지는지 검사한다. 중위 순회는 노드를 정렬된 순서로 방문한다.

모든 경로를 만드는 문제는 현재 경로를 재귀 호출에 전달하거나 공유 벡터에 `push_back`한 뒤 되돌아오면서 `pop_back`한다. 경로 배열을 공유한다면 재귀 반환 후 원상복구하는 것이 불변식이다. 불리언 이진 트리의 값 계산은 잎은 값 자체, 내부 노드는 자식 결과에 `AND/OR` 연산을 적용해 반환한다. 루트에서 아래로 내려가는 경로 문제는 현재까지의 경로값을 매개변수로 갱신한다.

## 연습과 답

1. 레벨 순회 안쪽 반복 전에 큐 크기를 저장해야 하는 이유는?
2. BST에서 각 노드와 부모만 비교하는 검사가 충분하지 않은 이유는?
3. 공유 경로 배열로 모든 경로를 출력할 때 재귀 뒤에 복구하는 동작은?

**답:** (1) 현재 층의 노드 수를 고정해 자식이 같은 층으로 처리되지 않도록 한다. (2) 조상으로부터 내려오는 전체 범위 제약을 위반할 수 있다. (3) 마지막 항목을 `pop_back()`해 호출 전 상태로 돌린다.

## 원문 출처

- [원문 146281585](https://lvynote.blog.csdn.net/article/details/146281585) — N-ary 레벨 순회·지그재그·폭·층별 최대
- [원문 146482519](https://lvynote.blog.csdn.net/article/details/146482519) — BST 검증·K번째 원소·모든 경로
- [원문 146447593](https://lvynote.blog.csdn.net/article/details/146447593) — 불리언 트리 평가·경로 수 합·트리 가지치기
