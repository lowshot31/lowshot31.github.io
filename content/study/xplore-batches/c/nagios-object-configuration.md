---
title: "Nagios 구성 선언에서 모니터링 객체로"
description: "텍스트 객체 정의, 템플릿 상속, 의존 관계를 런타임 모니터링 모델로 바꾸는 흐름을 이해한다."
stage: nagios-object-configuration
order: 107
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["149315053"]
---

# Nagios 구성 선언에서 모니터링 객체로

Nagios Core는 모니터링할 호스트와 서비스, 검사 명령, 알림 담당자와 의존 관계를 선언형 설정 파일로 정의한다. 시작 과정에서 설정을 읽고 해석해 메모리 모델을 만들고 객체끼리 연결하며 유효성을 검사한다. 설정은 운영 서비스에 영향을 주므로 버전 관리와 사전 검증이 중요하다.

## 학습 목표

- Host, Service, Command, Timeperiod, Contact, Dependency 역할을 구분한다.
- 템플릿 상속과 객체 연결의 효과를 설명한다.
- 구성 오류와 모니터링 공백을 반영 전 검증한다.
- 운영 구성 변경을 CI와 review에 연결한다.

## 1. 선언형 객체 정의

Host는 장비·서버를, Service는 그 장비에서 확인할 HTTP/디스크 같은 검사 대상을 나타낸다. Command는 plugin 실행 방법, Contact/Contactgroup은 알림 수신자, Timeperiod는 검사·알림 시간, Dependency는 장애 전파 관계를 표현한다. 템플릿으로 공통 설정을 재사용하고 개별 host/service에는 차이만 남긴다.

    define host {
        use                    generic-linux-host
        host_name              api-staging-01
        address                192.0.2.10
        check_command          check-host-alive
        max_check_attempts     4
        contact_groups         platform-oncall
    }

이 값은 구조 예시다. 실제 Nagios 버전의 시간 단위, plugin argument, inheritance 및 interval 정책을 공식 문서에서 확인한다. 운영 주소나 개인정보를 예제에 공개하지 않는다.

## 2. 파일 파싱에서 인메모리 연결까지

주 설정의 경로를 읽고 object definition 파일을 파싱한 뒤 host/service/command 객체를 만들고 서로 참조를 해석한다. 같은 이름의 서비스가 올바른 host를 가리키는지, command가 존재하는지, dependency 대상이 누락되지 않았는지 검사한다. 런타임 상태 저장소와 객체 정의는 다른 책임이다.

    nagios -v /path/to/nagios.cfg

구성 검증을 배포 파이프라인에 넣고 오류 시 reload를 차단한다. 기능별 디렉터리로 나누고 템플릿 계층은 단순하게 유지한다. CMDB에서 설정을 자동 생성하더라도 결과 diff와 변경 권한을 검토한다.

## 연습과 답

서비스 검사 명령은 템플릿에 있지만 실제 호스트에 연결되지 않았다. 어떤 결과와 검사가 필요한가?

**답:** command가 있어도 모니터링 service 객체가 생성되지 않아 감시 공백이 생긴다. 필수 서비스 목록·host 관계의 누락을 검사하고 staging의 예상 topology와 비교한다.

## 용어

- **Host/Service object**: 장비와 그 장비에서 확인할 검사 대상을 나타내는 선언.
- **Command**: 검사/알림 플러그인을 실행하는 구성 정의.
- **template inheritance**: 공통 설정을 상위 템플릿에서 재사용하는 기능.
- **object dependency**: 한 객체의 검사 판단이 다른 객체에 의존하는 관계.
- **config validation**: 설정 문법·참조·완전성을 점검하는 단계.

## 원문에서 확인한 범위

- [Nagios 모니터링 객체와 설정 로딩](https://lvynote.blog.csdn.net/article/details/149315053)
