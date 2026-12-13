---
title: Swarm의 에이전트·도구·상태 전달
description: 대화 조정자, 에이전트 정의, 공유 문맥, 도구 실행, 결과 객체와 에이전트 handoff를 한 흐름으로 학습한다.
stage: swarm-agents-tools-control-flow
order: 109
kind: 원문 기반 프레임워크 학습 노트
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, swarm, ai-agent, function-calling, state]
source_ids: [149199018, 149200700, 149205977]
coverage_status: complete
sources-read: [149199018, 149200700, 149205977]
---

# Swarm의 에이전트·도구·상태 전달

## 이 장에서 공부할 것

세 원문은 Swarm을 중심으로 대화 흐름, 에이전트의 역할/지시, 문맥 변수, Python 함수 호출, 구조화 결과, 에이전트 간 handoff, 최종 Response를 소개한다. Python 함수와 JSON 객체의 기본을 알면 읽을 수 있다. 글 속 API/코드는 교육용 단순화 예시로 다루고, 특정 라이브러리의 현재 상태나 production-ready 여부를 보증하는 것으로 보지 않는다. [원문 149199018](https://lvynote.blog.csdn.net/article/details/149199018) [원문 149200700](https://lvynote.blog.csdn.net/article/details/149200700) [원문 149205977](https://lvynote.blog.csdn.net/article/details/149205977)

## 1. Swarm과 Agent의 책임

149199018은 Swarm을 모델 호출, 대화 이력, 현재 활성 에이전트, 도구 실행과 종료 조건을 관리하는 조정자로 설명한다. Agent는 이름, instructions, 모델 설정과 사용 가능한 기능을 묶어 특정 역할을 나타낸다. 따라서 “어떤 모델을 호출할지”와 “대화 흐름을 어떻게 처리할지”를 분리해 볼 수 있다. 원문의 기본 코드에서는 run에 Agent와 메시지를 전달하고 Response를 돌려받는다. [원문 149199018](https://lvynote.blog.csdn.net/article/details/149199018)

    사용자 메시지 → 활성 Agent의 instructions + 대화 이력 → 모델 응답
        ↘ 도구 호출 요청이면 실행 및 결과 추가 ↗
        → 종료 조건 충족 시 Response 반환

원문은 여러 전문 Agent를 두고 필요에 따라 역할을 나누는 설계를 설명한다. 하나의 거대한 지시문에 모든 역할과 도구를 밀어 넣으면 서로 다른 지시가 경쟁할 수 있다. 다만 Agent 수를 늘린다고 정확도가 자동으로 좋아지지는 않는다. 각 역할의 입력·출력, 선택 기준, 전체 호출 비용과 실패 전파를 설계해야 한다. [원문 149199018](https://lvynote.blog.csdn.net/article/details/149199018)

## 2. Context Variables는 대화 실행 중 상태 전달용이다

149200700은 context variables를 실행 과정에서 컴포넌트가 읽고 갱신하는 Python 딕셔너리로 소개한다. 예를 들어 동적 instructions가 이름을 참조하고, 기능 함수가 사용자 ID를 읽을 수 있다. Swarm이 처음 전달된 문맥을 복제하고, 도구 결과에서 돌아온 변경을 반영해 마지막 Response에 넣는 예도 보여준다. [원문 149200700](https://lvynote.blog.csdn.net/article/details/149200700)

    context = {"locale": "ko-KR", "order_id": "ord-demo"}

위 값은 새로 만든 교육용 데이터다. 문맥 딕셔너리는 실행 상태를 전달하는 편리한 구조이지, 데이터베이스나 비밀 저장소가 아니다. 인증 토큰·비밀번호·결제정보를 모델 대화 기록이나 프롬프트에 그대로 넣지 않는다. 함수는 사용자 ID처럼 신뢰된 인증 계층이 확인한 값을 사용하고, 모델이 만든 인자를 권한 증명으로 간주하지 않는다.

원문 예시 중 로그인 함수에는 데모 자격 증명이 코드에 직접 들어간다. 그 문자열을 실제 계정 정보로 사용하거나 소스에 복사하면 안 된다. 학습에서는 가짜 사용자 ID와 mock 인증을 쓰고, 실제 인증은 적절한 서버 측 저장·검증 경계에서 처리한다. [원문 149200700](https://lvynote.blog.csdn.net/article/details/149200700)

## 3. Function 호출은 모델의 제안과 코드의 실행을 잇는다

149200700은 사용자 작성 Python 함수를 Agent에 연결하면 함수 이름·설명·타입 힌트가 모델이 이해할 도구 명세로 바뀌고, 모델이 호출을 제안하면 조정자가 해당 함수를 실행한 뒤 결과를 다시 대화에 넣는 흐름을 설명한다. 모델이 함수를 직접 실행하는 것은 아니다. 실행 권한을 가진 프로그램이 요청을 해석해 호출한다. [원문 149200700](https://lvynote.blog.csdn.net/article/details/149200700)

    사용자의 질문
       → 모델: get_weather(location="Seoul") 호출 제안
       → 앱: 함수·인자 검증 후 서비스 호출
       → 도구 결과를 대화에 추가
       → 모델: 사용자에게 결과 설명

이것은 새로 만든 흐름 예다. 날씨 조회와 달리 삭제·구매·송금·외부 메시지처럼 부작용이 있는 도구는 별도 허용 목록, 사용자 권한 확인, 인자 검증, 재시도/중복 방지, 감사 기록을 둔다. 도구를 Agent의 functions 목록에 넣었다는 사실만으로 권한이 정당화되지는 않는다.

원문은 함수가 context_variables를 받을 수 있으며, 해당 인자는 모델에게 노출되는 schema에서 숨기고 실행 시 주입할 수 있다고 설명한다. 그러나 이 동작은 프레임워크의 특정 구현 세부사항이다. 학습 예제를 실제 라이브러리에 적용하려면 버전과 최신 API를 확인한다. [원문 149200700](https://lvynote.blog.csdn.net/article/details/149200700)

## 4. Result, Handoff, Response

149205977은 Result 객체를 도구가 반환하는 구조화 결과로 소개한다. 본문 설명상 핵심 필드는 사용자/모델에 돌려줄 value, 갱신할 context_variables, 선택적 다음 Agent다. 문맥 갱신과 역할 전환을 문자열 결과 하나에 섞지 않고 명시할 수 있다. [원문 149205977](https://lvynote.blog.csdn.net/article/details/149205977)

    작업 완료 → Result(value=..., context_variables=...)
    전문 영역 이동 → Result(value=..., agent=target_agent)

위 표기는 개념 예이며 실제 생성자 호출이 아니다. Handoff는 활성 제어권을 다음 Agent로 넘기는 흐름이다. 반복적으로 서로를 호출하는 순환, 너무 잦은 전환, 문맥 누락을 막는 횟수 제한·전환 조건·trace가 필요하다. [원문 149205977](https://lvynote.blog.csdn.net/article/details/149205977)

Response는 한 번의 run이 만든 메시지 이력, 종료 시 활성 Agent, 최종 context variables를 묶어 반환하는 것으로 설명된다. 호출자는 마지막 문장만 꺼내지 말고 도구 호출 기록과 상태 변경을 살펴야 작업 결과가 실제로 완료됐는지 구분할 수 있다. 같은 페이지 뒷부분에는 muduo EventLoop 설명이 덧붙어 있으나 Swarm 튜토리얼 흐름과 직접 이어지지 않아 이 장의 범위에서는 제외한다. [원문 149205977](https://lvynote.blog.csdn.net/article/details/149205977)

## 연습 문제와 답

1. 모델이 “주문을 취소하겠다”고 응답했지만 도구 호출 기록이 없다. 취소가 완료되었다고 볼 수 있는가?  
   **답:** 아니다. 자연어 응답은 실행 증거가 아니다. 실제 도구 결과와 주문 서비스 상태를 확인한다.
2. 사용자 문맥에서 user_id를 받았다고 권한 검사가 끝난 것인가?  
   **답:** 아니다. 인증/인가 계층에서 해당 요청자가 그 사용자와 자원에 접근 가능한지 확인해야 한다.
3. Result가 단순 문자열보다 유용한 이유는?  
   **답:** 대화에 전달할 값, 문맥 갱신, 다음 Agent 선택을 구분해 명시할 수 있다.
4. Agent handoff에 안전장치가 필요한 이유는?  
   **답:** 순환 전환이나 과도한 호출을 방지하고, 실행 상한과 종료 조건을 보장해야 한다.

## 용어·출처·라이선스

- **Agent:** 역할 지시와 도구를 묶어 모델 호출을 구성하는 단위.
- **Context variables:** 한 번의 실행 흐름 안에서 컴포넌트 사이 상태를 전달하는 값.
- **Function/tool call:** 모델이 특정 도구와 인자를 사용하자고 요청하는 구조화 출력.
- **Handoff:** 대화 제어권을 다른 Agent에 넘기는 흐름.
- **Response:** 실행 중 대화 이력과 최종 상태를 담은 결과.

- [149199018 — Swarm과 Agent](https://lvynote.blog.csdn.net/article/details/149199018) — 본문 열람
- [149200700 — 문맥 변수와 Function 호출](https://lvynote.blog.csdn.net/article/details/149200700) — 본문 열람
- [149205977 — Result, Handoff, Response](https://lvynote.blog.csdn.net/article/details/149205977) — 본문 열람

세 페이지는 CC BY-SA 4.0을 표시했다. 원문 장문을 복사하지 않고 한국어로 재구성했으며, 새 개념 예와 연습을 추가했다.
