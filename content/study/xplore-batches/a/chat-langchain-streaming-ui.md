---
title: "Chat-LangChain UI: 메시지 상태와 이벤트 스트리밍"
description: Chat-LangChain UI 원문을 읽고 Next.js 컴포넌트, LangGraph event stream, 메시지 누적, API proxy의 책임과 누락된 오류 경로를 정리한다.
stage: chat-langchain-ui
order: 69
kind: 원문 기반 학습서
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, chat-langchain, langgraph, nextjs, streaming-ui, react]
source_ids: [150355225]
coverage_status: complete
sources-read: [150355225]
---

# Chat-LangChain UI: 메시지 상태와 이벤트 스트리밍

Chat-LangChain frontend 원문은 사용자의 메시지 입력, thread/run 시작, LangGraph event stream 수신, UI message state 갱신, Markdown 렌더링, Next.js API proxy를 설명한다. 본문은 서비스 전체가 아니라 UI 장 하나를 중심으로 하므로 retrieval/LLM/Weaviate backend의 구현을 확인한 것으로 간주하지 않는다. [150355225]

**선행 지식:** React state/context, async iterator, Server-Sent Events 또는 event streaming, HTTP proxy.

## 1. 요청부터 stream render까지

~~~mermaid
sequenceDiagram
  actor User
  participant UI as ChatLangChain
  participant Ctx as GraphContext
  participant Proxy as Next.js API route
  participant Graph as LangGraph service
  User->>UI: 질문 전송
  UI->>Ctx: HumanMessage 추가
  Ctx->>Proxy: thread/run stream 요청
  Proxy->>Graph: service request + server API key
  Graph-->>Proxy: event chunks
  Proxy-->>Ctx: event chunks 전달
  Ctx->>Ctx: assistant message 누적
  Ctx-->>UI: React state update
  UI-->>User: Markdown/참조/상태 표시
~~~

원문은 `GraphProvider`가 `messages`, `isStreaming`, `streamMessage`를 관리하고 `ChatLangChain`이 assistant-ui runtime과 `ThreadChat`을 구성하는 예시를 든다. 각 이벤트의 data에서 model stream chunk를 꺼내 message ID에 맞춰 누적하거나 새로운 `AIMessage`를 추가한다. [150355225]

## 2. 상태 계약과 스트림 처리

사용자 입력은 human message로 state에 추가되고, `client.runs.stream(threadId, "chat", { input, streamMode: "events" })`를 호출한다. 처리 중에는 streaming flag를 켜고 `finally`에서 끄는 흐름이다. Thread ID가 대화 상태와 server run을 잇는 식별자다. [150355225]

검토할 항목:

- 원문 `threadId!` non-null assertion은 thread가 아직 없는 경우 런타임 오류가 될 수 있다. create/resume thread 경로를 명확히 한다.
- 코드 예에 `runtime = { ..., isRunning: false }`가 고정되어 있지만 별도로 `isStreaming`이 존재한다. UI의 disabled/stop 상태가 실제 stream 생명주기와 연결되는지 점검한다.
- 이벤트 chunk가 text 외 metadata/tool-call/content block을 포함하면 문자열 연결만으로 충분하지 않을 수 있다.
- 중복 event ID, retry/resume, abort, component unmount, network disconnect 시 message가 중복되거나 반쪽 상태로 남지 않는지 본다.
- `finally`로 spinner를 끄더라도 오류를 사용자에게 표시하거나 retry할 수 있는 상태가 별도 필요하다.

원문 예는 chunk message ID를 비교한 뒤 이전 content와 새 content를 합치는 방식이다. 실제 LangChain `AIMessage` content는 문자열 외 multimodal content block일 수 있으므로, string concat이 모든 응답에서 올바르다고 일반화하지 않는다. [150355225]

## 3. API proxy는 단순 전달자가 아니다

원문 Next.js route는 `API_BASE_URL`로 요청을 전달하면서 server-side `LANGCHAIN_API_KEY`를 `x-api-key`에 넣고, 요청 method/body를 전달하며 response body와 status를 반환한다. [150355225]

보안/운영 검토:

- `API_BASE_URL`은 사용자가 바꿀 수 없는 server-side allowlisted URL로 관리한다.
- 허용 HTTP method와 path prefix만 전달한다. 무제한 proxy는 내부 endpoint 접근이나 privilege expansion 위험을 낳을 수 있다.
- 인증/사용자 권한, tenant isolation, rate limit, request body size, timeout, abort, content type를 확인한다.
- upstream response header를 그대로 전달하기 전에 hop-by-hop/security header, cookie, CORS 정책을 검토한다.
- stream을 buffer하지 않고 연결 종료까지 전달하는지, proxy/edge runtime이 stream을 보존하는지 실제 환경에서 검증한다.
- 사용자 메시지·retrieval context의 민감 정보가 logs/trace에 남지 않게 한다.

## 4. 메시지 렌더링과 출처 표시

원문은 assistant message를 MarkdownText로 표시하고, 구조상 selected documents/progress UI hook도 추가할 수 있음을 언급한다. Markdown renderer는 안전한 sanitizer, link protocol allowlist, code highlighting 정책을 적용한다. Citation UI가 있으면 답변 문장과 실제 retrieval source를 매핑하고, citation 없는 문장을 source-backed 답처럼 꾸미지 않는다. [150355225]

## 5. 학습 실습과 답

**실습:** stream이 중간에 끊겼을 때 대화를 재개할 수 있도록 state model을 만든다.

**답 예:** `threadId`, `runId`, server event cursor/sequence, message ID, partial content, status(`queued/running/complete/failed/cancelled`)를 분리해 저장한다. Event 처리 시 sequence/message ID로 idempotent하게 합치며, reconnect는 server protocol이 지원하는 resume 방식으로 한다. API가 재생성할 수 있는 상태와 browser memory만의 상태도 구별한다. 이 설계는 학습용 권고이지 원문 구현이라고 주장하지 않는다.

## 용어

| 용어 | 뜻 |
|---|---|
| Thread | 대화 메시지를 묶는 식별된 session |
| Run | graph가 한 요청을 처리하는 실행 단위 |
| Event stream | 실행 중 여러 상태/내용 조각을 순서대로 전달하는 통신 |
| Proxy | browser와 내부/API server 사이에서 제한된 요청을 중계하는 계층 |
| Markdown sanitizer | 사용자/모델 Markdown을 안전하게 HTML로 바꾸는 필터 |

## 출처 및 범위

- [150355225 — Chat-LangChain frontend UI](https://lvynote.blog.csdn.net/article/details/150355225): Next.js/React UI, GraphContext, stream events, message components, API proxy 예시.

이 장은 UI 원문만 전체 확인했다. 원문에 표시된 package/version 및 LangGraph client API의 현행성, 실제 배포 proxy 정책은 확인하지 않았다. 본문에서 라이선스 표기를 판독하지 못해 code block을 장문 재사용하지 않고 설명만 새로 썼다.
