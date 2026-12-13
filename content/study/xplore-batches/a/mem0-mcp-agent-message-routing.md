---
title: "여러 에이전트가 도구를 요청하고 문맥을 공유하는 방식"
description: "Mem0와 MCP를 언급한 원문을 읽고 판단 에이전트, 도구, 중앙 라우터, 세션 상태의 경계를 실습한다."
stage: mem0-mcp-agent-message-routing
order: 46
kind: 원문 기반 에이전트 실습
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, agents, mcp, memory]
source_ids: [154122830]
coverage_status: complete
sources-read: [154122830]
---

# 여러 에이전트가 도구를 요청하고 문맥을 공유하는 방식

프로젝트 용어를 설명하는 도우미가 있다. 계획을 세우는 에이전트는 무엇을 찾아야 할지 결정하고, 조회 에이전트는 등록된 용어집을 읽는다. 원문은 이런 역할을 고유한 에이전트 ID로 구분하고, 애플리케이션의 중앙 브리지에서 메시지를 전달하는 구성을 제안한다. 메시지에 발신자와 수신자, 시각, 본문을 기록하면 어느 요청이 어느 작업으로 이어졌는지 추적할 수 있다. [lvy-의 CSDN 원문 154122830](https://lvynote.blog.csdn.net/article/details/154122830)

## 1. 라우팅과 도구 실행

먼저 브리지가 등록된 수신자를 찾는다. 다음으로 도구를 실행할 수 있는 주체인지 확인하고, 도구 인자의 자료형과 허용 범위를 검사한다. 실행 결과는 호출 성공 여부와 함께 돌려주면 다음 에이전트가 결과가 없는 상황과 실패를 구별할 수 있다. 예를 들어 용어가 없는 응답은 정상 완료지만, 권한이 없는 호출은 실패다.

원문은 `MCPBridgeClient`라는 클래스 이름이 들어간 의사 코드로 수신 처리를 나타낸다. 수신 메시지가 파이썬 딕셔너리라면 원문에 나오는 `message('type')`은 호출 오류를 내므로, 필요한 필드를 정의하고 키로 조회한다. 중앙 브리지의 메시지 필드는 이 예의 애플리케이션 계약이다. 공식 MCP에서 도구 접근을 연결할 때는 호스트 내부의 MCP 클라이언트가 서버와 통신하고, 서버가 도구와 입력 스키마를 제공한다. [MCP Python SDK의 역할과 도구 설명](https://py.sdk.modelcontextprotocol.io/get-started/first-steps/)

## 2. 세션 상태와 장기 기억

원문은 같은 `context_id`를 참조하는 에이전트들이 `session_state`를 공유하는 그림을 제시한다. 지금 처리 중인 요청 ID, 선택한 자료, 완료 여부처럼 작업을 이어가는 데 필요한 정보를 그 상태에 둘 수 있다. 운영 환경에서는 사용자가 입력한 ID만으로 상태를 불러오는 대신, 확인된 호출자에게 속한 세션인지 애플리케이션이 먼저 검사한다.

Mem0는 제목에 나오며, 원문 본문은 Mem0 SDK로 기억을 추가하거나 검색하는 방법까지 다루지 않는다. 현재 요청이 끝나도 남길 사용자 선호가 있다면 보존 기간과 조회·삭제 범위를 정한 별도 기억 저장 정책이 필요하다. Mem0를 쓸 경우 사용자 범위를 지정한 추가·검색 예시는 공식 문서에서 확인할 수 있다. [Mem0 Platform Quickstart](https://docs.mem0.ai/platform/quickstart)

## 3. 실습 · 승인된 에이전트의 용어 조회

아래 코드는 합성 용어집을 사용하는 독립 예제다. `caller`는 예제의 호스트가 이미 확인한 호출자이고, `recipient`와 `context_id`는 요청 내용이다. 세션이 있고 수신자와 호출자가 허용될 때만 도구 인자까지 검사한다. 인터넷이나 SDK 없이 실행할 수 있다.

```python
notes = {
    "session-01": {"RAG": "검색 결과를 근거로 답을 만드는 방식"},
    "session-02": {"RAG": "두 번째 세션에만 보이는 설명"},
}
participants = {
    "session-01": {"plan-agent"},
    "session-02": {"review-agent"},
}


def route(caller, message):
    session = message.get("context_id")
    if not isinstance(session, str) or caller not in participants.get(session, ()):
        return {"ok": False, "reason": "session_forbidden"}
    if message.get("recipient") != "glossary-agent":
        return {"ok": False, "reason": "recipient_unregistered"}
    body = message.get("body")
    if not isinstance(body, dict) or body.get("tool") != "lookup_term":
        return {"ok": False, "reason": "tool_unavailable"}
    term = body.get("term")
    if not isinstance(term, str) or not 1 <= len(term.strip()) <= 40:
        return {"ok": False, "reason": "invalid_term"}
    definition = notes[session].get(term.strip())
    return {"ok": True, "result": definition}


request = {
    "recipient": "glossary-agent",
    "context_id": "session-01",
    "timestamp": "2026-01-01T00:00:00Z",
    "body": {"tool": "lookup_term", "term": "RAG"},
}
assert route("plan-agent", request) == {
    "ok": True,
    "result": "검색 결과를 근거로 답을 만드는 방식",
}
assert route("plan-agent", {**request, "context_id": "session-02"}) == {
    "ok": False,
    "reason": "session_forbidden",
}
assert route("plan-agent", {**request, "body": {"tool": "lookup_term", "term": 17}}) == {
    "ok": False,
    "reason": "invalid_term",
}
```

실제로 메시지를 저장할 때는 검증한 호출자와 서버가 기록한 시각을 남긴다. 요청 본문의 시각은 입력값이므로 권한 판정에 사용하지 않는다. 정상 조회 결과가 `None`이면 등록된 세션에서 입력한 용어를 찾지 못했다는 뜻이다.

## 4. 검수할 것

- **라우팅.** 존재하지 않는 수신자와 수신자는 맞지만 세션 권한이 없는 요청이 어떻게 다른 결과를 내는지 확인한다.
- **관측.** 원문은 MCP Inspector를 디버깅 수단으로 언급한다. Inspector로 서버의 도구 호출과 결과를 확인하고, 중앙 브리지의 에이전트 라우팅은 별도 요청 ID와 호스트 기록으로 추적한다. [MCP TypeScript SDK의 Inspector 예제](https://ts.sdk.modelcontextprotocol.io/v2/get-started/first-server)
- **성능.** 원문에 나온 200ms와 초당 50건은 측정 환경과 부하 정의가 없는 예시 목표다. 측정 시에는 브리지 안에서 소비한 시간과 대기·도구 호출을 포함한 전체 요청 시간을 구별하고, 지연 백분위수와 처리량을 함께 기록한다.

## 연습과 해설

1. `plan-agent`가 `session-02`의 ID를 알고 있다. 같은 용어를 조회하면 무엇이 달라지는가? **해설.** ID를 아는 것만으로 열람 권한은 생기지 않는다. 코드가 해당 세션 참여자를 확인해 도구 실행 전에 요청을 거절한다.
2. 등록하지 않은 용어를 입력했을 때 바로 재시도할까? **해설.** `ok=True`와 `result=None`은 정상 조회 결과다. 표기나 학습 자료를 다시 선택할 수 있지만 일시적인 서버 오류로 분류해 반복할 이유는 없다.
3. 두 작업자가 한 세션 상태를 동시에 수정하면 무엇을 보완해야 할까? **해설.** 변경 전 상태 버전을 확인하고, 새 버전 저장이 확정된 뒤 결과를 반환한다. 저장 충돌을 모른 채 마지막 결과로 덮어쓰면 작업 일부가 사라질 수 있다.

## 출처와 열람 범위

본문 전체의 다섯 절을 읽고 한국어 해설을 작성했다. 실습 코드와 문제는 학습용으로 새로 작성했다. 원문 페이지에는 저자 lvy- 및 CC BY-SA 4.0이 표시된다. 원문을 재구성한 내용은 동일 라이선스로 제공한다. [CSDN 원문 154122830](https://lvynote.blog.csdn.net/article/details/154122830), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
