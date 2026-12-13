---
title: "OpenAdapt 자동화 파이프라인: 기록·맥락·정제·비식별화·재생"
description: 데스크톱 이벤트를 수집하고 구조화·병합·저장한 뒤 민감정보를 다루고 AI 기반 replay로 이어지는 시스템을 검토한다.
stage: openadapt-record-and-replay
order: 44
kind: 원문 기반 시스템 설계 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, openadapt, gui-automation, event-processing, privacy, replay, ai-adapter]
source_ids: [149885367, 149905696, 149908561, 149911071, 149911570]
coverage_status: complete
sources-read: [149885367, 149905696, 149908561, 149911071, 149911570]
---

# OpenAdapt 자동화 파이프라인: 기록·맥락·정제·비식별화·재생

GUI 자동화 시스템은 사용자의 입력을 녹화해서 다시 클릭하는 것만으로 신뢰할 수 없다. 입력 이벤트와 화면·창·웹 요소 맥락을 수집하고, 노이즈를 정제하고, 장기 보관 데이터를 구조화하고, 민감정보를 안전하게 다루고, 재생 전에 현재 화면을 검증해야 한다. 이 장은 OpenAdapt를 설명하는 CSDN 본문 다섯 편을 실제로 읽고, 녹화부터 AI 기반 재생까지 연결해 공부하도록 재구성한다.

**학습 목표**

- 키보드·마우스·화면·window/DOM context가 어떤 데이터 단위로 저장되는지 설명한다.
- 원시 이벤트 정제와 부모/자식 이벤트 구조의 목적을 이해한다.
- SQLite/SQLAlchemy 세션, migration, event 생명주기의 경계점을 점검한다.
- 텍스트·이미지 scrub의 실제 보장 범위와 원본 데이터 위험을 구분한다.
- replay 전략과 LLM adapter에 실패·보안·사람 확인 장치를 설계한다.

**선행 지식:** Python 함수/클래스, 스레드, SQL, browser DOM, HTTP API 기초.

> **범위:** 원문이 설명하는 OpenAdapt의 파일·설계 의도를 정리한다. 공개 저장소 revision과 코드 전체를 대조하거나 기능을 실행하지 않았다. 30 FPS, 멀티플랫폼 지원, iframe 처리, provider fallback 등은 원문의 주장이지 현재 작동 검증 결과가 아니다. 아래의 위험 분석은 원문 축약 코드에 대한 리뷰다.

## 1. 기록에서 재생까지

