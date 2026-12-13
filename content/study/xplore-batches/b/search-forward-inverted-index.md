---
title: "검색 인덱스 설계: 정방향 문서와 역색인"
description: 문서 ID, 정방향 저장소, 토큰화, 역색인 포스팅과 점수화를 작은 C++ 예제로 구현한다.
stage: search-index
order: 203
kind: 원문 기반 심화 교재
publish: true
source_ids: [143135574]
coverage_status: authored_from_read_bodies
---

# 검색 인덱스 설계: 정방향 문서와 역색인

## 검색을 두 단계로 나누기

검색 엔진의 인덱싱은 원문 문서를 조회 가능한 구조로 바꾸는 과정이다. 정방향 인덱스는 문서 ID에서 제목·본문·URL 같은 문서 정보를 찾는다. 역색인은 단어에서 그 단어가 등장한 문서 ID와 점수(posting)를 찾는다. 질의어를 토큰화하고 역색인에서 후보 문서를 모은 뒤, 정방향 인덱스에서 표시할 내용을 가져오면 된다.

원문은 각 문서를 `title`, `content`, `url`을 제어 문자 구분자로 이어 저장하고, 순서대로 벡터에 넣은 위치를 `doc_id`로 쓴다. 토큰별로 제목 출현은 본문 출현보다 높은 가중치를 둔다. 이 아이디어는 소형 데모에 적합하지만, 구분자 충돌·줄바꿈·Unicode 토큰화·동시성·랭킹 품질은 별도 설계가 필요하다.

## 데이터 모델

```cpp
#include <string>
#include <unordered_map>
#include <vector>

struct Document {
    std::string title, body, url;
};
struct Posting {
    std::size_t doc_id;
    double score;
};
std::vector<Document> documents;
std::unordered_map<std::string, std::vector<Posting>> inverted;
```

문서 `documents[i]`의 ID는 `i`로 정의했다. 인덱서가 문서를 추가할 때 이 규칙을 지키면 posting에서 찾은 ID를 벡터 위치로 그대로 사용할 수 있다. 문서를 삭제·재정렬한다면 ID를 영구 식별자처럼 취급할 수 없으므로 별도 매핑과 재색인이 필요하다.

토큰화는 언어마다 다르다. 영어는 공백·구두점 분리와 정규화가 기본이 될 수 있지만, 중국어는 단어 경계가 명시되어 있지 않아 `cppjieba` 같은 분절기를 활용할 수 있다. 원문은 제목과 본문을 각각 토큰화해 같은 단어의 제목 빈도와 본문 빈도를 따로 세고, 예시 가중치로 `10 × 제목 빈도 + 본문 빈도`를 적용한다. 이 수치는 교육용 출발점이지 보편적인 검색 랭킹 공식은 아니다. 한국어에서는 형태소 분석과 조사·어미 처리, 동의어·복합어 처리가 품질을 바꾼다.

## 새 문서 한 건 색인하기

아래는 정방향/역색인 관계를 보여주는 간단한 의사코드다. `tokenize()`는 언어별 분석기로 대체한다.

```text
id = documents.size
documents.push({title, body, url})
title_count = count(tokenize(title))
body_count  = count(tokenize(body))
for word in union(title_count.keys, body_count.keys):
    score = 10 * title_count[word] + body_count[word]
    inverted[word].push({doc_id: id, score})
```

질의 `"index"`가 들어오면 `inverted["index"]`의 posting을 읽어 점수 내림차순으로 정렬한다. 각 posting의 `doc_id`로 `documents[id]`를 조회하면 결과 제목과 URL을 얻는다. 실제 제품에서는 TF-IDF/BM25류 랭킹, 필드 길이, stopword, 언어별 analyzer, 필터링을 고려할 수 있다.

## 저장 형식이 필요한 이유

구분자로 세 문자열을 합치는 형식은 간단하지만 필드 안에 구분자 문자가 등장하면 파싱이 모호해진다. `getline` 결과의 필드 개수가 정확한지 검사하고, 실패하면 해당 레코드를 조용히 오염시키지 말고 오류로 보고한다. 견고한 저장은 JSON Lines, 길이 접두사, 바이너리 스키마처럼 이스케이프 규칙이 있는 형식을 사용한다. 한 줄을 읽을 때 개행이 제거되므로 문서 본문의 줄 구조를 보존하려면 원문과 저장 규칙을 따로 정한다.

인덱스 생성은 같은 입력이 같은 결과를 내는지 확인해야 한다. 토큰 정규화(대소문자, Unicode), 중복 토큰 빈도, 빈 토큰, 잘못된 레코드, 빈 문서를 테스트한다. 한 프로세스에서 여러 문서를 동시에 색인하면 공유 맵에 대한 동기화가 필요하며, 형태소 분석기 객체의 스레드 안전성도 확인한다.

## 연습과 답

1. 역색인 posting에 문서 본문을 전부 복사하지 않고 ID만 저장하는 장점은?
2. 제목에 `index`가 2회, 본문에 3회 나오면 교육용 점수는 얼마인가?
3. 한 문서가 삭제된 뒤 벡터를 당겨 정리하면 어떤 불변식 문제가 생기는가?

**답:** 1) 중복 저장을 줄이고 역색인과 문서 저장소를 분리한다. 2) `10×2+3=23`. 3) 기존 posting의 ID가 다른 문서를 가리키게 될 수 있으므로 재작성하거나 안정 ID→문서 위치 매핑을 둬야 한다.

## 용어

- **정방향 인덱스**: 문서 ID → 문서 원본/메타데이터.
- **역색인**: 토큰 → 토큰이 나타난 문서 posting 목록.
- **Posting**: 문서 ID와 빈도·가중치 등 검색 정보를 담은 항목.
- **토큰화/분절**: 문자열을 검색 단위로 나누는 과정.
- **스키마**: 저장 필드의 의미와 인코딩 규칙.

## 원문 출처

- [143135574 — Boost 검색 엔진의 문서 인덱싱과 cppjieba 역색인](https://lvynote.blog.csdn.net/article/details/143135574)
