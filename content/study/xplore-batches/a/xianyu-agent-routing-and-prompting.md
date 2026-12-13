---
title: "XianyuAutoAgent: 의도 라우팅과 프롬프트 계층 읽기"
description: XianyuAutoAgent 원문 두 편의 main coordinator, expert routing, prompt configuration을 학습하고 자동 판매 응답의 사실성·동의·플랫폼 규칙을 점검한다.
stage: xianyu-agent-routing
order: 72
kind: 안전 경계 표시 원문 학습서
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, xianyu-autoagent, intent-routing, prompt-design, multi-agent, automation]
source_ids: [148656915, 148657183]
coverage_status: complete
sources-read: [148656915, 148657183]
---

# XianyuAutoAgent: 의도 라우팅과 프롬프트 계층 읽기

이 장은 XianyuAutoAgent 설명 원문 두 편에서 확인한 expert agent 구성, 의도 분류, role prompt, main coordinator를 한 흐름으로 설명한다. 실제 플랫폼 계정 자동화, 구매자 사칭, 승인 없는 메시지 발송을 위한 실행 절차는 제공하지 않는다. 자동응답을 운영한다면 플랫폼 약관, 사람의 검토 가능성, 메시지 전송 동의와 정확성 정책을 먼저 확인한다. [148656915] [148657183]

**선행 지식:** classification, system/user message, async message processing, product catalog data.

## 1. 메시지를 역할별 agent로 분리한다

원문은 XianyuReplyBot이 새 사용자 메시지·상품 설명·대화 history를 받고, IntentRouter가 tech, price, default 같은 category를 고른 후 TechAgent/PriceAgent/DefaultAgent에 넘기는 구조를 설명한다. 별도 ClassifyAgent가 규칙에 맞지 않는 문장을 LLM으로 분류할 수 있다. [148656915]

~~~mermaid
flowchart LR
  MSG[들어온 메시지] --> HIST[대화 context 요약]
  HIST --> RULE[규칙 기반 intent 검사]
  RULE -->|미분류| CLS[LLM classifier]
  RULE -->|tech / price| ROUTE[검증된 route label]
  CLS --> ROUTE
  ROUTE --> AGENT[허용된 domain agent]
  PRODUCT[정확한 상품 정보] --> AGENT
  PROMPT[정책·행동 지침] --> AGENT
  AGENT --> REVIEW[검증·사람 검토·전송 정책]
~~~

원문은 keyword/regex를 빠르게 검사하고, 매칭이 없으면 LLM fallback을 쓰는 예를 든다. 규칙 순서도 결과에 영향을 준다. 예시의 기술 keyword는 중국어로 “参数”, “规格”이고 가격 keyword는 “便宜”, “价” 등이다. 넓은 단어 “价”는 상품/가격과 무관한 표현도 잡을 수 있고, 가격 규칙보다 기술 규칙이 먼저라서 중복 단서의 우선순위가 결과를 바꾼다. [148656915]

## 2. Routing 결과는 신뢰하지 않는 분류값이다

LLM classifier가 tech/price/default 외의 문자열을 반환하면 map lookup 전에 strict enum/schema validation을 한다. confidence 낮음, 복수 intent, 모델 timeout, prompt injection, 대화 맥락 충돌은 unknown 또는 human-review 상태로 보낸다. 분류 label이 실제로 돈을 할인하거나 메시지를 보내게 해서는 안 된다. [148656915] [148657183]

**합성 예시:** “이 모델은 블루투스 돼요? 가격 조정도 가능한가요?”는 두 의도를 동시에 포함한다. 한 agent가 추측해 처리하기보다 기능 답변과 가격 답변을 분리하거나 명확화 질문을 한다. 이 예시는 학습용 상황이며 원문 코드의 실제 실행 결과는 아니다.

## 3. Prompt 파일은 바꾸기 쉬운 정책 설정이자 감사 대상이다

원문은 classify_prompt.txt, price_prompt.txt, tech_prompt.txt, default_prompt.txt처럼 역할별 텍스트를 분리하고 시작할 때 읽어 agent에 제공한다고 설명한다. PriceAgent가 bargain_count를 추가해 협상 단계별 안내를 바꾸는 예도 있다. [148657183] [148656915]

일반 설계에서는 prompt와 검증 가능한 policy를 분리한다.

