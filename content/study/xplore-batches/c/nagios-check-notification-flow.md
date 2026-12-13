---
title: "Nagios 이벤트 루프부터 알림까지: 스케줄링과 worker 분리"
description: "이벤트 큐, 검사 worker, 결과 반영, notification 조건과 CGI 조회 흐름을 연결해 이해한다."
stage: nagios-check-notification-flow
order: 108
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["149326069", "149330355", "149333775", "149311702"]
---

# Nagios 이벤트 루프부터 알림까지: 스케줄링과 worker 분리

Nagios Core는 구성된 host/service 객체를 일정에 맞춰 검사하고 결과를 상태로 바꾸며, 필요한 담당자에게 통지한다. 검사 플러그인이 느리더라도 주 엔진이 멈추지 않도록 worker 프로세스에 맡길 수 있다. 원문은 이벤트 큐, 작업 위임, 결과 처리, 알림 조건, CGI 상태 조회를 하나의 운영 파이프라인으로 설명한다.

## 학습 목표

- 이벤트 큐와 주 실행 루프의 역할을 이해한다.
- worker 프로세스가 검사 명령을 비동기로 실행하는 이유를 설명한다.
- 상태 변화에서 알림 전까지의 gating 조건을 나열한다.
- 상태 조회 화면과 엔진 상태 데이터의 관계를 설명한다.

## 1. Scheduler는 미래 실행을 큐에 둔다

Nagios는 host·service 검사와 상태 저장 같은 미래 작업을 예약한다. 주 루프는 실행할 이벤트 시각에 맞춰 I/O를 기다리며, 반복 작업은 다음 시각에 다시 넣는다. 일반 장애 알림 여부는 검사 결과를 반영할 때 평가한다. 알림 간격은 다음 알림을 허용하는 조건이며, 그 시각에 독립 이벤트가 반드시 발송된다는 뜻이 아니다. [Nagios 알림 처리](https://assets.nagios.com/downloads/nagioscore/docs/nagioscore/4/en/notifications.html)

    구성 객체 → 최초 검사시각 계산 → event queue
      → 대기/외부 입력 처리 → 만기 검사 실행 → 다음 시각 재예약

검사 간격은 설정값과 실행 결과에 영향을 받으므로 표시된 interval을 실제 실행 시각과 혼동하지 않는다. 입력 이벤트가 들어오면 오래 대기하는 대신 루프가 깨어날 수 있다.

## 2. Worker가 느린 플러그인을 대신 실행한다

주 엔진이 매 검사 명령을 직접 실행하고 끝날 때까지 기다리면 새 이벤트와 긴급 상태 변화를 처리하지 못한다. worker 프로세스에 검사 작업을 보내고 플러그인 종료 코드와 출력을 비동기로 받으면 엔진의 핵심 루프를 유지할 수 있다. 프로세스 경계는 플러그인 오류를 격리하는 데도 도움이 된다.

검사 입력·출력, 제한 시간, worker 연결 실패, 비정상 종료를 모니터링한다. 외부 플러그인 명령은 제한된 권한으로 실행하고 민감한 인자를 로그에 기록하지 않는다.

## 3. 결과가 알림으로 이어지는 조건

검사 결과가 warning/critical이면 곧바로 매번 알리는 것이 아니다. hard state 전환 여부, notification enable, 시간대, acknowledgement, maintenance window, 의존성 억제, 허용 상태와 escalation 규칙을 검사한다. 조건을 모두 통과하면 연락처 목록과 command를 만들고 macro를 확장해 worker에게 전송한다. 알림 횟수와 마지막 알림 시각도 상태에 반영한다.

중복 알림을 억제하면서 장애 회복 알림을 놓치지 않도록 상태 전이와 notification interval을 함께 설계한다. 잘못된 의존성은 실제 다운스트림 장애를 숨길 수 있으니 운영 변경 전 검토한다.

## 4. CGI는 상태를 보여주는 소비자다

CGI 페이지는 설정과 상태 데이터에서 host/service 현황을 읽어 HTML을 만든다. 조회 권한, system command 권한, 개별 서비스 ACL을 분리한다. 화면에서 acknowledge를 제출하면 command pipe를 통해 엔진에 요청이 전달될 수 있어 인증·권한·CSRF 보호가 필요하다. 웹 화면은 소스 오브 트루스가 아니라 엔진 상태의 보기다.

## 실습과 답

서비스가 CRITICAL이 됐지만 관리자에게 알림이 안 왔다. 확인 순서를 적어 보라.

**답:** hard/soft state와 notification enable, 해당 서비스 notification option, 시간대, acknowledgement, maintenance window, parent dependency, contact/escalation, command 결과, worker queue와 알림 로그를 순서대로 확인한다.

## 용어

- **timed event**: 특정 시각에 처리하도록 큐에 넣은 작업.
- **worker process**: 주 엔진 외부에서 검사·알림 명령을 수행하는 프로세스.
- **hard state**: 재시도 조건을 거쳐 확정된 상태 변화.
- **acknowledgement**: 운영자가 문제를 확인했음을 표시하는 억제 신호.
- **NEB**: Nagios 내부 이벤트를 외부 모듈에 전달하는 확장 경계.
- **CGI**: 웹 서버 요청에 따라 동적 페이지를 생성하는 인터페이스.

## 원문에서 확인한 범위

- [Nagios 이벤트 스케줄러](https://lvynote.blog.csdn.net/article/details/149326069)
- [worker와 플러그인 작업](https://lvynote.blog.csdn.net/article/details/149330355)
- [알림 조건과 escalation](https://lvynote.blog.csdn.net/article/details/149333775)
- [CGI 상태 데이터·권한](https://lvynote.blog.csdn.net/article/details/149311702)
