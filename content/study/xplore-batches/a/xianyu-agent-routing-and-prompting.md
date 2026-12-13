---
title: "XianyuAutoAgent: 의도 라우팅과 프롬프트 계층 읽기"
description: XianyuAutoAgent 원문 두 편을 바탕으로 메시지 분류, 역할별 프롬프트와 전체 응답 흐름을 읽고 자동 응답의 정확성·동의·플랫폼 규칙을 점검한다.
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

**선행 지식**은 분류, 시스템·사용자 메시지, 비동기 메시지 처리, 상품 카탈로그 데이터다.

## 1. 메시지를 역할별 agent로 분리한다

원문은 XianyuReplyBot이 새 사용자 메시지·상품 설명·대화 이력을 받고, IntentRouter가 기술(`tech`), 가격(`price`), 기본(`default`) 중 하나를 골라 해당 응답 역할로 넘기는 구조를 설명한다. 별도 ClassifyAgent가 규칙에 맞지 않는 문장을 LLM으로 분류할 수 있다. [148656915]

~~~mermaid
flowchart LR
  INPUT[메시지·상품 설명·대화 이력] --> RULE[키워드와 정규 표현식 검사]
  RULE -->|일치 없음| CLS[LLM으로 분류]
  RULE -->|규칙 일치| ROUTE[응답 역할 선택]
  CLS --> ROUTE
  ROUTE --> AGENT[기술·가격·기본 응답 역할]
~~~

원문은 키워드와 정규 표현식을 먼저 검사하고, 일치하는 규칙이 없으면 LLM으로 분류하는 예를 든다. 기술 문의의 단서는 ‘매개변수’와 ‘규격’이고, 가격 문의의 단서는 ‘저렴하다’와 ‘값·가격’ 등이다. ‘값·가격’에 해당하는 중국어 한 글자는 다른 단어의 일부에도 쓰여 실제로 가격을 묻지 않는 문장까지 잡을 수 있다. 기술 규칙을 먼저 확인하므로 두 단서가 모두 있으면 기술 문의로 분류된다. [148656915]

<details><summary>원문 규칙이 검사하는 문자열</summary>

| 분류 | 원문에서 검사하는 문자열 | 한국어 뜻 |
|---|---|---|
| 기술 | `参数`, `规格` | 매개변수, 규격 |
| 가격 | `便宜`, `价` | 저렴하다, 값·가격 |

</details>

## 2. 분류 결과와 복수 의도 처리

고객이 상품 규격과 더 저렴한 가격을 함께 묻고 메시지에 위 표의 기술 문자열과 가격 문자열이 모두 들어 있다고 가정하자. 원문 규칙은 기술 분기를 먼저 확인하므로 `tech`를 반환한다. 라벨 형식이 정상이어도 가격 문의는 빠질 수 있다. [148656915]

**학습용 설계**에서는 응답 역할을 정하기 전에 기술과 가격 규칙의 일치 결과를 모두 확인한다. 둘 다 일치하면 기능과 가격 답변을 분리하거나 사람 검토로 보낸다. LLM이 반환한 값은 등록된 분류인지 확인한다. 모델이 제때 응답하지 않거나 대화 맥락이 충돌하면 미분류로 두고 검토한다. 할인과 발송은 별도의 정책 검사와 승인 단계를 거친다.

## 3. Prompt 파일은 바꾸기 쉬운 정책 설정이자 감사 대상이다

원문은 classify_prompt.txt, price_prompt.txt, tech_prompt.txt, default_prompt.txt처럼 역할별 텍스트를 분리하고 시작할 때 읽어 agent에 제공한다고 설명한다. PriceAgent가 bargain_count를 추가해 협상 단계별 안내를 바꾸는 예도 있다. [148657183] [148656915]

프롬프트에는 답변에 참고할 맥락과 작성 지침을 담고, 할인 한도처럼 반드시 지켜야 하는 규칙은 코드에서 검사한다.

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

**Q3. 상담원 인계와 AI 응답 발송이 동시에 요청되면 어떻게 처리하는가?**

같은 대화에서 인계와 발송 시작이 하나의 상태를 기준으로 순서를 정하도록 설계한다. 인계가 먼저 처리되면 대기 중인 AI 응답을 취소한다. 발송이 이미 시작됐으면 상담원에게 ‘발송 중’을 표시하고, 외부 서비스의 응답이 오면 발송 결과를 보여준다. 응답이 지연되면 ‘발송 결과 확인 중’으로 표시하고 처리 여부를 확인한 뒤 재발송을 결정한다.

## 용어 사전

| 용어 | 설명 |
|---|---|
| Intent router | 메시지를 사전 정의된 작업 범주로 분류하는 구성요소 |
| Expert agent | 정해진 업무 맥락/지침에 따라 한 분야의 답변을 생성하는 역할 |
| Prompt configuration | 역할/스타일/행동 지침을 저장하고 모델 입력에 넣는 설정 |
| Human-in-the-loop | 중요한 판단·응답을 사람이 확인하거나 승인하는 통제 |
| Deterministic policy | 모델 생성에 맡기지 않고 코드로 강제하는 업무 규칙 |

## 출처 및 범위

- [148656915 — AI 에이전트 구성과 의도 분류](https://lvynote.blog.csdn.net/article/details/148656915) · XianyuReplyBot과 IntentRouter의 역할, 키워드에 일치하지 않을 때 LLM으로 분류하는 예.
- [148657183 — 역할별 프롬프트 설정과 응답 흐름 조율](https://lvynote.blog.csdn.net/article/details/148657183) · 프롬프트 파일과 메시지 구성, 조율 모듈과 통신 도구의 개요.

두 본문을 끝까지 읽었으나 현재 XianyuAutoAgent 코드, 플랫폼 약관, API 권한, 보안 필터 유효성을 검증하지 않았다. 본문에서 라이선스 표기를 판독하지 못했다. 플랫폼 비공개 통신·인증 세부를 재현하지 않고 허가된 통합과 안전한 설계 원칙만 설명했다.
