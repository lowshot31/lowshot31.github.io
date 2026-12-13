---
title: Avoid-MPC의 비행 상태 머신과 데이터 흐름
description: ROS 기반 드론 회피 시스템에서 상태 전이, 센서 콜백, 주기 실행, 제어 명령이 맡는 역할을 학습한다.
stage: avoid-mpc-state-machine
order: 41
kind: 원문 기반 심화 교재
publish: true
source_ids: [154500290, 154500703]
coverage_status: authored_from_read_bodies
---

# Avoid-MPC의 비행 상태 머신과 데이터 흐름

이 장은 X-Plore의 Avoid-MPC 개요와 `AvoidanceStateMachine` 설명을 읽고, 비행 제어 프로그램을 상태·입력·판단·출력으로 나누어 다시 구성한다. 프로젝트 개요는 깊은 수식보다 시스템의 큰 흐름을 소개하고, 상태 머신 원문은 `INIT`, `WAIT`, `TAKEOFF`, `TASK`, `LAND`의 전이와 ROS 콜백·타이머·명령 발행 예를 다룬다. 실제 비행 성능이나 안전성을 검증한 설명은 아니므로, 시뮬레이터 밖에 그대로 적용하면 안 된다.

## 1. 전체 흐름: 관측에서 제어까지

비행 제어기는 센서 데이터를 받고 현재 상태를 갱신한 뒤, 정해진 주기로 다음 행동을 계산하여 비행체에 명령한다.

```text
센서/운영 명령
      ↓
콜백이 상태 데이터 갱신
      ↓
주기적 Step()이 현재 상태와 조건 확인
      ↓
상태 전이 또는 계산 결과 결정
      ↓
ROS 토픽으로 제어 명령 발행
```

원문에 나온 예시는 위치·속도 정보를 담는 오도메트리, 자세·가속도와 관련된 IMU, 장애물 관측을 위한 깊이 영상이다. MPC와 이중 KD-tree는 별도의 계획·근접 장애물 처리 모듈이다. 이 글의 원문에는 해당 수식과 내부 구현이 충분히 설명되어 있지 않으므로 여기서는 상태 머신이 이 모듈의 출력과 어떻게 이어지는지만 설명한다.

## 2. 상태는 허용된 생애주기를 표현한다

상태를 열거형으로 두면 “지금 어떤 동작을 수행해야 하는가”를 한 값으로 표현할 수 있다.

| 상태 | 의미 | 다음으로 넘어가는 예시 조건 |
|---|---|---|
| `INIT` | 노드·센서 준비 | 유효하고 최신인 오도메트리 확인 |
| `WAIT` | 시뮬레이터가 시작 요청을 기다림 | 오도메트리가 여전히 유효하고 최신이며, 명시적 시작 요청이 있음 |
| `TAKEOFF` | 목표 고도까지 상승 | 목표 고도 도달 |
| `TASK` | 경로 추종과 장애물 회피 수행 | 임무 완료 또는 착륙 요청 |
| `LAND` | 착륙 명령 처리 | 착륙 완료 여부 확인은 별도 설계 필요 |

아래 모델은 시작 요청을 평가하는 순간의 입력을 다시 확인한다. 원문은 `LAND`에서 메시지를 반복 발행하는 구조를 다루고 착륙 완료 후의 처리까지는 자세히 보여 주지 않는다. 학습 모델은 상태 전이 판정에 집중한다.

센서 입력을 세 가지 사전으로 표현해 같은 시작 요청을 받았을 때 결과를 비교한다.

