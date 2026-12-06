---
title: X-Plore 저장소 읽기 — 색인이 만들어지는 구조
description: README, 저장소 목록과 수집 스크립트를 실제 코드의 역할에 맞춰 해설한다.
stage: source-reading
order: 0
kind: 저장소 본문·코드 분석
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study]
parent: "[[01. Projects/X-Plore/X-Plore MOC]]"
created: 2026-12-06
---

# X-Plore 저장소 읽기 — 색인이 만들어지는 구조

X-Plore는 여러 분야의 학습 기록을 모은 저장소입니다. README의 중심은 분류별 기사 색인이고, 별도 파일에는 알고리즘 학습 방법과 GitHub 저장소 목록이 있습니다. 따라서 README에 적힌 링크 개수를 완성된 강의 수나 저장소에 포함된 본문 수로 해석하면 안 됩니다.

이 글에서는 파일의 실제 역할과 데이터를 옮길 때 필요한 검증을 설명합니다. 블로그의 단계별 학습 글은 이 주제들을 연결해 새로 작성한 한국어 실습입니다. 외부 기사 전문을 읽은 것처럼 내용을 만들어 넣지 않습니다.

## 저장소에서 확인한 구조

| 위치 | 실제로 담긴 것 | 읽는 관점 |
| --- | --- | --- |
| README.md | 분야별 기사 제목과 URL | 관심 분야와 선행 지식을 찾는 지도 |
| 알고리즘 학습 글 | 분류·복습·문제 풀이 학습법 | 자신의 문제 풀이 노트 구조에 적용 |
| repo/github_repos_cn.md | 개인 프로젝트와 포크의 소개·분류 | 직접 만든 것과 참고한 것을 구분 |
| scripts/generate_csdn_index.py | CSDN 분류·기사 목록 수집과 Markdown 생성 | 외부 데이터 수집과 실패 처리 |
| scripts/generate_repo_index.py | GitHub 저장소 정보 수집과 목록 출력 | 페이지네이션과 데이터 정규화 |
| scripts/enrich_cn_index.py | 기사 태그를 저장소 이름에 연결 | 규칙 기반 매핑과 누락 검증 |

## 기사 색인을 만드는 단계

수집 스크립트는 프로필 페이지의 초기 상태에서 분류 목록을 읽습니다. 분류에 속한 목록 페이지에서 기사 제목과 URL을 꺼내고, 이 결과를 Markdown 링크로 출력합니다. 저장소에 각 기사 본문을 내려받아 저장하는 과정은 이 스크립트의 역할에 포함되지 않습니다.

```text
프로필 분류 정보 → 분류별 목록 페이지 → 제목·URL 레코드
                                          ↓
                                  분류별 Markdown 색인
```

이 구조를 이해하면 무엇을 검증해야 할지 정할 수 있습니다. 목록 페이지에서 제목을 찾지 못한 경우와 실제로 글이 없는 경우를 구분해야 합니다. 요청 실패를 빈 배열로 처리하면 “아무것도 없음”과 “수집하지 못함”이 같은 결과가 됩니다.

## 학습 실습: 실패와 빈 결과를 구분하기

아래 코드는 원본 코드를 복사한 것이 아니라 이 차이를 설명하기 위해 작성한 예제입니다.

```javascript
function columnResult(id, articles, error = null) {
  if (error) return { id, status: 'failed', articles: [], error };
  return {
    id,
    status: articles.length ? 'collected' : 'empty',
    articles,
    error: null,
  };
}

const empty = columnResult('c0', []);
const failed = columnResult('c1', [], '요청 시간 초과');
if (empty.status === failed.status) throw new Error('실패를 빈 결과로 숨겼습니다');
console.log(empty.status, failed.status);
```

여기서 `failed`는 재시도하거나 사람이 확인할 대상으로 남습니다. `empty`는 요청이 성공했지만 현재 목록이 비어 있다는 뜻입니다. 데이터 수집 파이프라인에서는 정상 결과뿐 아니라 실패 상태도 산출물로 보존해야 합니다.

## 중복을 합쳐도 분류 관계는 남기기

