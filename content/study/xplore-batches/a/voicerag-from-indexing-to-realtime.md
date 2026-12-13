---
title: "VoiceRAG 구축 흐름: 지식 인덱싱·검색 도구·실시간 음성·배포"
description: Azure AI Search의 문서 분할과 embedding부터 RAG function tools, WebSocket 중계, React audio stream과 azd 배포 구조까지 공부한다.
stage: voicerag-realtime-rag
order: 36
kind: 원문 기반 시스템 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, voicerag, rag, azure-ai-search, websocket, realtime-audio]
source_ids: [152931623, 152932318, 152932852, 152933952, 152943475]
coverage_status: complete
sources-read: [152931623, 152932318, 152932852, 152933952, 152943475]
---

# VoiceRAG 구축 흐름: 지식 인덱싱·검색 도구·실시간 음성·배포

## 학습 목표와 범위

VoiceRAG는 음성 사용자 경험에 RAG를 연결한 구조다. 이 장은 실제로 읽은 다섯 편의 프로젝트 설명 본문을 연결해, 문서가 검색 index로 바뀌고, 모델이 tool을 호출하고, backend가 검색과 인용 정보를 중계한 뒤, 브라우저가 음성 응답과 출처 정보를 표시하는 흐름을 공부한다. Azure API·가격·리전·SDK schema는 시점이 바뀌므로 원문 예시를 현재 운영 권고로 일반화하지 않는다.

**선행 지식:** HTTP, WebSocket, JSON schema, embedding/vector search, React state와 Docker/cloud deployment의 기본 개념.

## 1. 한 번의 음성 질문이 통과하는 계층