```python
def next_state(state, *, odometry_valid, odometry_fresh, start_requested=False,
               target_reached=False, task_finished=False, landing_requested=False):
    input_ready = odometry_valid and odometry_fresh
    if state == "INIT":
        return "WAIT" if input_ready else "INIT"
    if state == "WAIT":
        return "TAKEOFF" if input_ready and start_requested else "WAIT"
    if state == "TAKEOFF":
        return "TASK" if target_reached else "TAKEOFF"
    if state == "TASK":
        return "LAND" if task_finished or landing_requested else "TASK"
    if state in {"LAND", "FAULT"}:
        return state
    return "FAULT"

ready = {"odometry_valid": True, "odometry_fresh": True}
stale = {"odometry_valid": True, "odometry_fresh": False}
missing = {"odometry_valid": False, "odometry_fresh": False}
assert next_state("INIT", **ready) == "WAIT"
assert next_state("WAIT", start_requested=True, **stale) == "WAIT"
assert next_state("WAIT", start_requested=True, **missing) == "WAIT"
assert next_state("WAIT", **ready) == "WAIT"
assert next_state("WAIT", start_requested=True, **ready) == "TAKEOFF"
```

이 코드는 상태 이름만 반환하는 오프라인 시뮬레이션이다.

## 3. 콜백은 비동기 입력을 저장한다

ROS 콜백은 메시지가 도착했을 때 호출된다. 원문 예에서는 오도메트리 콜백이 위치·자세·속도를 보관하고, IMU 콜백이 가속도 관련 값을 갱신하며, 깊이 영상 콜백이 장애물 지도에 관측값을 추가한다. 콜백의 역할은 외부 데이터를 받아 다음 제어 주기가 사용할 상태로 반영하는 것이다.

콜백이 들어오는 시점과 `Step()`이 읽는 시점은 다를 수 있다. 다중 스레드 spinner 또는 별도 처리 스레드를 쓴다면 공유 상태의 동기화, 메시지 시간표시, 오래된 데이터 배제, 콜백 지연 처리를 확인해야 한다. 모든 콜백에서 무거운 최적화를 수행하기보다 입력을 안전하게 갱신하고 제어 루프의 실행 시간을 제한하는 방식이 보통 검토된다.

```cpp
struct SensorSnapshot {
    bool odometry_ready = false;
    double x = 0.0;
    double y = 0.0;
    double z = 0.0;
    double received_at_monotonic_sec = 0.0;
};

void on_odometry(const OdometryMessage& msg, double received_at_monotonic_sec,
                 SensorSnapshot& snapshot) {
    snapshot.x = msg.position_x;
    snapshot.y = msg.position_y;
    snapshot.z = msg.position_z;
    snapshot.received_at_monotonic_sec = received_at_monotonic_sec;
    snapshot.odometry_ready = true;
}
```

`OdometryMessage`는 설명용 타입이다. 호출부에서 받은 시점을 수신 측 단조 시계로 기록하고, 제어 주기도 같은 시계에서 현재 시점을 읽어 마지막 수신 이후 경과 시간을 구한다. 이 값으로 관측 자체의 나이를 판단할 수는 없다. 지연된 메시지의 관측 시각까지 검사하려면 메시지 시각을 별도로 보관하고 송수신 시각의 기준과 단위를 맞춘다.

## 4. 주기적 Step과 출력 명령

원문에서는 ROS 타이머가 `Step()`을 반복 호출하고, 그 안의 `switch`가 현재 상태에 맞는 작업을 실행한다. TAKEOFF 중에는 현재 고도를 목표와 비교해 이륙 메시지를 내보내거나 TASK로 전이하고, TASK에서는 MPC 출력 벡터를 명령 메시지로 바꾸어 발행한다. 핵심은 계산한 결과가 언제나 유효하다고 가정하지 않는 것이다.

실습에서는 토픽이나 기기에 연결하지 않고 상태와 판정 사유를 로그에 남긴다. 가상의 입력이나 결과를 바꿨을 때 기록이 어떻게 바뀌는지 확인할 수 있다.

```text
시뮬레이션 입력 → 입력 검증
  입력 무효 또는 오래됨 → 판정 보류 로그
  입력 유효 → 상태 판단
    모의 계산 결과가 범위를 벗어남 → 실패 로그
    정상 → 모의 상태 전이 결과 로그
```