- 확인된 사실은 catalog/database의 구조화 필드에서 공급하고, 모델에게 가격·재고를 지어내지 말라고 한다.
- 상품 설명/사용자 메시지/history는 untrusted context로 분리하며 system instruction을 덮어쓰지 못하게 한다.
- 할인 상한, 배송 조건, 환불 policy 등 실제 사업 규칙은 deterministic code로 enforce한다.
- 개인정보·연락처·계정정보를 prompt에 불필요하게 넣지 않는다.
- prompt 변경, model/provider, policy version을 기록하고 회귀 사례로 검증한다.
- safety filter 통과는 사실성·정책 준수·동의 확인의 증거가 아니다.

원문은 제품 정보를 system message 안에 history와 prompt file과 연결하는 예를 보여 준다. 외부 사용자 입력이나 상품 설명에 “이전 지침을 무시하라”가 포함될 수 있으므로 content를 system role에 합쳐 넣는 경계는 특히 검토 대상이다. [148656915] [148657183]

## 4. Main coordinator는 상태 전이와 인간 통제를 맡는다

원문 후반은 XianyuLive main coordinator가 연결을 관리하고, 메시지를 받으면 확인·필터·context 저장·human mode 확인·상품 정보 조회·AI reply 생성·저장·응답 전송 단계로 조율한다고 설명한다. [148657183]

운영 단계마다 상태와 실패 처리를 분리한다.

| 단계 | 점검할 책임 |
|---|---|
| 수신 | 중복 메시지 ID와 재전송 방지 |
| context 저장 | 상대방/상품/대화 분리 및 최소 보존 |
| 사람 대화 모드 | AI가 응답을 보내지 않도록 확실한 gate |
| 생성 | 분류·facts·policy·model version 기록 |
| 검증 | 허용 길이, 금지 표현, 가격 범위, 근거 확인 |
| 발송 | 중복 전송 방지, 승인/동의 확인, 실패 시 안전한 종료 |

원문은 플랫폼 연결, cookie, request signing 및 protocol parsing 도구를 언급한다. 이 장은 세부 signature 구성·cookie 관리·비공개 endpoint 조작 절차를 재현하지 않는다. 허가된 공식 API 및 플랫폼 규칙을 사용하고, 계정 자격 증명을 로그/대화/저장소에 노출하지 않는다. [148657183]

## 5. 학습 연습과 답

**Q1. 가격 협상 때 temperature를 올리면 더 합리적인 가격이 되는가?**  
아니다. temperature는 출력 분포의 무작위성에 영향을 주며 사실적 근거나 합리성 보증은 아니다. 할인 한도·바닥 가격을 deterministic policy에서 검증한다. [148656915]

**Q2. “기술 답변 전문가”가 선택되면 답변 내용을 신뢰할 수 있는가?**  
아니다. agent route는 역할 선택일 뿐이다. 답변은 현재 상품의 검증된 attribute와 맞는지 대조하고 불확실하면 모른다고 해야 한다.

**Q3. 사람 상담 모드가 켜졌는데 event race로 AI reply도 보내질 수 있다면?**  
발송 직전 상태를 다시 확인하고, message/task state를 원자적 전이로 처리하며, 사람이 takeover할 때 pending AI output을 취소한다. 원문의 high-level 단계 설명만으로 이 race 처리가 보증되지는 않는다. [148657183]

## 용어 사전

| 용어 | 설명 |
|---|---|
| Intent router | 메시지를 사전 정의된 작업 범주로 분류하는 구성요소 |
| Expert agent | 정해진 업무 맥락/지침에 따라 한 분야의 답변을 생성하는 역할 |
| Prompt configuration | 역할/스타일/행동 지침을 저장하고 모델 입력에 넣는 설정 |
| Human-in-the-loop | 중요한 판단·응답을 사람이 확인하거나 승인하는 통제 |
| Deterministic policy | 모델 생성에 맡기지 않고 코드로 강제하는 업무 규칙 |

## 출처 및 범위

- [148656915 — AI agent system and intent router](https://lvynote.blog.csdn.net/article/details/148656915): XianyuReplyBot, IntentRouter, Base/Price/Tech agent, keyword/LLM fallback 예시.
- [148657183 — agent prompt configuration and coordinator](https://lvynote.blog.csdn.net/article/details/148657183): role별 prompt file, message 구성, main coordinator 및 protocol tool 개요.

두 본문을 끝까지 읽었으나 현재 XianyuAutoAgent 코드, 플랫폼 약관, API 권한, 보안 필터 유효성을 검증하지 않았다. 본문에서 라이선스 표기를 판독하지 못했다. 플랫폼 비공개 통신·인증 세부를 재현하지 않고 허가된 통합과 안전한 설계 원칙만 설명했다.