원문 시리즈는 Azure AI Search에 문서 지식베이스를 만들고, RAG tool로 그 지식을 모델에 제공하며, RTMiddleTier가 브라우저와 Azure OpenAI Realtime API 사이 메시지를 중계하는 구조를 설명한다. 프론트엔드는 WebSocket event를 audio recorder/player와 연결하고, tool 응답의 source chunk를 화면에 표시한다. [152931623](https://lvynote.blog.csdn.net/article/details/152931623), [152932318](https://lvynote.blog.csdn.net/article/details/152932318), [152932852](https://lvynote.blog.csdn.net/article/details/152932852), [152933952](https://lvynote.blog.csdn.net/article/details/152933952)

```mermaid
flowchart LR
  DOC[Blob 문서] --> IDX[Indexer: split + embedding + index]
  IDX --> SEARCH[(AI Search index: chunk + vector + metadata)]
  MIC[브라우저 mic/audio chunks] -->|WebSocket| MID[RTMiddleTier]
  MID --> RT[Realtime model]
  RT -->|tool call: search(query)| MID
  MID --> SEARCH
  SEARCH -->|검색 chunk| MID
  MID -->|tool result| RT
  RT -->|audio delta + final response| MID
  MID -->|WebSocket events| UI[브라우저 재생 + transcript/source UI]
  MID -->|grounding/source event| UI
```

이 그림은 원문이 제시한 설계를 설명한다. 공개 저장소의 특정 revision을 열어 해당 코드가 실제로 일치하는지 audit하지 않았다.

## 2. 문서를 검색 가능한 chunk로 바꾼다

문서 pipeline 원문은 Blob Storage 데이터 소스, Azure AI Search index, skillset, indexer를 연결한다. Split skill로 문서를 작은 text chunk로 나누고, embedding skill이 각 chunk의 vector를 만들며, index projection이 chunk text·embedding·문서 제목을 target index에 넣는 구성을 예로 든다. [152931623](https://lvynote.blog.csdn.net/article/details/152931623)

```text
원본 파일
  → 문서 파싱 / 본문 추출
  → chunk 생성 (원문 예: maximum_page_length=2000, overlap=500)
  → embedding 계산
  → index에 chunk + vector + title 저장
  → query 시 text/vector/semantic 검색
```

원문의 2000 길이, 500 overlap, 검색 결과 수 5개, vector neighbor 수 50은 설정 사례다. 문서 언어, tokenizer, embedding 차원/모델, 서비스 quota, 검색 평가 데이터에 따라 chunk 크기와 검색 수를 조정해야 한다. 긴 overlap은 중복과 저장비용을 키울 수 있고, 짧은 chunk는 문맥을 잃을 수 있다. [152931623](https://lvynote.blog.csdn.net/article/details/152931623)

### 인덱싱 재현 체크리스트

- 원본의 mime type, 페이지 수와 추출 성공 여부를 기록한다.
- chunk의 원본 문서 ID와 위치 metadata를 보존한다.
- embedding deployment, 차원과 model revision을 index schema와 맞춘다.
- indexer 재실행/문서 수정/삭제 시 stale chunk 처리 정책을 확인한다.
- query/정답/관련 문서 집합으로 recall·precision과 latency를 측정한다.

이 체크리스트는 새로 작성한 학습 자료다. 원문은 index 생성과 vectorization 흐름을 설명하지만 이 평가 기준을 충분히 다루지는 않는다.

## 3. RAG tools는 검색과 출처 표시를 분리한다

원문은 모델에 두 function tool을 제공한다. `search(query)`가 index에서 관련 chunk를 찾아 모델에 반환하고, `report_grounding(sources)`가 모델이 사용했다고 말한 chunk ID를 다시 조회해 title/text를 프론트엔드로 전달하는 설계다. 시스템 지시는 “검색 결과를 근거로 답하고, source를 보고하라”고 요청한다. [152932318](https://lvynote.blog.csdn.net/article/details/152932318)

```text
사용자 질문
  → 모델이 search(query) 제안
  → backend가 query schema/권한 확인 후 AI Search 실행
  → 검색 chunk를 모델에 반환
  → 모델이 답변과 참조할 chunk ID를 제안
  → backend가 ID를 검증하고 metadata를 검색
  → answer + 검증된 source cards 전달
```

출처를 보고하라는 system instruction만으로 신뢰할 수 있는 grounding이 보장되지 않는다. 모델이 잘못된 ID를 고르거나 출처 내용을 잘못 해석할 수 있다. backend는 chunk ID를 실제 이번 검색 결과에 포함된 집합과 대조하고, 표시하는 source title/content는 ID로 직접 조회한 값을 사용한다. RAG는 답의 진실성을 자동 보증하지 않는다. [152932318](https://lvynote.blog.csdn.net/article/details/152932318)

원문 `report_grounding` 예시는 source ID들을 `OR` 문자열로 만들어 검색 쿼리로 전달한다. 실제로는 검색 query language와 필드 escape, 쿼리 유형, 결과 제한에 따라 exact id matching이 달라질 수 있다. 사용자/모델이 준 문자열을 query syntax로 직접 이어 붙이지 말고 SDK의 filter/exact match 방식을 확인한다. [152932318](https://lvynote.blog.csdn.net/article/details/152932318)

또한 검색 결과 문서에 공격적인 prompt 문구가 있더라도 이를 system instruction으로 승격하지 않는다. retrieved chunk는 untrusted input으로 다룬다. 이 보안 조언은 RAG 동작 설명의 보완이다.

## 4. RTMiddleTier는 두 WebSocket의 메시지를 중계한다

원문은 aiohttp 기반 RTMiddleTier가 브라우저 WebSocket과 Azure realtime endpoint 사이 연결을 만들고, 양방향 메시지를 병렬 전달하면서 특정 event를 가로채는 흐름을 보여준다. `session.update`를 수정해 tool schema와 system message를 주입하고, model의 function-call event를 받아 tool을 실행한 후 tool result를 모델에 되돌리는 예시가 있다. [152932852](https://lvynote.blog.csdn.net/article/details/152932852)

### 메시지 시퀀스

1. 브라우저가 `/realtime` WebSocket 연결을 연다.
2. backend가 인증/세션 권한을 확인하고 upstream realtime 연결을 만든다.
3. browser의 `session.update`를 검증한 뒤 system/tool 설정을 적용한다.
4. audio input chunk를 upstream에 전달한다.
5. model tool call event가 오면 도구명/인자를 schema와 allowlist로 확인한다.
6. Search tool을 실행하고 결과를 모델에 되돌린다.
7. 모델의 audio delta와 완료 event를 브라우저로 중계한다.
8. grounding metadata는 별도 event로 UI에 보낸다.

원문 snippet은 중계 코드의 개념 흐름이다. 예시에는 `msg`를 문자열과 message object처럼 혼용한 부분이 있어 그대로 실행할 코드로 보지 않는다. 실제 프로토콜에서는 disconnect/timeout/task cancellation, buffer backpressure, heartbeat, partial/final event ordering, tool failure를 처리해야 한다. WebSocket upgrade 전에 Origin/인증을 검사하고, 도구 인자에 대한 권한 검증은 모델 출력과 독립적으로 한다. [152932852](https://lvynote.blog.csdn.net/article/details/152932852)

## 5. React hook은 음성 상태와 event route를 묶는다

원문은 `useRealTime` hook으로 WebSocket을 만들고, `input_audio_buffer.append` event에 base64 audio chunk를 넣어 보내며, `response.audio.delta` event를 audio player에 전달하는 예를 보여준다. tool response event는 grounding sources state에 넣어 화면에 표시한다. 녹음 버튼을 켜면 session을 시작하고 recorder를 활성화하며, 끌 때 녹음을 멈추고 입력 buffer를 지우는 흐름도 나온다. [152933952](https://lvynote.blog.csdn.net/article/details/152933952)

```ts
// 개념 예시: 실제 payload와 event 이름은 현재 API schema 확인
switch (event.type) {
  case "response.audio.delta":
    player.enqueue(event.delta);
    break;
  case "extension.middle_tier_tool_response":
    setSources(validateSourceCards(event.tool_result));
    break;
  case "error":
    showRecoverableError(event);
    break;
}
```

event payload의 JSON parse는 실패할 수 있고, 재연결 뒤 session state가 초기화될 수 있다. 원문은 `shouldReconnect: () => true` 예를 들지만, reconnect 시 인증 갱신, 중복 오디오 전송, 이전 응답 audio 재생, pending tool 응답을 다루는 명시적 상태 모델이 필요하다. 또한 원문 App 예의 `isRecording && playAudio(...)` 조건은 사용자가 녹음을 끄는 순간 assistant audio 재생도 중단할 수 있으므로 녹음 상태와 재생 상태를 별도로 관리한다. [152933952](https://lvynote.blog.csdn.net/article/details/152933952)

## 6. Azure 배포는 편리함과 비용/삭제 범위를 함께 본다

원문은 Azure Developer CLI의 `azd auth login`, 환경 생성, `azd up`으로 Container Apps, AI Search, Azure OpenAI, Blob Storage 등을 만들고, post-provision hook에서 문서 업로드/indexing을 한다고 설명한다. `azure.yaml`, Dockerfile과 GitHub Actions 기반 `azd provision/deploy` 예도 나온다. [152943475](https://lvynote.blog.csdn.net/article/details/152943475)

이 단계는 실제 클라우드 리소스를 생성하고 과금할 수 있다. 배포 전에 subscription/region, SKU·quota, 데이터 위치, identity/role assignment, endpoint access, 비용 예산과 secret 경로를 검토한다. 원문 cost/서비스 구성은 시점의 설명이지 현재 가격 약속이 아니다. deployment hook에서 만든 `.env`나 자격증명이 repo artifact/log에 남지 않게 한다. [152943475](https://lvynote.blog.csdn.net/article/details/152943475)

`azd down`은 연결된 리소스를 삭제할 수 있는 명령으로 원문에 소개된다. 비용 정리 전에 삭제 범위와 보존할 데이터/인덱스/로그를 확인해야 한다. 이 노트는 어떤 Azure 명령도 실행하지 않았다. [152943475](https://lvynote.blog.csdn.net/article/details/152943475)

## 실습: 질문 하나를 end-to-end로 추적하기

질문: “우리 환불 정책에서 미개봉 상품의 환불 기간은 며칠인가요?”

1. 문서가 Blob에 있고, index에 chunk·vector·title·ID가 있는지 확인한다.
2. query embedding/text query가 관련 환불 chunk를 반환하는지 확인한다.
3. model tool call의 arguments가 schema를 만족하는지 검사한다.
4. backend가 실제 tool을 호출하고, 검색 결과 chunk ID 목록을 보관한다.
5. model이 답을 생성하면 source ID가 원래 검색 결과에 포함되어 있는지 검사한다.
6. source card는 model-generated title이 아니라 저장 index에서 조회한 metadata로 만든다.
7. 답의 음성과 화면 source card가 같은 request/response turn에 연결되는지 확인한다.
8. 네트워크 단절, 빈 검색 결과, malformed tool arguments, audio 재생 오류를 테스트한다.

이 실습은 시스템 검증 계획의 예다. 특정 Azure instance에서 실행/측정한 결과는 아니다.

### 확인 문제와 답안

1. 문서 chunk에 overlap을 사용하는 이유와 비용은?
   - 경계 사이 문맥 단절을 줄이려는 목적이지만 중복 저장과 embedding/search 비용이 늘 수 있다. [152931623]
2. `report_grounding`의 모델 출력만 믿으면 안 되는 이유는?
   - 모델이 검색되지 않은 ID를 선택하거나 source 의미를 잘못 설명할 수 있어, backend가 ID를 실제 retrieved set과 대조해야 한다. [152932318]
3. RTMiddleTier가 단순 proxy와 다른 역할은?
   - 일부 session/tool event를 검사/수정하고 tool 실행 및 결과 반환을 중재한다. [152932852]
4. 음성 입력과 음성 출력 상태를 한 `isRecording` boolean으로 관리하면 생길 수 있는 문제는?
   - 녹음 종료가 응답 재생 중단 조건으로 오용될 수 있고, pending/streaming/responding 상태를 구분하기 어렵다. [152933952]
5. `azd up`/`azd down`은 로컬 코드만 바꾸는가?
   - 아니다. cloud resources를 생성/변경/삭제할 수 있어 subscription, 비용, 삭제 대상, 보존 데이터를 먼저 점검한다. [152943475]

## 용어집

| 용어 | 뜻 |
| --- | --- |
| integrated vectorization | 검색 플랫폼이 document split, embedding, indexing을 연결해 자동화하는 구성 |
| chunk | 검색·모델 context에 넣기 위해 분리한 문서 조각 |
| embedding | 문서/질의를 벡터로 표현한 수치 배열 |
| indexer / skillset | 원문에서 문서를 처리해 검색 index로 만드는 작업과 처리 규칙 |
| grounding | 답변을 검색 결과 같은 근거 자료에 연결하는 것 |
| WebSocket | 한 연결에서 양방향 event를 지속적으로 주고받는 protocol |
| audio delta | 생성된 음성이 여러 작은 message로 나뉘어 오는 조각 |
| backpressure | 처리 속도보다 입력이 빨라질 때 buffer가 무한히 커지지 않게 제어하는 일 |
| azd | Azure Developer CLI. 프로젝트 선언을 바탕으로 resource provision/deploy를 돕는 도구 |

## 원문 출처와 저작권

다섯 편의 CSDN 본문을 Chrome 렌더링 화면에서 전체 확인하고 이 장으로 재구성했다. 프로젝트 코드 checkout, Azure 실제 배포, 검색 품질/가격/API 재현은 수행하지 않았다. 명령/설정은 원문 시점의 코드 예로만 다룬다.

| ID | 읽은 범위 | URL |
| --- | --- | --- |
| 152931623 | AI Search datasource/index/skillset/indexer 및 document vectorization | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/152931623) |
| 152932318 | search/report_grounding tools와 source retrieval | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/152932318) |
| 152932852 | RTMiddleTier WebSocket forwarding와 tool interception | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/152932852) |
| 152933952 | React `useRealTime`, audio/message event 흐름 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/152933952) |
| 152943475 | Azure Developer CLI, container, post-provision과 GitHub Actions | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/152943475) |

각 원문은 **CC BY-SA 4.0**을 표시한다. 저자·출처·라이선스와 변경 사실을 표시하고 동일조건변경허락 조건을 확인한다. 이 노트는 한국어 요약·비평·새 실습 자료를 더했고, 장문의 원문을 복제하지 않는다.
