---
title: "스마트홈 기기 통합의 신뢰 경계: HomeKit, NFC, MQTT와 NVS"
description: "ESP32 HomeKit 액세서리 구조를 개념적으로 읽고 인증·명령·이벤트·저장 데이터 경계를 검토한다."
stage: smart-home-trust-boundaries
order: 106
kind: 원문 기반 보안 아키텍처 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["155284149", "155284405", "155284509", "155310524"]
---

# 스마트홈 기기 통합의 신뢰 경계: HomeKit, NFC, MQTT와 NVS

원문 HomeKey-ESP32는 HomeSpan으로 HomeKit 서비스/특성을 노출하고, NFC 처리 계층이 인증 결과를 만들고, MQTT로 스마트홈과 상태를 공유하며, NVS에 설정을 유지하는 구성을 설명한다. 스마트 도어락은 물리적 출입을 제어하는 보안 기기다. 이 장은 모듈 관계와 검토 원칙을 다루며 인증 프로토콜 재현·키 추출·잠금/해제 실행 코드는 싣지 않는다.

## 학습 목표

- HomeKit 서비스와 특성, NFC 인증, MQTT의 역할을 나눈다.
- 인증 결과와 일반 상태 이벤트의 차이를 설명한다.
- 영구 설정이 RAM과 비휘발성 저장 사이를 이동하는 흐름을 안다.
- 스마트락 연동에서 최소 권한과 안전한 실패 정책을 도출한다.

## 1. 컴포넌트 경계

- **HomeSpan**: ESP32 기능을 HomeKit accessory/service/characteristic으로 표현하는 프레임워크.
- **NFC 인증 계층**: 외부 자격 증명이 유효하고 승인됐는지 판단하는 민감한 경계.
- **MQTT**: 시스템 사이 상태 이벤트·명령 메시지를 전달하는 브로커 채널.
- **NVS**: 전원이 끊겨도 설정을 보존하는 비휘발성 저장소.
- **Application/driver**: 검증된 상태를 보드와 연결한다.

UI에 목표 상태가 보이는 것과 물리 잠금 장치의 실제 상태는 다르다. 명령 성공 이벤트만으로 실제 상태를 가정하지 말고 센서 피드백을 구분해 표시한다.

## 2. 이벤트와 명령의 신뢰 수준

MQTT broker에 메시지를 게시할 수 있다는 사실은 잠금 동작을 허용할 자격 증명이 아니다. 명령 수신자는 topic ACL, TLS, 장치별 인증, replay 방지, payload 검증과 감사 기록을 적용해야 한다. 인증 성공 이벤트를 외부에 공유할 때 사용자 식별자나 key ID를 기본적으로 노출하지 말고 필요한 최소 정보만 보낸다.

NFC 인증 내부 handshake 세부사항은 공개 표준과 검증된 라이브러리에 위임한다. 직접 암호를 설계하거나 debug 경로에서 검증을 생략하지 않는다. 인증 실패·통신 불일치 시 임의로 잠금을 변경하지 않는 정책과 수동 절차를 검증한다.

## 3. NVS 영속 설정

원문은 MQTT·HomeKit·장치 설정을 NVS blob에서 읽어 RAM의 구조화 C++ 객체로 변환하고, 변경 값을 다시 저장하는 흐름을 보여준다. schema version, 유효성 검사, 원자성, 손상/마이그레이션, 기본값 복구를 고려한다. 비밀번호·키·pairing 데이터는 일반 로그에 남기지 않고 보호와 수명 주기를 정의한다. raw struct 메모리 복사를 영구 포맷으로 삼으면 컴파일러 padding과 버전 변경에 취약하므로 안정된 serialization schema를 쓴다.

## 설계 검토 질문

1. MQTT broker의 비인가 클라이언트는 어떤 권한을 갖는가?
2. 오래된 retained message가 재생되면 UI는 어떻게 표시되는가?
3. 실제 잠금 센서와 목표 characteristic이 다르면 어떤 경고를 내는가?
4. NVS 손상 시 pairing/credential을 어떻게 안전하게 복구 또는 폐기하는가?

**답 방향:** 최소 권한 ACL과 인증된 TLS, sequence/replay 대응, 실제 센서 기반 현재 상태, 비밀 삭제·재등록 절차를 검토한다.

## 용어

- **accessory/service/characteristic**: HomeKit의 기기·기능·상태 속성 계층.
- **retained message**: MQTT broker가 구독자에게 마지막 값을 다시 전달하도록 저장하는 메시지.
- **NVS**: ESP 계열 장치의 설정 등을 보존하는 비휘발성 저장소.
- **least privilege**: 서비스가 필요한 최소 권한만 갖게 하는 원칙.
- **desired/actual state**: 요청된 목표 상태와 하드웨어에서 확인한 실제 상태.

## 원문에서 확인한 범위

- [ESP32 HomeSpan/HomeKit 구성](https://lvynote.blog.csdn.net/article/details/155284149)
- [HomeKey NFC 프로토콜 계층](https://lvynote.blog.csdn.net/article/details/155284405)
- [MQTT 상태 이벤트와 메시지 흐름](https://lvynote.blog.csdn.net/article/details/155284509)
- [NVS 설정 지속화](https://lvynote.blog.csdn.net/article/details/155310524)
