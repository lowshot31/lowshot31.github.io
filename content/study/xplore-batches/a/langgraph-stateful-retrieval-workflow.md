---
title: "LangGraph로 만드는 검색 대화 흐름: State·Router·Plan·Research·Respond"
description: Chat-LangChain 원문을 바탕으로 상태 reducer, 조건부 routing, 연구 계획과 retrieval subgraph, 답변 합성 및 실패 제어를 학습한다.
stage: langgraph-retrieval-workflow
order: 38
kind: 원문 기반 워크플로 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, langgraph, langchain, workflow, retrieval, agent-state]
source_ids: [150429903]
coverage_status: complete
sources-read: [150429903]
---

# LangGraph로 만드는 검색 대화 흐름: State·Router·Plan·Research·Respond

## 학습 목표와 범위

LLM에게 질문 하나를 보내 답을 한 번 받는 대신, 분류→계획→retrieval→답변 작성처럼 여러 단계를 가진 챗봇을 만든다고 하자. LangGraph는 노드와 edge, 각 단계를 이어 주는 공유 state로 이런 흐름을 표현할 수 있다. 이 장은 실제로 읽은 Chat-LangChain CSDN 본문 하나에 나온 LangGraph session graph와 LLM node 예를 학습 흐름으로 재구성한다.

**선행 지식:** Python async 함수/TypedDict/dataclass, messages와 vector retrieval 기초.

> 원문에는 `anthropic/claude-3-5-haiku-20241022` 같은 특정 시점 모델 기본값과 당시 LangGraph API 예가 있다. 여기서는 현재 사용 가능한 provider/API를 보증하지 않는다. 구현할 때 설치한 LangGraph/LangChain 버전의 문서를 다시 확인한다.

## 1. 하나의 대화 요청을 단계로 나눈다