고정 리비전의 README에는 82개 분류와 1,438번의 기사 링크 등장이 있습니다. URL을 기준으로 합치면 고유한 자료는 929개입니다. 같은 글이 다른 분류에 다시 나오는 것은 오류일 수도 있지만, 여러 주제를 연결한다는 뜻일 수도 있습니다.

```javascript
function mergeArticles(rows) {
  const merged = new Map();
  for (const row of rows) {
    const url = new URL(row.url).href;
    const article = merged.get(url) ?? { title: row.title, url, categories: new Set() };
    article.categories.add(row.category);
    merged.set(url, article);
  }
  return [...merged.values()].map(row => ({ ...row, categories: [...row.categories] }));
}

const result = mergeArticles([
  { title: '검색 실습', url: 'https://example.com/search', category: '검색' },
  { title: '검색 실습', url: 'https://example.com/search', category: 'RAG' },
]);
if (result.length !== 1 || result[0].categories.length !== 2) throw new Error('분류 유실');
```

하나의 URL을 한 번만 저장하고 분류는 집합으로 합쳤습니다. 원문 제목이 URL마다 다른 경우에는 별칭을 보존하거나 차이를 검토하는 추가 정책이 필요합니다.

이번 색인 점검에서는 줄이 나뉜 RAG 링크도 발견했습니다. 한 줄짜리 Markdown 링크만 가정하면 이 항목을 놓칩니다. 추출기를 작성한 뒤에는 추출기와 다른 방식으로 전체 URL 수를 비교해야 같은 가정을 반복하는 검사를 피할 수 있습니다.

## 저장소와 기사를 연결하는 규칙

보강 스크립트는 제목 앞의 태그와 저장소 이름을 비교하고, 별도의 대응표를 사용해 이름이 다른 프로젝트도 연결합니다. 이렇게 얻은 연결은 기사가 해당 프로젝트의 모든 기능을 검증했다는 뜻이 아닙니다. 제목 태그 기반의 연결이라는 근거 수준을 유지해야 합니다.

정확한 이름 비교와 접두어 비교를 섞으면 이름이 비슷한 프로젝트가 잘못 연결될 수 있습니다. 매핑 결과에 규칙의 종류를 기록하고, 하나의 태그가 여러 저장소에 대응하는 경우를 따로 검토하는 것이 좋습니다.

## 내 학습 노트에 적용하기

자료를 복사할 때 URL만 모으면 다시 읽을 이유가 보이지 않습니다. 한 주제를 선택한 뒤 설명, 최소 실행 예제, 실패하는 입력, 확인할 결과를 함께 적어 보세요. 자료의 제목과 본문에서 직접 확인한 사실도 구분합니다.

노트에는 출처 리비전, 확인한 파일, 자체 작성한 설명의 범위를 남깁니다. 원본이 바뀌면 파일 해시로 변경분을 찾고, 바뀐 글만 다시 검토하면 전체 목록을 모델에 반복해서 전달할 필요가 줄어듭니다.

## 출처와 검토 기준

- [X-Plore 고정 리비전](https://github.com/lvy010/X-Plore/tree/d45d18d05ac57df4050e87bbc1f5eeeb227c27c8)
- [기사 색인 생성 스크립트](https://github.com/lvy010/X-Plore/blob/d45d18d05ac57df4050e87bbc1f5eeeb227c27c8/scripts/generate_csdn_index.py)
- [저장소 수집 스크립트](https://github.com/lvy010/X-Plore/blob/d45d18d05ac57df4050e87bbc1f5eeeb227c27c8/scripts/generate_repo_index.py)
- [기사·저장소 연결 스크립트](https://github.com/lvy010/X-Plore/blob/d45d18d05ac57df4050e87bbc1f5eeeb227c27c8/scripts/enrich_cn_index.py)

검토일은 2026년 12월 6일입니다. 외부 기사 929개의 본문을 모두 검증하거나 번역한 결과가 아닙니다. 저장소에서 직접 확인한 구조를 해설하고, 실행 예제와 학습 본문은 별도로 작성했습니다.
