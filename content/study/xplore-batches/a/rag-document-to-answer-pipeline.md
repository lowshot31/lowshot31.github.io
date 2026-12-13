---
title: "RAG 문서에서 답변까지: 파싱·chunk·FAISS/BM25·검색·LLM"
description: PDF를 document chunk로 만들고 vector/BM25 index에 넣어 검색·재정렬·답변하는 전체 흐름과 원문 구현의 불일치를 분석한다.
stage: rag-document-pipeline
order: 46
kind: 원문 기반 AI 시스템 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, rag, information-retrieval, faiss, bm25, embeddings, pdf-parsing]
source_ids: [149415202, 149418311, 149420380, 149426037]
coverage_status: complete
sources-read: [149415202, 149418311, 149420380, 149426037]
---

# RAG 문서에서 답변까지: 파싱·chunk·FAISS/BM25·검색·LLM

RAG(Retrieval-Augmented Generation)는 문서에서 근거를 먼저 찾고, 검색 결과를 LLM에 전달해 답변을 생성하는 시스템 구성이다. 검색 품질은 문서 parsing, cleaning, chunking, 색인, retrieval이 일관되게 이어지는지에 달려 있다. 이 장은 RAG-Challenge-2를 설명하는 네 CSDN 본문을 전체 읽고 data flow로 재구성했다.

**학습 목표**

- Pipeline orchestrator가 parsing, preprocessing, indexing, question answering을 조정하는 방식을 설명한다.
- PDF text/table을 구조화하고 chunk에 출처 metadata를 붙이는 이유를 이해한다.
- BM25와 dense vector 검색, candidate reranking의 차이를 설명한다.
- 원문 예제 사이 schema mismatch, score 방향, API 불일치를 찾는다.

**선행 지식:** Python, JSON, embedding, cosine/dot product, CLI, LLM API 호출 기초.

> **범위:** 네 원문의 코드와 pipeline 설명을 바탕으로 재구성했으며 대상 저장소에서 실행 검증하지 않았다. API version, embedding 차원, 성능 수치, parser 설정을 보장하지 않는다. 출처 metadata 보존은 이 장의 설계 제안이다.

## 1. 전체 pipeline

