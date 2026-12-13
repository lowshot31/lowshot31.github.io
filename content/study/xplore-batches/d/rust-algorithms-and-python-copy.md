---
title: "편집 거리와 배열 풀이, Python 복사의 비용"
description: "Levenshtein DP·Kadane·자릿수 올림·순열 생성과 얕은/깊은 복사를 예제로 익힌다."
stage: rust-algorithms-and-python-copy
order: 61
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["153709442", "152806869"]
---

# 편집 거리와 배열 풀이, Python 복사의 비용

## Levenshtein 편집 거리

철자 추천은 입력한 문자열과 후보 단어 사이의 편집 거리를 비교할 수 있다. Levenshtein 거리는 삽입·삭제·치환의 최소 횟수다. `dp[i][j]`를 첫 문자열 앞 i개 문자와 둘째 문자열 앞 j개 문자 사이의 최소 거리로 두면, 마지막 문자가 같을 때 대각선 값을 가져오고 다르면 대각선 치환·행 삭제·열 삽입 중 최소에 1을 더한다.

```text
dp[0][j] = j, dp[i][0] = i
dp[i][j] = min(dp[i-1][j]+1, dp[i][j-1]+1,
               dp[i-1][j-1] + (a[i-1] != b[j-1]))
```

표 전체는 O(mn) 시간과 공간을 쓴다. 한 행씩만 유지하면 공간은 O(min(m,n))으로 줄일 수 있다. 원문 Rust 구현은 한 열을 재사용하는 방식이며, UTF-8 문자열은 바이트 길이와 문자 개수가 다를 수 있어 실제 문자 단위 처리에서 인덱스 기준을 주의한다.

## 배열 상태를 한 번 훑어 찾기

최대 부분 배열 합은 현재까지의 접두합에서 가장 작은 이전 접두합을 빼는 방식으로 O(n)에 계산된다. 각 단계에서 현재 접두합을 먼저 후보에 반영하고, 그 다음 최솟값을 갱신한다. 원소는 `i32`, 길이는 최대 100만으로 가정해 접두합과 차이를 `i64`에 저장한다. 빈 입력에는 비어 있지 않은 부분 배열이 없으므로 `None`을 반환한다.

```rust
fn max_subarray(xs: &[i32]) -> Option<i64> {
    let first = i64::from(*xs.first()?);
    let (mut prefix, mut min_prefix, mut best) = (0_i64, 0_i64, first);
    for &x in xs {
        prefix += i64::from(x);
        best = best.max(prefix - min_prefix);
        min_prefix = min_prefix.min(prefix);
    }
    Some(best)
}
```

자릿수 벡터에 1을 더할 때는 오른쪽부터 9를 0으로 바꾸며 carry를 전파한다. 모든 자릿수가 9이면 맨 앞에 1을 추가한다. 순열 생성은 `swap`으로 현재 위치 후보를 고정한 뒤 재귀하고, 재귀에서 돌아오면 swap을 되돌려 다른 분기를 위해 상태를 복구한다.

## Python 슬라이스는 얕은 복사

`a[:]`는 새 바깥 컨테이너를 만들지만 중첩된 목록·딕셔너리는 같은 객체를 가리킨다. 따라서 안쪽 객체를 수정하면 원본과 복사본에 모두 보인다. `copy.deepcopy`는 중첩 객체까지 재귀적으로 복제하지만 메모리와 시간이 더 든다.

```python
import copy
original = [[1, 2], 3]
shallow = original[:]
deep = copy.deepcopy(original)
shallow[0].append(9)
assert original[0] == [1, 2, 9]   # 안쪽 목록 공유
deep[0].append(7)
assert original[0] == [1, 2, 9]  # 깊은 복사와 독립
```

단순 정수·문자열을 바깥 리스트에서 다른 값으로 대입하는 것은 별개다. 리스트 컨테이너가 새로 생겼기 때문에 한쪽의 원소 슬롯 변경은 다른 쪽에 반영되지 않는다.

## 연습과 답

1. `"kitten"`과 `"sitting"`의 편집 거리는?
2. `xs[:]`는 100만 원소에서 비용이 0인가?

**답:** 1) 3회(치환 k→s, e→i, 마지막에 g 삽입). 2) 아니다. 새 리스트를 할당하고 원소 참조를 복사하므로 O(n) 시간·추가 공간이 든다.

## 용어

- **동적 계획법:** 작은 부분 문제의 답을 저장해 큰 문제를 해결하는 기법.
- **편집 거리:** 문자열을 다른 문자열로 바꾸는 최소 편집 연산 수.
- **얕은 복사:** 최상위 컨테이너만 복제하는 복사.
- **깊은 복사:** 내부 객체도 재귀적으로 복제하는 복사.

## 원문 출처

- [153709442](https://lvynote.blog.csdn.net/article/details/153709442) — Rust 편집 거리, 자릿수 올림, 최대 부분 배열, 순열.
- [152806869](https://lvynote.blog.csdn.net/article/details/152806869) — Python 슬라이스 및 얕은·깊은 복사의 객체 참조 차이.
