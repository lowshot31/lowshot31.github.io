---
title: "동시성 버그와 순서 보장: 경쟁 상태에서 세마포어까지"
description: "데이터 경쟁·원자성·순서 위반의 위험과 조건 변수·세마포어로 명시적 happens-before를 만든다."
stage: concurrency-bugs-semaphore-ordering
order: 46
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["148425184", "150952172"]
---

# 동시성 버그와 순서 보장: 경쟁 상태에서 세마포어까지

병렬 실행에서 “코드가 위에서 아래로 작성되었으니 그 순서대로만 관측될 것”이라고 가정하면 안 된다. 실행 순서가 우연히 기대와 일치하면 버그가 잠복할 수 있다. 대표적인 결함은 공유 상태의 data race, 잠금 순환으로 인한 deadlock, 원자성 위반, 작업 단계 순서 위반이다.

## 상호 배제와 동기화

mutex는 동시에 한 흐름만 임계 상태에 들어가도록 한다. 조건 변수는 상태가 준비될 때까지 기다리게 하고, 세마포어는 허용된 이벤트/자원 수를 셈한다. 각각 목적이 다르다. 속도 비교 하나로 primitive를 선택하지 말고 데이터 소유권, 대기 조건, 깨어나는 쪽의 상태 재검사를 기준으로 고른다.

Therac-25 사례가 보여 주듯이 안전이 중요한 시스템에서 소프트웨어 상태 검사만으로 기계 인터록을 대체하면 경쟁 창이 위험한 결과를 낳을 수 있다. 물리 안전 경계에는 독립 하드웨어 제약, 검증된 상태 전이, fail-safe 동작과 시험이 필요하다.

## worked example: 세 단계 순서를 세마포어로 표현

    std::binary_semaphore first_done{0};
    std::binary_semaphore second_done{0};

    void first() {
        print_first();
        first_done.release();
    }

    void second() {
        first_done.acquire();
        print_second();
        second_done.release();
    }

    void third() {
        second_done.acquire();
        print_third();
    }

실행 순서는 스레드 생성 순서에 기대지 않고 acquire/release 의존성으로 표현된다. semaphore 객체의 초기값과 함수 수명은 모든 실행 흐름에서 유지해야 한다. C++20 버전과 실제 빌드 옵션도 확인한다.

## 연습과 답

두 스레드가 A, B mutex를 서로 반대 순서로 잠근다. 무엇이 위험한가? 각자 한 잠금을 쥔 채 다른 잠금을 기다리는 순환 대기가 생긴다. 전역적으로 일관된 잠금 순서를 정해 사이클을 끊는다.

## 용어

- **data race**: 동기화 없이 동일 메모리에 동시 접근하며 하나 이상이 쓰는 상태.
- **원자성 위반**: 여러 단계 작업이 다른 흐름의 중간 관측·변경에 노출되는 오류.
- **순서 위반**: 의존 작업이 요구된 순서와 다른 순서로 관측되는 오류.
- **binary semaphore**: 횟수 최대치가 1인 이벤트/진행 신호.