원문은 Pipeline Orchestrator가 CLI에서 PDF parse와 report processing을 실행해 parser, formatter, chunker, vector/BM25 ingestion을 조정한다고 설명한다. 질문이 오면 query를 BM25/vector로 검색하고, HybridRetriever가 vector 후보를 LLM reranker에 전달하며, retrieved context를 LLM interaction layer에 보낸다. [149415202](https://lvynote.blog.csdn.net/article/details/149415202) [149418311](https://lvynote.blog.csdn.net/article/details/149418311) [149420380](https://lvynote.blog.csdn.net/article/details/149420380) [149426037](https://lvynote.blog.csdn.net/article/details/149426037)

~~~mermaid
flowchart LR
  PDF[PDF reports] --> PARSE[parse text tables page refs]
  PARSE --> CLEAN[clean and merge]
  CLEAN --> CHUNK[split + provenance]
  CHUNK --> VEC[embedding + FAISS]
  CHUNK --> LEX[tokenize + BM25]
  QUERY[User question] --> RETR[vector candidates]
  QUERY --> EXACT[separate lexical search]
  VEC --> RETR
  LEX --> EXACT
  RETR --> RERANK[rerank vector candidates]
  RERANK --> PROMPT[LLM with evidence]
  PROMPT --> ANSWER[answer + citations]
~~~

단계 간 산출물 계약이 다음 단계 입력이다. parse JSON의 page/table schema가 formatter, ingestion, retrieval에서 일치해야 한다. document ID/hash, chunk ID, page를 양쪽 index에서 같은 방식으로 참조하지 않으면 점수는 받아도 원문 근거를 찾지 못한다. [149415202](https://lvynote.blog.csdn.net/article/details/149415202) [149420380](https://lvynote.blog.csdn.net/article/details/149420380) [149426037](https://lvynote.blog.csdn.net/article/details/149426037)

## 2. PDF parsing과 문서 정리

원문 parser 글은 Docling으로 text, table, image 등을 추출하고 page/block/table 구조를 JSON으로 만드는 구성을 설명한다. 원시 PDF의 복잡한 layout 때문에 copy/paste만으로는 표와 제목의 의미가 깨질 수 있다는 문제를 다룬다. [149418311](https://lvynote.blog.csdn.net/article/details/149418311)

~~~json
{
  "document_id": "stable-document-id",
  "pages": [
    {
      "page": 5,
      "blocks": [
        {"type": "heading", "text": "2023 annual results"},
        {"type": "paragraph", "text": "Revenue increased ..."}
      ],
      "tables": [
        {"table_id": "t-5-1", "markdown": "| Quarter | Revenue |"}
      ]
    }
  ]
}
~~~

이는 **교재가 새로 만든 통합 schema**다. 원문 parser 출력은 content array 형태로 보이고 후속 formatter/ingestion은 content.pages 또는 content.chunks를 참조하는 등 서로 다른 JSON shape를 쓴다. 실제 코드에서는 typed schema와 stage 간 변환/version을 명시한다. [149418311](https://lvynote.blog.csdn.net/article/details/149418311) [149420380](https://lvynote.blog.csdn.net/article/details/149420380) [149426037](https://lvynote.blog.csdn.net/article/details/149426037)

원문은 OCR noise를 정리하고 heading·paragraph·table 설명을 연결하며 표를 LLM으로 자연어 설명으로 직렬화하는 방법을 소개한다. LLM 설명이 숫자·단위·행 관계를 보존했다는 보장은 없다. 원 table/cell 위치와 생성된 설명을 함께 보관하고, 변환 사실을 기록하며 값·단위 보존을 표본 검수한다. [149420380](https://lvynote.blog.csdn.net/article/details/149420380)

Docling API/옵션, OCR 설정과 async/multithread 처리 설명은 버전별로 확인해야 한다. 원문 snippets는 현재 package API 호환성이나 실제 OCR 정확도를 검증하지 않았다. [149418311](https://lvynote.blog.csdn.net/article/details/149418311)

## 3. Chunking과 provenance

원문은 section heading을 Markdown으로 만들고 관련 문단·표 설명을 정리한 뒤 recursive splitter로 페이지 text를 chunk로 나눈다. overlap을 두고 page metadata와 table/text type을 유지하는 방식도 설명한다. [149420380](https://lvynote.blog.csdn.net/article/details/149420380)

~~~text
문서 heading과 문단 정리
→ 논리적 경계에서 chunk 분할
→ 각 chunk에 document_id, page, chunk_id 저장
~~~

chunk size와 overlap은 고정된 최적값이 아니다. 짧으면 정의·조건이 잘리고, 길면 검색 결과가 넓고 모호해진다. 문장·표·heading 경계를 반영하고 평가 질문에서 recall/precision 및 context 비용을 측정한다. 페이지별 분할은 페이지를 넘어 이어지는 표/문맥을 놓칠 수 있다. [149420380](https://lvynote.blog.csdn.net/article/details/149420380)

## 4. BM25와 dense vector 색인

BM25는 lexical token과 term statistics를 이용한 검색이고, dense vector는 embedding 근접도로 의미가 유사한 chunk를 찾는다. 두 방식은 다른 신호이므로 함께 보완적으로 쓸 수 있다. [149420380](https://lvynote.blog.csdn.net/article/details/149420380)

| 방식 | 잘 맞는 질의 | 주의 |
| --- | --- | --- |
| BM25 | 정확한 회사명·용어·숫자·식별자 | tokenizer와 언어 처리 영향 |
| Dense vector | 동의 표현, 의미 유사한 자연어 질의 | 정확한 code/희귀 숫자 놓칠 수 있음 |
| Rerank | 후보 간 query relevance 재평가 | 초기에 후보에 없던 정답은 복구 못함 |

원문 BM25 example은 단순 split()으로 tokenization 한다. 이는 중국어/한국어, 기호·숫자·복합어에 적합하다고 볼 수 없다. 실제 corpus 언어에 맞는 analyzer와 정규화를 평가한다. [149420380](https://lvynote.blog.csdn.net/article/details/149420380)

Vector ingestion 예시는 OpenAI embeddings와 FAISS IndexFlatIP를 사용한다. Inner product를 cosine similarity처럼 해석하려면 normalization이 필요하다. model의 실제 반환 차원과 index dimension을 맞추고, embedding model/version/dimension/normalization/metric을 색인 metadata로 저장한다. retrieval 원문은 embedding model 차원을 고정 1536으로 설명하지만 실제 dimension은 model/API 설정으로 확인해야 한다. [149420380](https://lvynote.blog.csdn.net/article/details/149420380) [149426037](https://lvynote.blog.csdn.net/article/details/149426037)

외부 임베딩 API를 쓰면 색인을 만드는 시점에 문서 조각이 이미 제공자에게 전송될 수 있다. 임베딩과 답변 생성을 각각 어디서 처리하는지 기록하고, 승인된 문서만 전송하거나 필요한 경우 내부 임베딩 모델을 사용한다.

FAISS row index와 chunk metadata mapping을 저장하지 않으면 index rebuild 후 잘못된 text를 반환할 수 있다. stable chunk ID, document/page/text store를 함께 저장하고 out-of-range나 FAISS의 -1 결과도 처리한다. [149420380](https://lvynote.blog.csdn.net/article/details/149420380) [149426037](https://lvynote.blog.csdn.net/article/details/149426037)

원문은 BM25 object를 pickle로 저장하고 pickle.load로 다시 읽는 예를 보여준다. 신뢰할 수 없는 pickle 파일을 load하면 임의 코드가 실행될 수 있으므로 build origin/무결성을 제한하고, 공유 artifact에는 안전한 serialization을 고려한다. [149420380](https://lvynote.blog.csdn.net/article/details/149420380) [149426037](https://lvynote.blog.csdn.net/article/details/149426037)

## 5. Retrieval과 reranking

원문은 BM25Retriever가 lexical score를 내고 VectorRetriever가 query embedding으로 FAISS 검색을 수행하며 HybridRetriever가 vector 후보군을 LLMReranker에 전달하는 구조를 설명한다. [149426037](https://lvynote.blog.csdn.net/article/details/149426037)

예시 HybridRetriever의 재정렬 후보는 벡터 검색 결과다. BM25와 `IndexFlatIP`의 내적 점수는 보통 높은 값이 상위에 오지만 척도가 다르다. L2 거리는 낮을수록 상위에 온다. 두 검색 결과를 결합할 때는 검증 데이터로 점수 보정을 하거나 순위에 기반해 결합한다. [149426037](https://lvynote.blog.csdn.net/article/details/149426037), [FAISS 검색 지표 문서](https://github.com/facebookresearch/faiss/wiki/MetricType-and-distances)

원문 사용 예시는 reranking 후보 10개, simplified implementation은 28개, default final top_n은 6개라고 적어 값이 서로 다르다. 실제 설정은 코드/config에서 정한다. [149426037](https://lvynote.blog.csdn.net/article/details/149426037)

- BM25 score는 보통 높은 값이 더 relevant하다고 정렬하지만 원문은 결과 key 이름으로 distance를 쓴다.
- FAISS L2 distance는 낮을수록 가까운 값이다. Inner product는 metric과 normalization에 따라 해석한다.
- 원문 vector distance 예시 0.92, 0.88, 0.80은 첫 항목이 가장 큰 순으로 정렬된 듯 보이지만 이를 “distance”로 설명한다. score 방향을 코드로 확인한다.
- Reranker score가 0.98이라 해도 답변 확률 98%라는 뜻은 아니다.

~~~python
# 교육용 의사 코드: metric 방향과 evidence id를 분명히 한다.
vector_hits = vector_index.search(query_vector, k=30)
candidate_ids = [hit.chunk_id for hit in vector_hits]
ranked = reranker.score(query, load_chunks(candidate_ids))
final_context = ranked[:6]
~~~

reranker는 후보 순서를 바꿀 뿐이다. 초기 top-30에 정답이 없으면 검색은 실패한다. Retrieval recall@K, reranking nDCG/MRR, answer citation accuracy를 분리해 평가한다. [149426037](https://lvynote.blog.csdn.net/article/details/149426037)

## 6. LLM adapter와 Pipeline orchestrator

원문은 APIProcessor가 OpenAI, IBM 등 provider 차이를 adapter로 숨기고 key, response parsing, structured output을 다룬다고 설명한다. Pipeline CLI는 PDF parse, report processing, question processing을 실행하고 RunConfig로 table serialization이나 parent document retrieval 설정을 바꾼다. [149415202](https://lvynote.blog.csdn.net/article/details/149415202) [149418311](https://lvynote.blog.csdn.net/article/details/149418311)

원문 설명과 code example은 다르게 보이는 부분이 있다.

- Structured response example은 is_structured와 response_format을 전달하지만 OpenAI adapter snippet은 system/user message만 구성하고 이 옵션을 API request에 넣지 않는다.
- 설명은 retry/rate limiting을 언급하지만 snippet에는 timeout/backoff/status handling이 보이지 않는다.
- provider factory는 openai/ibm만 보이고 미지원 provider와 secret 누락 처리는 불명확하다.
- model name example은 작성 시점 값이며 현재 API 호환성을 보장하지 않는다.

실제 adapter contract는 timeout, retryable error, rate limit, token budget, schema validation, refusal/empty output을 명시한다. API key는 secret storage에서 공급하고 prompt, retrieved document, completion을 로그에 남길 때 민감정보를 제한한다. [149418311](https://lvynote.blog.csdn.net/article/details/149418311)

Pipeline orchestrator는 indexing과 query-answering 상태를 구분하고 어떤 config/index version으로 응답했는지 기록해야 한다. 원문은 merge→chunk→vector DB 흐름을 설명하지만 partial failure, 재실행, index 교체의 transaction semantics는 상세히 보이지 않는다. [149415202](https://lvynote.blog.csdn.net/article/details/149415202)

## 7. 근거 있는 답변

검색된 chunk를 prompt에 넣는 것만으로 정답성이 자동 보장되지 않는다. 원문은 Pydantic structured output을 소개하지만 예시는 retrieval evidence와 연결되지 않는다. RAG 답변에서는 다음 항목을 유지한다. [149418311](https://lvynote.blog.csdn.net/article/details/149418311) [149415202](https://lvynote.blog.csdn.net/article/details/149415202)

- 각 수치/주장에 document, page, chunk ID를 연결한다.
- 근거가 부족하면 답을 보류한다.
- reranker score를 사실 confidence로 오해하지 않는다.
- schema validation과 citation/evidence validation을 따로 한다.
- retrieved document 안의 prompt injection을 trusted instruction처럼 따르지 않는다.
- table serialization 설명과 원본 표를 구분한다.

## 연습 문제와 답

1. parser output은 content page list인데 ingestion은 content.chunks를 읽는다. 먼저 무엇을 해야 하는가?
   - stage 간 schema contract와 변환기를 명시하고 입력 검증을 추가한다. [149418311](https://lvynote.blog.csdn.net/article/details/149418311) [149420380](https://lvynote.blog.csdn.net/article/details/149420380)
2. table-to-text 설명에서 매출 단위가 빠졌다. 어떤 위험인가?
   - 숫자가 같아도 의미 규모가 틀린다. 원표 및 cell metadata와 연결해 단위 보존을 검사한다. [149420380](https://lvynote.blog.csdn.net/article/details/149420380)
3. BM25 score와 FAISS L2 distance를 더해도 되는가?
   - 안 된다. score meaning/range/direction이 다르므로 rank fusion이나 calibration을 사용한다. [149426037](https://lvynote.blog.csdn.net/article/details/149426037)
4. Reranker가 검색 후보에 없는 정답을 만들 수 있는가?
   - 아니다. 초기 retrieval recall을 개선하고 평가해야 한다. [149426037](https://lvynote.blog.csdn.net/article/details/149426037)
5. 사용자가 업로드한 .pkl을 곧장 load해도 되는가?
   - 안 된다. trusted artifact만 load하거나 안전한 serialization을 쓴다. [149420380](https://lvynote.blog.csdn.net/article/details/149420380)
6. response_format 인자가 함수에 전달됐다고 structured output이 보장되는가?
   - 아니다. 실제 API request에 schema가 들어가고 반환값이 검증되는지 확인한다. [149418311](https://lvynote.blog.csdn.net/article/details/149418311)

## 용어집

| 용어 | 뜻 |
| --- | --- |
| RAG | 검색 근거를 generation model에 전달하는 구성 |
| Chunk | retrieval 단위로 분할한 문서 구간 |
| Embedding | text를 vector로 바꾼 수치 표현 |
| FAISS | dense vector search를 위한 library |
| BM25 | lexical term과 통계를 이용한 ranking 방식 |
| Candidate retrieval | reranking 전 넓은 검색 결과 확보 |
| Reranker | query와 검색 후보의 관련도를 다시 매기는 모델 |
| Provenance | 답변 근거의 원문·페이지·변환 이력 |
| Inner product | vector 원소 곱의 합. cosine과 같으려면 normalization 필요 |
| Recall@K | 관련 문서 중 top-K에 포함된 비율 |
| Prompt injection | retrieved/user content가 model instruction을 바꾸려 시도하는 입력 |

## 원문 출처 및 검토 범위

아래 네 CSDN 본문을 Chrome 렌더링 페이지에서 모두 읽었다. Pipeline orchestration, LLM/PDF parser, document preparation/indexing, retrieval 내용을 한국어로 구성하고 schema/score/API 불일치와 pickle/provenance 위험을 검토했다. CSDN 페이지의 라이선스 표시는 본문 범위에서 판독하지 못했으므로 재배포 전에 저작권 조건을 확인한다.

- [CSDN 원문 149415202 — RAG pipeline orchestrator](https://lvynote.blog.csdn.net/article/details/149415202)
- [CSDN 원문 149418311 — LLM interaction/PDF parser](https://lvynote.blog.csdn.net/article/details/149418311)
- [CSDN 원문 149420380 — preparation/chunking/vector·BM25 ingestion](https://lvynote.blog.csdn.net/article/details/149420380)
- [CSDN 원문 149426037 — BM25/vector/hybrid retrieval](https://lvynote.blog.csdn.net/article/details/149426037)