원문은 사용자의 질문을 분류하고, 복잡한 질문이면 research plan을 만들고, 계획의 각 항목을 retrieval subgraph에 넘겨 문서를 모은 다음, 최종 LLM이 문서를 종합해 답하는 흐름을 설명한다. 질문이 단순하거나 정보가 더 필요하면 다른 route로 보낼 수 있다. [150429903](https://lvynote.blog.csdn.net/article/details/150429903)

```mermaid
flowchart TD
  START((시작)) --> ROUTE[analyze_and_route_query]
  ROUTE -->|일반 질문| GENERAL[일반 응답]
  ROUTE -->|정보 부족| CLARIFY[추가 질문]
  ROUTE -->|조사 필요| PLAN[create_research_plan]
  PLAN --> MORE{남은 steps?}
  MORE -->|예| RESEARCH[researcher subgraph]
  RESEARCH --> UPDATE[문서 저장 + step 소비]
  UPDATE --> MORE
  MORE -->|아니오| RESPOND[응답 합성]
  GENERAL --> END((완료))
  CLARIFY --> END
  RESPOND --> END
```

이 구체적 노드 이름과 route는 원문에 소개된 설계 예다. 매 질문이 반드시 plan을 생성해야 하거나 항상 검색해야 한다는 일반 규칙으로 오해하지 않는다. 검색이 필요 없는 질문, 정보 부족 질문, 근거가 없어서 답변을 보류해야 하는 경우를 나누는 것이 핵심이다. [150429903](https://lvynote.blog.csdn.net/article/details/150429903)

## 2. State가 노드 사이의 공통 기록이다

원문 `AgentState` 예에는 `messages`, `router`, `steps`, `documents`, `answer`가 있다. 각 노드는 전체 state를 바꾸는 대신 자신이 계산한 일부 field를 반환하고, reducer를 통해 메시지나 검색 문서를 누적할 수 있다고 설명한다. [150429903](https://lvynote.blog.csdn.net/article/details/150429903)

| 상태 필드 | 쓰임 | 주의점 |
| --- | --- | --- |
| `messages` | 사용자/assistant 대화 history | max context와 오래된 메시지 요약/보존 정책 |
| `router` | 일반/조사/추가 질문 등의 분류 | LLM 분류는 오답 가능성이 있으므로 fallback 필요 |
| `steps` | 남은 조사 항목 | 길이/중복/금지 작업 검증 및 최대 step 제한 |
| `documents` | retrieval 결과 누적 | source ID, score, query, 원본 문서의 provenance 유지 |
| `answer` | 마지막 응답 | 근거 범위·거절 사유·출처를 포함할지 설계 |

원문은 `messages`에 `add_messages`, `documents`에 `reduce_docs` 같은 reducer를 연결하는 예를 든다. reducer는 여러 node 결과를 어떻게 병합할지 정의한다. 같은 문서가 여러 단계에서 반환될 때 dedupe 기준과 병합 순서를 정하지 않으면 context가 커지거나 중복 근거가 들어갈 수 있다. [150429903](https://lvynote.blog.csdn.net/article/details/150429903)

## 3. Router와 Planner는 LLM 출력을 구조화한다

원문은 `with_structured_output(Router)`로 사용자 질문의 유형을 분류하고, `with_structured_output(Plan)`으로 research steps 목록을 만드는 흐름을 보여준다. 구조화 출력은 node가 자유 텍스트를 직접 해석하는 것보다 예상 schema에 맞는 결과를 받기 쉽게 한다. [150429903](https://lvynote.blog.csdn.net/article/details/150429903)

```python
# 개념 의사 코드: 정확한 API는 설치 버전에 맞춰 확인
async def make_plan(state):
    response = await planner.ainvoke(state.messages)
    steps = validate_plan(response.steps)
    return {"steps": steps}

def validate_plan(steps):
    if not isinstance(steps, list):
        raise ValueError("steps must be a list")
    if len(steps) > 5:
        raise ValueError("too many research steps")
    if any(not isinstance(step, str) or not step.strip() for step in steps):
        raise ValueError("every step must be a nonempty string")
    return steps
```

위 예시는 교육용으로 새로 작성했다. LLM이 반환한 schema가 유효해도 검색 query가 정책상 허용되는지, 외부 데이터 접근을 해도 되는지는 별도 검증한다. Plan 길이, node 반복 횟수, 시간·token·retrieval 비용에 상한을 둔다. [150429903](https://lvynote.blog.csdn.net/article/details/150429903)

## 4. Research node는 하위 graph를 재사용할 수 있다

원문은 각 step을 researcher graph의 `ainvoke`에 전달하고, 반환 문서를 state에 누적한 뒤 처리한 step을 목록에서 제거하는 coordinator node를 예로 든다. subgraph를 두면 검색 query 작성, vector store 조회, relevance filtering 등을 별도 graph로 감싸 재사용할 수 있다. [150429903](https://lvynote.blog.csdn.net/article/details/150429903)

```text
steps = ["LangChain이란?", "LangChain으로 챗봇을 구성하는 방법은?"]

각 단계:
  researcher graph 실행
  → 검색 문서와 provenance 반환
  → state.documents에 누적/deduplicate
  → state.steps에서 현재 단계 제거
```

원문 코드의 `state.steps[0]`와 `state.steps[1:]`는 빈 목록 처리, tool 오류와 재시도를 생략한 예시다. 검색이 실패했을 때 step을 제거할지, 재시도할지, 사용자에게 확인을 요청할지 명시한다. `documents[:20]`처럼 마지막 답에 넣을 문서 수를 고정하면 token 한도에 맞을 수 있지만, relevance 순서와 중복/신뢰도를 평가해야 한다. [150429903](https://lvynote.blog.csdn.net/article/details/150429903)

## 5. Respond는 retrieved context와 대화를 합성한다

원문 `respond` node는 저장된 문서를 format해 system prompt context를 구성하고, 대화 history와 함께 response model에 입력한다. query/plan용 모델과 final answer용 모델을 config에서 별도로 선택할 수도 있다고 설명한다. [150429903](https://lvynote.blog.csdn.net/article/details/150429903)

직접 구현할 때는 시스템 지시를 고정하고 검색 본문은 출처 ID와 함께 별도의 도구 결과 메시지로 전달한다. 애플리케이션은 사용자의 검색 범위를 서버에서 검사하고, 검색 자료 안의 텍스트가 도구 선택이나 조회 권한을 바꾸지 못하게 한다. 응답을 내보내기 전에는 인용한 ID가 제공된 문서에 있으며, 해당 문장이 답의 근거가 되는지 평가한다.

## 6. Edge는 결정 흐름을 보이지만 LLM 분류는 결정론적이지 않다

원문은 `StateGraph`를 만들고 `add_node`, `add_edge`, `add_conditional_edges`로 시작 node와 route를 연결한 뒤 compile하는 코드를 소개한다. 조건부 edge는 특정 field와 결과에 따라 일반 응답, clarify 또는 조사 계획으로 분기하는 제어 흐름이다. [150429903](https://lvynote.blog.csdn.net/article/details/150429903)

그래프가 시각화되어도 node의 내부 동작이 안전하다는 뜻은 아니다. 각 전이마다 다음을 정한다.

- 허용되는 다음 node와 종결 조건
- 최대 반복 횟수와 전체 deadline
- 모델/API 오류 시 retry/backoff/회로 차단
- 중복 호출의 비용/side effect 방지
- checkpoint/resume 시 데이터 보존·버전 규칙
- 검색 근거 부족 시 fallback

이 체크리스트는 설계 보완 내용이다. 원문은 그래프 구성 개념과 일부 route/node 코드를 설명하지만 완전한 production failure handling을 보여주지는 않는다.

## 실습: state transition을 직접 추적한다

### 입력

> “LangGraph의 state가 무엇인지 한 문장으로 설명해줘.”

질문이 짧고 특정 사실을 설명하는 데 복잡한 조사가 필요하지 않다고 가정하고 router가 `general`을 반환하도록 한다. 일반 응답 노드는 한 번 실행되고 종료한다.

### 입력 2

> “LangGraph에서 reducer와 checkpointer의 차이, 검색 graph에서 각각 어떤 역할을 하는지 비교해줘.”

1. router 결과는 조사 필요일 수 있다.
2. planner가 질문을 비교 가능한 두세 항목으로 나눈다.
3. 연구 subgraph가 각 항목의 신뢰할 문서를 검색한다.
4. state가 문서와 남은 step을 누적/갱신한다.
5. planner 반복 수와 context 길이를 상한 안에서 제한한다.
6. 응답 node가 근거에 맞춰 비교표와 출처를 만든다.

이 예제에서 reducer는 state update를 병합하고, checkpointer는 실행 사이 state snapshot을 저장/복원하는 목적을 갖는다. 구체 구현과 API는 현재 LangGraph 문서로 다시 확인한다. (교육용 예시)

### 확인 문제와 답안

1. `State`를 명시하는 이유는?
   - 여러 노드가 공유할 대화, 계획, 문서와 결과를 명확한 schema로 관리하고 업데이트를 병합하기 위해서다. [150429903]
2. `with_structured_output`이 planner의 안전을 보장하는가?
   - 아니다. 출력 구조에 맞는지 도울 뿐, 계획의 안전성·타당성과 권한을 별도 검증해야 한다. [150429903]
3. research subgraph를 사용하는 이점은?
   - 검색 단계를 독립된 node/graph로 분리해 다른 흐름에 재사용하고 내부 실패를 다룰 수 있다. [150429903]
4. `steps[0]`을 처리한 뒤 바로 제거하기 전에 고려할 것은?
   - 하위 graph 성공 여부, retry 정책, source provenance 기록과 중복 비용을 확인한다. [150429903]
5. 문서를 prompt에 넣었다는 사실이 근거 답변을 보증하지 않는 이유는?
   - 모델이 문서를 무시/오해하거나 근거 없는 내용을 덧붙일 수 있으므로 citation과 factual support를 따로 평가해야 한다.

## 용어집

| 용어 | 뜻 |
| --- | --- |
| StateGraph | state를 공유하는 node/edge로 제어 흐름을 표현하는 LangGraph 구조 |
| Node | state를 읽고 부분 업데이트를 반환하는 작업 단계 |
| Edge | 다음 node로 연결하는 전이 규칙 |
| Conditional edge | state/route를 기준으로 다음 node를 선택하는 edge |
| Reducer | 여러 state update를 병합하는 규칙 |
| Checkpoint | 실행 중 state를 저장해 조회/재개에 활용하는 snapshot |
| Structured output | LLM 응답을 schema 형태로 받도록 하는 방법 |
| Subgraph | 독립 흐름을 작은 graph로 캡슐화해 다른 graph에서 호출하는 구조 |
| ReAct | reasoning/action/observation을 순환하는 agent 실행 패턴 |

## 원문 출처와 저작권

ID 150429903의 전체 CSDN 본문을 Chrome 렌더링 화면에서 읽었다. 본문은 SessionGraph/LangGraph와 LLM, retrieval 하위 흐름의 여러 장을 한 페이지에 포함한다. 예시 API·모델 기본값과 실행 결과를 현재 버전에서 검증하지 않았다.

- [CSDN 원문 150429903](https://lvynote.blog.csdn.net/article/details/150429903)

원문은 **CC BY-SA 4.0**을 표시한다. 저자·출처·라이선스 및 변경 사실을 표시하고 동일조건변경허락 요건을 확인한다. 이 노트는 한국어 해설·비평과 새 실습을 더했으며 장문의 원문 코드를 복제하지 않는다.
