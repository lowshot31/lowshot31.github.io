---
title: "NimBLE와 FreeRTOS: 이벤트, 임계 구역, 지연 타이머"
description: "포트 초기화부터 이벤트 소비, 데이터 경쟁 방지와 비차단 타이머 콜백까지 연결한다."
stage: nimble-freertos-event-concurrency
order: 116
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["149719296", "149721601", "149724975", "149748007"]
---

# NimBLE와 FreeRTOS: 이벤트, 임계 구역, 지연 타이머

NimBLE는 프로토콜 스택이고 FreeRTOS는 작업과 스케줄링을 제공한다. 포트 초기화는 필요한 host/controller 실행 흐름을 연결하고 이벤트 큐를 준비하는 출발점이다. 앱은 무선 인터럽트에서 긴 처리를 하지 않고, 이벤트를 큐에 넣어 태스크 문맥에서 다룬다.

## 이벤트 큐와 timer callout

ble_npl_event는 콜백과 인자, 큐 상태를 담는 이벤트 객체이고 ble_npl_eventq는 이벤트를 대기시키는 큐다. 여러 생산자가 이벤트를 제출하고 소비자 태스크가 꺼내 실행하는 생산자-소비자 구조로 볼 수 있다. 큐 용량이 유한하므로 과부하 때의 중복 제출·드롭·재시도 정책도 정해야 한다.

이 FreeRTOS 포트에서 소프트웨어 타이머는 타이머 서비스 태스크에서 만료를 처리하고 이벤트 큐를 깨운다. 사용자 콜백은 이벤트를 소비하는 태스크가 실행한다. 만료 콜백이 길어지면 같은 서비스 태스크의 다른 타이머에 영향을 줄 수 있다. reset/stop/is_active를 통해 수명과 재설정 동작을 관리한다.

## 동기화와 volatile

공유 상태를 잠깐 보호해야 하는 구간은 포트의 critical enter/exit로 감싼다. 구간은 매우 짧아야 하고, 그 안에서 블로킹 호출이나 오래 걸리는 로깅을 해서는 안 된다. 일반 태스크 간 복합 상태 공유에는 FreeRTOS mutex·semaphore 등 목적에 맞는 동기화 primitive를 선택한다.

volatile은 특정 메모리 읽기·쓰기의 컴파일러 최적화를 제한할 뿐이다. 원자성, 상호 배제, C/C++ 메모리 모델의 happens-before를 제공하지 않는다. counter++는 읽기·수정·쓰기의 복합 연산이므로 volatile만으로 경쟁 상태를 해결하지 못한다.

## worked example: 지연 작업을 이벤트로 넘기기

    static void timeout_event(struct ble_npl_event *event) {
        struct AppState *state = ble_npl_event_get_arg(event);
        state->timeout_pending = true;  // 실제 제품에서는 동기화 정책 적용
    }

초기화 단계에서 event queue와 callout을 같은 host task 문맥에 연결한다. 연결 후 reset(delay_ticks), stop()으로 지연 동작을 관리한다. 상태를 여러 태스크가 동시에 쓴다면 위의 단순 대입도 mutex나 원자적/메시지 기반 설계로 보호해야 한다. BLE 콜백 안에서는 빠른 상태 전이와 이벤트 제출만 하고, 무거운 I/O는 전용 태스크에 맡긴다.

## 연습과 답

타이머 만료 함수에서 플래시 저장을 수행해도 되는가? 이벤트를 제출하고 작업 태스크에서 저장해야 한다. 긴 I/O가 프로토콜 응답성을 막지 않게 한다.

## 용어

- **NPL**: NimBLE가 운영체제별 기능을 추상화하는 이식 계층.
- **임계 구역**: 공유 상태를 보호하기 위한 짧은 동기화 구간.
- **callout**: 지연 만료 후 이벤트를 전달하는 NimBLE 타이머 추상화.
- **tick**: RTOS 스케줄러의 시간 단위.