## 5. 검증 순서

상태 전이는 ROS 노드 전체를 실행하지 않고도 단위 테스트할 수 있다. 입력 조건과 기대 상태를 표로 만들고, 경계 상황을 먼저 확인한다.

| 현재 상태 | 입력 조건 | 기대 결과 |
|---|---|---|
| INIT | 오도메트리 없음 | INIT 유지 |
| INIT | 현재 오도메트리가 유효하고 최신임 | WAIT |
| WAIT | 현재 오도메트리가 유효하고 최신임, 시작 요청 없음 | WAIT 유지 |
| WAIT | 오도메트리가 끊겼거나 만료됨, 시작 요청 있음 | WAIT 유지 |
| WAIT | 현재 오도메트리가 유효하고 최신임, 시작 요청 있음 | TAKEOFF |
| TAKEOFF | 고도 미도달 | TAKEOFF 유지 |
| TAKEOFF | 목표 고도 도달 | TASK |
| TASK | 임무 완료 | LAND |

그 뒤 시뮬레이터에서 센서 지연·손실, 잘못된 시간표시, 계획기 실패, 명령 한계 초과 등을 주입한다. 테스트 결과를 실제 환경에 일반화할 수는 없으며, 하드웨어 검증과 비행 안전 승인 절차는 별도로 필요하다.

## 연습 문제

1. 오도메트리가 준비되기 전에 비행 시작 명령이 오면 어떤 상태에 머물러야 하는가?
2. 상태 전이 계산과 ROS 토픽 발행을 분리하면 어떤 테스트가 쉬워지는가?
3. `TASK`에서 계획 결과가 NaN이거나 허용 범위를 벗어나면 바로 명령을 발행해야 하는가?
4. 타이머 주기보다 계획 계산이 오래 걸리는 경우 확인할 문제 두 가지를 적어라.

### 정답

1. INIT 또는 안전 대기 상태에 머물며 필요한 센서 조건이 충족될 때까지 이륙하지 않는다.
2. 전이 로직을 순수 함수처럼 단위 테스트하고, ROS 메시지 연결 문제와 상태 판단 문제를 분리해 진단할 수 있다.
3. 안 된다. 값의 유한성, 범위, 입력 신선도를 확인하고 실패 시 명시된 안전 경로로 전환해야 한다.
4. 제어 주기 지연/누락, 큐 적체, 오래된 센서 데이터 사용, 경합 또는 타임아웃 처리 등을 확인한다.

## 용어집

| 용어 | 뜻 |
|---|---|
| 상태 머신 | 상태 집합과 전이 조건으로 시스템 동작을 제한하는 모델 |
| 오도메트리 | 위치·자세·속도 등 이동 추정값을 나타내는 입력 데이터 |
| 콜백 | 메시지나 이벤트가 도착했을 때 호출되는 함수 |
| 제어 주기 | 입력을 읽고 판단·출력을 반복하는 시간 간격 |
| MPC | 미래 동작을 최적화 문제로 계산하는 모델 예측 제어 방식 |
| failsafe | 센서/통신/계산 실패 시 위험을 낮추기 위한 대체 동작 |

## 원문 출처와 범위

- [Avoid-MPC 프로젝트 개요 — 이중 KD-tree와 MPC 기반 무지도 회피 요약 (ID 154500290)](https://lvynote.blog.csdn.net/article/details/154500290) — 본문 요약과 모듈 관계를 확인.
- [AvoidanceStateMachine — 상태·Step·콜백·명령 발행 (ID 154500703)](https://lvynote.blog.csdn.net/article/details/154500703) — 상태 흐름과 단순화된 코드 예시를 확인.

이 장의 상태 전이 예제와 연습 코드는 학습을 위해 새로 구성했다. 원문은 일부 구현을 생략한 개념 설명이므로, 실제 API·메시지·스레딩·안전 특성은 해당 저장소의 같은 리비전 코드와 ROS 환경에서 확인해야 한다.
