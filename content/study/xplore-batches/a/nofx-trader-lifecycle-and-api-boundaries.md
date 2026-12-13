---
title: NOFX 자동 거래 시스템의 구성과 실행 경계
description: 설정 저장, AI 의사결정, 자동 거래 루프, 다중 trader 관리, 프런트엔드 API 통신을 이어 보고 코드 예제의 운영상 공백을 검토한다.
stage: nofx-trader-lifecycle-api-boundaries
order: 110
kind: 원문 기반 비판적 시스템 사례
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, nofx, go, trading-system, api, risk]
source_ids: [154748277, 154748936, 154750778, 154751250, 154751601]
coverage_status: complete
sources-read: [154748277, 154748936, 154750778, 154751250, 154751601]
---

# NOFX 자동 거래 시스템의 구성과 실행 경계

## 학습 목표와 범위

이 장은 설정·DB, AI 결정, 자동 반복 실행, trader manager, 브라우저 API 통신이 어떻게 연결되는지 원문 사례로 공부한다. Go와 TypeScript의 기본, REST API의 개념이 선수 지식이다.

> **중요한 범위:** 이 자료는 소프트웨어 구조 학습 노트이며 투자 조언, 전략 검증, 수익 보장 또는 실제 시스템의 코드 감사가 아니다. 원문은 2025년의 사례 설명과 간략 코드 스케치를 담는다. 현재 공개 저장소와 외부 API 계약을 직접 대조하지 않았으므로 코드 경로·모델명·엔드포인트·설정값을 현재 운영 지침으로 사용하지 않는다. [원문 154748277](https://lvynote.blog.csdn.net/article/details/154748277) [154748936](https://lvynote.blog.csdn.net/article/details/154748936) [154750778](https://lvynote.blog.csdn.net/article/details/154750778) [154751250](https://lvynote.blog.csdn.net/article/details/154751250) [154751601](https://lvynote.blog.csdn.net/article/details/154751601)

## 1. 구성요소와 책임

154748277은 SQLite DB와 설정 시스템을 “기억” 역할로 설명한다. 글에서는 모델/거래소 credential, trader 설정, 사용자와 시스템 설정을 DB에 저장하고, 시작 때 JSON 설정을 읽어 DB를 초기화/동기화하는 그림을 제시한다. 민감 자격 증명을 저장한다는 설명이 있으므로 실제 구현은 암호화, 권한 분리, 백업·회전, 로그 마스킹 여부를 확인해야 한다. [원문 154748277](https://lvynote.blog.csdn.net/article/details/154748277)

154748936은 의사결정 계층이 시장 데이터, 계정 상태, 거래 규칙을 프롬프트에 넣어 구조화된 Decision을 만드는 예를 설명한다. 자동 거래 루프(154750778)는 설정한 간격으로 정지 여부와 계정을 확인하고, 결정 요청, 행동 정렬/검증, 주문 실행, 성과 기록을 반복한다. TraderManager(154751250)는 여러 자동 trader의 인스턴스와 생명주기를 관리하고 API 호출을 받아 시작·중지 등을 처리한다. [원문 154748936](https://lvynote.blog.csdn.net/article/details/154748936) [원문 154750778](https://lvynote.blog.csdn.net/article/details/154750778) [원문 154751250](https://lvynote.blog.csdn.net/article/details/154751250)

154751601은 TypeScript 프런트엔드가 API client를 통해 JWT 인증 헤더를 붙여 백엔드로 요청하고, 개발 중 Vite proxy를 통해 로컬 API로 전달하는 구성을 보인다. 프록시는 개발 서버의 요청 경로 설정이다. 이는 사용자 인증이나 서버 권한 검사를 대체하지 않는다. [원문 154751601](https://lvynote.blog.csdn.net/article/details/154751601)

    설정/DB → AI decision → trader loop → 거래소 adapter
        ↑             ↓                  ↓
    프런트엔드 ← API ← trader manager ← 작업 상태/로그

화살표는 원문 설명을 학습용으로 단순화한 것이다. 각 경계에는 인증, 데이터 검증, 시간 제한과 오류 결과가 명확해야 한다.

## 2. Decision은 검증 가능한 계약으로 다룬다

원문 예제의 Decision은 심볼, action, 레버리지, 명목 포지션 규모, 손절·익절과 설명 필드를 갖는다. 모델이 JSON을 반환해도 JSON 파싱 성공은 안전성 검증 성공을 뜻하지 않는다. 허용된 action/symbol인지, 값이 범위 내인지, 보유 자산·계정·거래소 제약과 일치하는지 실행 전에 다시 확인해야 한다. [원문 154748936](https://lvynote.blog.csdn.net/article/details/154748936)

특히 원문 prompt 설명은 포지션 규모를 레버리지 반영 명목 금액이라고 정의하는 반면, 원문의 자동 trader 주문 예시는 그 값을 현재 가격으로 나눠 수량을 계산하고 별도로 leverage를 전달한다. 이 두 조각의 단위가 실제 거래소 adapter에서 일치하는지, 주문 금액/수량/증거금 계약을 코드와 API 문서로 확인해야 한다. 원문만으로 정확한 버그라고 확정하지는 않지만, 잘못 연결되면 의도보다 큰 노출이 될 수 있는 중요한 감사 질문이다. [원문 154748936](https://lvynote.blog.csdn.net/article/details/154748936) [원문 154750778](https://lvynote.blog.csdn.net/article/details/154750778)

### 실행 전 검증 목록

- 심볼과 action이 명시된 허용목록에 있는가?
- 명목 금액, 수량, 레버리지의 단위가 주문 adapter와 합의되어 있는가?
- 계정별 최대 노출·일 손실·동시 주문 상한을 적용하는가?
- 현재 잔액·포지션을 모델 입력과 별도로 다시 확인하는가?
- 주문 실패, timeout, 부분 체결 및 중복 재시도를 구분하는가?
- 중지 요청이 진행 중 주문과 열린 포지션에 어떤 의미인지 정의했는가?

원문에 나오는 점수 기준, 레버리지 예, 거래 빈도, 수익 목표 등은 프롬프트 사례일 뿐 검증된 투자 규칙이 아니다. AI가 생성한 설명은 실행 감사 자료로는 쓸 수 있으나, 정책 엔진이나 독립적 위험 통제를 대체하지 않는다. [원문 154748936](https://lvynote.blog.csdn.net/article/details/154748936)

## 3. 자동 반복과 trader manager

원문은 실행 루프에서 시장/계정 문맥 구성, 모델 호출, 액션 정렬, 주문 처리, 성과 기록을 수행한다고 설명한다. 분 단위 주기 실행만으로 안전한 scheduler가 되지는 않는다. 호출이 다음 주기보다 오래 걸릴 때 중복 실행 방지, 취소, API rate limit, 프로세스 재시작 후 상태 복구를 설계해야 한다. [원문 154750778](https://lvynote.blog.csdn.net/article/details/154750778)

TraderManager 예시는 map에 trader를 ID로 보관하고 mutex를 사용한다. DB 설정을 읽고 자동 시작 대상을 실행한 뒤, 시작 API가 goroutine을 띄우는 흐름이 보인다. 원문 스케치만으로는 같은 ID의 중복 시작 방지, shutdown에서 goroutine 종료 대기, DB 업데이트 실패 처리, 재시작 시 실제 실행 상태와 저장 상태 일치 여부가 해결됐다고 확인할 수 없다. [원문 154751250](https://lvynote.blog.csdn.net/article/details/154751250)

다음과 같이 상태를 명시하면 검토가 쉬워진다.

    STOPPED → STARTING → RUNNING → STOPPING → STOPPED
                    ↘ FAILED

상태 변경을 단순 boolean 두 개로 관리하면 실제 trader 실행 상태와 DB 상태가 어긋날 수 있다. 시작 요청을 멱등하게 만들고, 종료 요청은 취소 신호와 종료 확인을 반환하며, 오류 상태를 관측할 수 있게 하는 것이 유용하다. 이는 원문 사례에 더한 설계 분석이다.

## 4. API 인증과 프런트엔드 경계

154751601의 예시는 localStorage에서 JWT를 읽어 Authorization 헤더에 싣고 API를 호출한다. 브라우저 저장소에 토큰을 둘지는 XSS 위협과 앱 구조를 고려해야 하는 보안 선택이다. 토큰이 저장된 위치만으로 안전성이 결정되지 않는다. 서버는 만료/서명뿐 아니라 사용자별 trader 접근 권한과 각 작업의 권한을 검사해야 한다. 에러 응답과 네트워크 실패를 화면에서 구분하고, 로그에 토큰을 기록하지 않는다. [원문 154751601](https://lvynote.blog.csdn.net/article/details/154751601)

Vite proxy 예는 개발 중 /api 경로를 로컬 백엔드로 넘기는 개발 설정이다. 배포 환경의 reverse proxy, TLS, CORS, 인증을 자동 구성하지 않는다. 실제 요청은 HTTP status를 확인하고, 401/403/409/429 및 서버 오류를 사용자에게 적절히 표시해야 한다. [원문 154751601](https://lvynote.blog.csdn.net/article/details/154751601)

## 5. 성과 로그에는 개인정보와 모델 추론 문제도 있다

154750778은 계정/포지션 스냅샷, 프롬프트, 모델 결정 JSON, 실행 결과 등을 남기는 로깅을 소개한다. 결정 재현과 장애 진단에는 도움이 되지만, API 키·계정 식별자·전략 비밀·개인정보가 기록될 수 있다. 수집 필드 최소화, 권한 통제, 보존 기간, 삭제·마스킹, 감사 접근을 정한다. [원문 154750778](https://lvynote.blog.csdn.net/article/details/154750778)

원문은 chain-of-thought를 “투명한 추론”으로 저장하는 예를 든다. 내부 추론 텍스트를 저장하거나 사용자에게 노출하는 일을 당연시하지 않는다. 시스템 판단 근거가 필요하면 최종 규칙 평가, 사용한 입력의 요약, 결정 ID, 검증 결과, 주문 결과와 같은 감사를 위한 구조화 기록을 설계한다. 모델이 제공한 자유서술은 진실성이나 일관성이 보장되지 않는다.

## 실습과 답

1. 모델 응답에 open_long JSON이 포함되어 있으면 바로 거래를 실행해도 될까?  
   **답:** 아니다. schema, 허용 action/symbol, 잔액, 한도, 현재 포지션, 가격과 adapter 계약을 별도 검증한다.
2. 주문 실행은 성공했는데 DB 상태 업데이트가 실패했다. 다음 재시도에서 확인할 것은?  
   **답:** 주문을 보내기 전에 주문 의도와 고유한 클라이언트 주문 ID를 저장한다. 응답이나 저장에 실패해 거래소 주문 ID가 없더라도, 거래소가 지원하면 클라이언트 주문 ID로 접수·체결 여부를 조회하고 내부 기록을 맞춘다. 거래소에서 결과를 확정할 수 없다면 같은 주문의 재전송을 보류한다.
3. API client가 JWT를 보냈다. 서버는 무엇을 추가로 확인해야 하나?  
   **답:** 토큰 유효성뿐 아니라 해당 사용자에게 trader와 요청 작업의 권한이 있는지 확인한다.
4. 원문 예시 중 운영 적용 전에 단위 검증이 필요한 두 필드는?  
   **답:** 명목 포지션 금액과 주문 수량이다. 가격·레버리지·증거금의 환산 계약을 adapter와 맞춘다.

## 용어·출처·라이선스

- **명목 노출:** 레버리지를 고려해 거래가 시장에 노출되는 가치.
- **멱등성:** 동일 요청을 반복해도 부작용이 한 번만 발생하도록 하는 성질.
- **Vite proxy:** 개발 서버가 지정 경로 요청을 다른 서버로 전달하는 설정.
- **JWT:** 서명된 클레임을 실어 전달하는 토큰 형식. 인가 정책 자체는 별도로 필요하다.

- [154748277 — DB와 설정](https://lvynote.blog.csdn.net/article/details/154748277)
- [154748936 — AI 의사결정 엔진과 prompt](https://lvynote.blog.csdn.net/article/details/154748936)
- [154750778 — 자동 거래 루프와 성과 로그](https://lvynote.blog.csdn.net/article/details/154750778)
- [154751250 — trader manager와 생명주기 API](https://lvynote.blog.csdn.net/article/details/154751250)
- [154751601 — 프런트엔드 API client와 proxy](https://lvynote.blog.csdn.net/article/details/154751601)

각 페이지는 CC BY-SA 4.0을 표시한다. 이 장은 원문 내용을 장문 복사하지 않고 한국어로 재구성했으며, 운영상 점검과 교육 예시는 별도로 작성했다. 투자 판단이나 매매 권고는 포함하지 않는다.