원문 연재는 녹화 엔진과 데이터 모델, GUI window/element context, 설정, 이벤트 merge, database CRUD, privacy scrub, replay strategy, AI model driver 순으로 이어진다. 화면 캡처와 키보드/마우스 입력은 timestamp를 가진 event가 되고, 창·브라우저 의미 정보와 연결된다. 후처리는 원자 이벤트를 의미 있는 조작으로 합치고 데이터베이스에 보관한다. 민감한 레코드는 scrubbed copy를 만들며, replay strategy는 저장된 절차와 현재 화면을 바탕으로 다음 동작을 선택한다. [149885367](https://lvynote.blog.csdn.net/article/details/149885367) [149905696](https://lvynote.blog.csdn.net/article/details/149905696) [149908561](https://lvynote.blog.csdn.net/article/details/149908561) [149911071](https://lvynote.blog.csdn.net/article/details/149911071) [149911570](https://lvynote.blog.csdn.net/article/details/149911570)

~~~mermaid
flowchart LR
  USER[사용자의 GUI 조작] --> CAP[입력·화면·창·DOM 캡처]
  CAP --> MODEL[Recording / Action / Window / Browser events]
  MODEL --> MERGE[이벤트 필터와 부모·자식 그룹]
  MERGE --> DB[(SQLite + migrations)]
  DB --> SCRUB[비식별 copy 생성]
  DB --> REPLAY[replay 전략]
  SCRUB --> REPLAY
  REPLAY --> OBS[현재 화면·창·요소 관찰]
  OBS --> ADAPTER[모델 adapter 또는 rule]
  ADAPTER --> ACTION[검증된 사용자 인터페이스 동작]
~~~

그림은 원문 설계를 이해하기 위한 추상화다. 녹화·scrub·AI 호출이 같은 데이터에 연결되면 개인정보 경계가 넓어진다. 원본 캡처가 어디에 보관되고 어떤 데이터만 외부 provider에 보낼지가 설계의 첫 질문이다. [149885367](https://lvynote.blog.csdn.net/article/details/149885367) [149911071](https://lvynote.blog.csdn.net/article/details/149911071) [149911570](https://lvynote.blog.csdn.net/article/details/149911570)

## 2. 화면, 입력, 문맥을 구조화한다

### 입력 이벤트와 context

녹화 글은 screenshot reader, keyboard/mouse listener, active window polling, Chrome extension의 DOM event message를 예로 든다. 데이터에는 timestamp, 마우스 좌표/버튼, key 입력, screenshot, window title/geometry/id, browser XPath/selector/text가 있다. 서로 다른 event를 한 시간축에 놓고 작업 전후 맥락을 복원하려는 설계다. [149885367](https://lvynote.blog.csdn.net/article/details/149885367)

데이터 모델 글은 Recording을 session metadata로, ActionEvent를 사용자 입력으로, Screenshot을 시각 자료로, WindowEvent와 BrowserEvent를 환경 문맥으로 나눈다. 외래 키와 timestamp로 묶으면 “어떤 창에서, 화면이 어떤 상태일 때, 어떤 입력을 했는가”를 검토할 수 있다. [149885367](https://lvynote.blog.csdn.net/article/details/149885367)

| 모델 | 보관하려는 정보 | 주의 |
| --- | --- | --- |
| Recording | 실행 session의 설명·플랫폼·시작 시각 | monitor/DPI와 schema 버전을 보존 |
| ActionEvent | click, key press/release, scroll, 좌표·timestamp | 텍스트에 PII/secret 포함 가능 |
| Screenshot | 화면 image와 캡처 시간 | 비밀번호·문서·알림 노출 가능 |
| WindowEvent | app/window title, bounds, platform ID | title에 고객명·파일명이 포함될 수 있음 |
| BrowserEvent | DOM selector·텍스트·frame 문맥 | innerHTML/URL이 민감하거나 신뢰 불가할 수 있음 |

timestamp를 맞춘다고 재생 의미가 자동 보장되는 것은 아니다. 같은 PC의 이벤트 순서를 위한 monotonic clock과 여러 장치의 wall clock 동기화는 다른 문제다. 원문은 NTP를 시공간 정렬 수단처럼 소개하지만, NTP는 호스트 clock 동기화에 관한 것이다. NTP만으로 OS input과 screenshot capture가 같은 순간을 가리키거나 원자성을 확보하지는 않는다. 캡처 지연·clock source·정렬 허용 오차를 정의한다. [149885367](https://lvynote.blog.csdn.net/article/details/149885367)

### Window/element context

GUI context 글은 platform adapter가 현재 창의 title/bounds/id를 반환하고 좌표에서 element state를 조회하는 추상화 계층을 설명한다. Windows에서는 pywinauto UI Automation backend를 예로 든다. 브라우저 DOM에서는 XPath/CSS selector, text, bounding box를 기록하는 방식도 소개한다. [149905696](https://lvynote.blog.csdn.net/article/details/149905696)

문맥이 있는 action은 좌표만 저장한 macro보다 강인할 수 있지만 “다음 버튼”을 항상 정확히 찾는다는 보장은 없다. 접근성 tree 품질, 앱 종류와 권한, DOM 변경, localization, 중복 label을 고려한다. 좌표 fallback은 window bounds, DPI, scale factor, monitor 이동과 함께 관리한다. [149905696](https://lvynote.blog.csdn.net/article/details/149905696)

원문 축약 코드에는 Python 반환 오류가 있다. get_active_window_data 함수 안에서 dict 바로 앞에 return이 단독 줄로 있어 실제 파이썬은 즉시 None을 반환하고 아래 dictionary를 반환하지 않는다. 예제를 그대로 구현 스펙으로 복사하지 않는다. [149905696](https://lvynote.blog.csdn.net/article/details/149905696)

### iframe과 origin 경계

녹화 글은 cross-origin iframe에서 요소 정보를 얻는 문제를 언급하면서 postMessage, document.domain, proxy, CORS를 나열한다. 이를 “동일 출처 정책을 우회해 iframe DOM에 자유롭게 접근”하는 방법으로 보면 안 된다. CORS는 HTTP 응답 공유 정책이지 iframe의 부모 페이지에 DOM 권한을 주지 않는다. document.domain 완화 방식은 오래된 접근이다. 안전한 창 통신은 허용 origin과 메시지 schema를 확인하는 postMessage, extension 권한/메시징, 사이트가 제공하는 API 등을 고려한다. [149885367](https://lvynote.blog.csdn.net/article/details/149885367)

## 3. 원시 이벤트를 정제하고 의미로 묶기

이벤트 처리 글은 녹화 종료 후 ActionEvent, WindowEvent, Screenshot, BrowserEvent를 읽어 invalid key, 불필요한 mouse move, 연속 key 입력, mouse move/scroll/click을 정리하거나 합치는 예를 설명한다. 부모 이벤트에 type/click/double-click 같은 의미 동작을 두고 자식에 원자 입력을 보존하면 빠른 재생과 세부 재현 사이 선택이 가능하다는 설명이다. [149908561](https://lvynote.blog.csdn.net/article/details/149908561)

~~~text
원자 이벤트: key h down → key h up → key i down → key i up
요약 이벤트: type("hi")
자식 원본: 위 press/release 이벤트 4개
~~~

이는 압축을 넘어 “요약 이벤트가 어떤 원본 입력에서 만들어졌는가”를 보존하는 모델로 이해할 수 있다. type("hi")로 묶으면 focus change나 autocomplete 같은 상태 전이를 잃을 수도 있다. 원본 child를 남기고 변환 기준·버전·신뢰도·실패 원인을 기록한다. [149908561](https://lvynote.blog.csdn.net/article/details/149908561)

원문의 remove_redundant_mouse_move_events 예시는 이전/현재/다음 좌표가 같으면 현재를 버리는 단순 sliding window다. 경계 event, drag, hover trigger를 보존하는지는 증명하지 않는다. 모든 작은 움직임을 노이즈로 가정하지 말고 UI 상태가 바뀌는 경계를 검증한다. [149908561](https://lvynote.blog.csdn.net/article/details/149908561)

## 4. SQLite·SQLAlchemy와 기록 생명주기

DB 글은 SQLite 파일, CRUD helper, SQLAlchemy Engine/Session factory, query index, recording 삭제, Alembic migration을 설명한다. Recording과 자식 event/screenshot를 외래 키로 연결하고 recording 단위로 시간순 action을 조회하는 패턴이 핵심이다. [149908561](https://lvynote.blog.csdn.net/article/details/149908561)

### Session과 worker 경계

SQLAlchemy Session은 임의의 여러 thread가 동시에 공유해도 안전한 전역 저장소가 아니다. 원문은 scrub worker thread들에서 공용 write session으로 CRUD를 호출하는 단순 코드를 보인다. 실제 구현은 worker별 session, commit/rollback/close를 명시해야 한다. [149908561](https://lvynote.blog.csdn.net/article/details/149908561) [149911071](https://lvynote.blog.csdn.net/article/details/149911071)

더 큰 문제는 원문의 scrub pseudo-code가 thread를 start한 직후 완료 상태를 표시하고 session을 닫는 순서를 보여준다는 점이다. 모든 이벤트가 처리되기 전에 “scrub 완료”로 보이거나 worker가 종료된 session을 사용할 수 있다. queue 처리와 모든 worker 결과를 기다린 다음 완료 상태를 transaction으로 기록한다. [149911071](https://lvynote.blog.csdn.net/article/details/149911071)

SQLite의 check_same_thread=False를 설정해도 SQLAlchemy Session을 여러 thread에서 공유해도 된다는 뜻이 아니다. WAL, busy timeout, transaction 길이, 동시 writer 제한을 정하고 worker별 session/connection을 분리한다. [149908561](https://lvynote.blog.csdn.net/article/details/149908561)

### Lock과 삭제

원문은 PID를 lock file에 쓰고 다른 process가 살아 있는지 검사하는 파일 lock sketch를 보여준다. “존재 여부 확인 후 파일 생성”은 원자적이지 않아 두 프로세스가 동시에 통과할 수 있다. PID 재사용, stale lock, crash, 공유 파일시스템을 고려해야 한다. SQLite transaction/timeout이나 OS가 제공하는 atomic exclusive create/advisory lock을 쓰고 소유권을 검증한다. [149908561](https://lvynote.blog.csdn.net/article/details/149908561)

Recording row를 지우는 것과 연결된 screenshot/video/raw file을 지우는 것은 별개다. 외래 키 cascade, orphan cleanup, 파일 삭제 실패, backup과 retention 정책을 정한다. 원문의 delete example은 DB row와 performance plot만 보여주므로 모든 데이터의 완전 삭제를 보장하지 않는다. [149908561](https://lvynote.blog.csdn.net/article/details/149908561)

## 5. 설정 관리

GUI/config 글은 defaults와 user config를 분리하고 Pydantic Settings로 타입 검증하며 dashboard에서 저장하는 흐름을 설명한다. 사용자 config가 기본 설정을 override하고 LazyConfig가 attribute 접근 시 다시 읽는 예시도 있다. [149905696](https://lvynote.blog.csdn.net/article/details/149905696)

- 원문 Config 예시는 API key를 JSON에 둘 수 있다. 평문 config, database, dashboard 응답, log가 secret을 노출하지 않도록 파일 권한과 secret store를 정한다.
- 설정 source 목록에서 환경 변수와 file secrets가 실제 포함되는지, 우선순위가 의도와 맞는지 본다.
- attribute 접근마다 Config를 새로 만드는 proxy는 반복 읽기 비용, 동시 설정 변경, 부분적으로 다른 설정을 읽는 문제를 만든다. 명시적 reload와 immutable snapshot을 고려한다.
- default/user config의 field 변경을 migration한다.
- API key를 화면에 다시 반환하지 않고 수정/삭제 권한을 제한한다.

원문은 멀티프로세스/스레드/비동기와 데이터 분할을 개괄하지만 비용·일관성·SQLite writer 한계를 분석하지 않는다. 병렬화는 성능을 높일 수도 있고 race condition을 늘릴 수도 있다. [149905696](https://lvynote.blog.csdn.net/article/details/149905696) [149908561](https://lvynote.blog.csdn.net/article/details/149908561)

## 6. 개인정보 scrub: 사본과 완전 삭제의 차이

원문은 텍스트 치환과 screenshot blur를 수행하는 provider interface/factory, 복사본에서 작업하는 흐름을 설명한다. Presidio, Private AI provider 선택, scrubbed text 필드, 여러 queue를 처리하는 worker도 소개한다. [149911071](https://lvynote.blog.csdn.net/article/details/149911071)

**scrubbed copy가 만들어졌다**와 **민감정보가 모든 저장 위치에서 없어졌다**는 다른 보장이다. 원본 기록, image, log, queue, model cache, backup에 정보가 남을 수 있다. 원본 보존과 완전 삭제 중 의도를 정하고, 어떤 사본이 가려졌는지 UI에 정확히 표시한다. [149911071](https://lvynote.blog.csdn.net/article/details/149911071)

원문의 Presidio 예는 특정 이름과 주소 문자열을 바꾸고 image scrub은 원본 image를 그대로 반환하는 placeholder다. 이는 실제 entity recognition/OCR/face detection 구현이 아니다. 단순 치환만으로 이름·주소·금융정보가 모두 제거된다고 보장할 수 없다. [149911071](https://lvynote.blog.csdn.net/article/details/149911071)

검수 범위는 text뿐 아니라 autocomplete, browser title, clipboard, 알림, URL, file name, OCR 문서, 비밀번호 입력창을 포함한다. false negative/positive, 원본 보존 기간과 삭제/복구 절차를 정한다.

## 7. Replay 전략과 AI adapter

### 결정성에서 적응성까지

Replay 글은 Naive(기록 입력 재생), Vanilla(화면·기록·지시를 보고 AI가 다음 action 생성), Visual(시각 정보를 이용해 목표 탐색), VisualBrowser(DOM과 화면 결합) 전략을 비교한다. 공통 interface는 현재 screenshot/window context를 보고 다음 ActionEvent를 선택하는 get_next_action_event다. [149911570](https://lvynote.blog.csdn.net/article/details/149911570)

| 전략 | 장점 | 취약점 |
| --- | --- | --- |
| 좌표 기반 | 단순하고 기록과 비교하기 쉬움 | 창 위치·배율·layout 변화에 민감 |
| DOM/accessibility | 의미 있는 role/name/selector 가능 | 권한·지원 앱, stale selector, 중복 이름 |
| vision 기반 | 비웹 UI와 위치 변화에 적응 여지 | OCR/vision 오류, 모호한 목표 |
| AI 계획 기반 | 자연어 목표와 현재 context 조합 가능 | 비결정성, provider 변화, 예기치 않은 조작 |

원문 base loop는 screenshot과 active window를 얻어 strategy에 전달하고 생성 action을 playback에 보내는 예다. GUI 입력은 실제 상태를 바꾸므로 모델 응답을 곧바로 실행하지 않는다. 허용 앱·도메인·action, 위험한 확인 버튼, 최대 단계/시간/재시도, dry-run, 사용자 승인, 중단 장치를 둔다. 구매·삭제·계정 변경처럼 결과가 큰 동작은 명시적 승인 없이 실행하지 않는다. [149911570](https://lvynote.blog.csdn.net/article/details/149911570)

### Provider driver와 fallback

원문은 prompt coordinator가 OpenAI/Google/Anthropic adapter를 차례로 호출하고 provider별 driver가 text/image payload와 응답을 변환하는 구조를 설명한다. 상위 replay가 개별 공급자 API를 직접 다루지 않게 하려는 adapter pattern이다. [149911570](https://lvynote.blog.csdn.net/article/details/149911570)

그러나 모든 provider에 screenshot과 prompt를 보낼 수 있는 자동 fallback은 개인정보상 안전하다는 보장이 없다. provider별 처리 계약, 데이터 보존, region, 허용 모델과 credential을 확인하고 승인된 목록만 사용한다. auth 오류나 policy 위반까지 catch-all 예외로 다른 provider에 보내면 원인을 숨기고 정보 처리 경계를 바꿀 수 있다. timeout, HTTP status, retry budget, response schema 검증을 추가한다. [149911570](https://lvynote.blog.csdn.net/article/details/149911570)

원문 driver 예시는 model/API 이름과 request 구조를 설명할 뿐 최신 API로 검증되지 않았다. prompt/screenshot response를 cache하면 secret 포함 여부, retention, encryption, cache key와 삭제 가능성도 검토한다. [149911570](https://lvynote.blog.csdn.net/article/details/149911570)

## 8. 구현 검토 체크리스트

- 기록 대상 창/화면/DOM을 사용자에게 알리고 녹화를 쉽게 중단하게 한다.
- 필요한 event만 수집하고 frame sampling과 retention을 정한다.
- 원본과 scrubbed copy에 다른 access/retention을 적용한다.
- timestamp source, schema version, recording ID와 변환 provenance를 저장한다.
- SQLAlchemy Session을 worker 사이에서 공유하지 않는다.
- 모든 scrub worker의 성공을 확인한 뒤 완료 상태를 기록한다.
- scrub provider의 no-op/partial failure를 감지하고 실제 품질 한계를 표시한다.
- 모델 provider allowlist, secret handling, timeout/status/schema validation을 둔다.
- action target을 설명하고 고위험 동작은 사람 승인을 받는다.
- worker crash, 취소, timeout, window mismatch, partial recording을 처리한다.

이 checklist는 원문 다섯 편의 설계를 안전한 응용 프로그램으로 발전시키기 위한 합성 제안이다. 원문이 모든 통제를 구현했다고 의미하지 않는다. [149885367](https://lvynote.blog.csdn.net/article/details/149885367) [149908561](https://lvynote.blog.csdn.net/article/details/149908561) [149911071](https://lvynote.blog.csdn.net/article/details/149911071) [149911570](https://lvynote.blog.csdn.net/article/details/149911570)

## 연습 문제와 답

1. 30 FPS라고 적힌 것만으로 입력과 screenshot이 정확히 동기화됐다고 할 수 없는 이유는?
   - FPS는 sampling rate일 뿐 timestamp source, capture 지연, input queue 순서, clock 간 차이를 설명하지 않는다. [149885367](https://lvynote.blog.csdn.net/article/details/149885367)
2. press/release 네 개를 type event 하나로 합칠 때 원본 children을 남기는 이유는?
   - 묶인 이벤트가 어떤 원자 입력에서 만들어졌는지 추적할 수 있다. 일부 입력 후 실패했다면 현재 창의 포커스와 입력값을 확인하고, 적용할 동작이 확실할 때만 남은 입력을 수행한다. 어디까지 반영됐는지 모르면 재생을 중단한다. [149908561](https://lvynote.blog.csdn.net/article/details/149908561)
3. SQLAlchemy Session을 scrub thread 여러 개가 공유하면?
   - 트랜잭션 상태와 flush/close가 충돌할 수 있다. 작업자별 세션을 만들고 결과를 동기화한다. [149908561](https://lvynote.blog.csdn.net/article/details/149908561), [149911071](https://lvynote.blog.csdn.net/article/details/149911071)
4. scrubbed copy가 있고 raw recording도 남으면 무엇을 보장할 수 없는가?
   - raw에 개인정보가 남아 있어 완전 삭제나 전체 저장소 비식별을 보장할 수 없다. [149911071](https://lvynote.blog.csdn.net/article/details/149911071)
5. CORS가 cross-origin iframe의 parent DOM 접근을 허용하는가?
   - 아니다. HTTP 응답 공유 정책과 iframe DOM 권한은 다른 경계다. [149885367](https://lvynote.blog.csdn.net/article/details/149885367)
6. OpenAI 요청 실패 때 어떤 예외든 Google로 자동 fallback하면?
   - auth/policy 오류가 숨겨질 수 있고 prompt/screenshot이 다른 provider로 넘어가 정보 경계가 바뀐다. [149911570](https://lvynote.blog.csdn.net/article/details/149911570)
7. AI replay가 구매 버튼을 클릭하려 한다. 어떤 조치를 두는가?
   - 구매 대상·가격·계정·제출 결과를 보여주고 명시 승인 후 동작한다. [149911570](https://lvynote.blog.csdn.net/article/details/149911570)

## 용어집

| 용어 | 뜻 |
| --- | --- |
| Recording | 함께 재생/조회되는 한 번의 기록 session |
| ActionEvent | 키보드/마우스 입력을 나타내는 event |
| WindowEvent | 입력 시점의 application window context |
| BrowserEvent | DOM node/selector 등 웹 요소 문맥 |
| monotonic clock | 경과 시간을 재며 시간이 역행하지 않는 clock |
| parent/child event | 고수준 동작과 원자 입력의 연결 관계 |
| SQLAlchemy Session | ORM transaction/identity map 작업 단위 |
| scrub | 텍스트·이미지의 민감 데이터를 가리거나 제거하는 처리 |
| adapter | 상위 인터페이스를 유지하며 provider API를 변환하는 계층 |
| fallback | 한 구현 실패 후 다른 구현으로 재시도하는 정책 |
| replay | 기록과 현재 context를 바탕으로 GUI action을 실행하는 과정 |
| least privilege | 작업에 필요한 최소 권한만 주는 보안 원칙 |

## 원문 출처, 저작권 및 검토 범위

아래 다섯 CSDN 원문 본문을 모두 Chrome 렌더링 페이지에서 읽었다. 녹화·데이터 모델, GUI/config, event merge/database, scrub, replay/AI driver 내용을 한국어로 재구성하고 새 예제·연습·안전성 리뷰를 덧붙였다. 원문 페이지의 라이선스 표시는 본문 확인 범위에서 판독하지 못했으므로 재배포 전에 각 원문 저작권 조건을 별도 확인한다. 긴 원문 문장을 복사하지 않았다.

- [CSDN 원문 149885367 — 녹화 엔진과 데이터 모델](https://lvynote.blog.csdn.net/article/details/149885367)
- [CSDN 원문 149905696 — GUI context와 시스템 구성](https://lvynote.blog.csdn.net/article/details/149905696)
- [CSDN 원문 149908561 — 이벤트 처리·DB 관리](https://lvynote.blog.csdn.net/article/details/149908561)
- [CSDN 원문 149911071 — 데이터 scrub](https://lvynote.blog.csdn.net/article/details/149911071)
- [CSDN 원문 149911570 — replay 전략과 AI driver](https://lvynote.blog.csdn.net/article/details/149911570)
