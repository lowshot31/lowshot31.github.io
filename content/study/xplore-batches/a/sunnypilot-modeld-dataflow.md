---
title: "sunnypilot modeld: 카메라 입력에서 주행 예측 메시지까지"
description: modeld 원문을 데이터 흐름 중심으로 정리하고, 학습 예제와 실제 차량 제어·안전 인증을 엄격히 구분한다.
stage: sunnypilot-modeld
order: 66
kind: 안전 경계 표시 원문 학습서
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, sunnypilot, openpilot, modeld, message-pipeline, safety-critical]
source_ids: [150780458]
coverage_status: complete
sources-read: [150780458]
---

# sunnypilot modeld: 카메라 입력에서 주행 예측 메시지까지

> 이 장은 원문에 나온 소프트웨어 구조를 읽는 자료다. 차량에 탑재하거나 제어 값을 조정하는 방법이 아니며, 도로 테스트·안전 인증을 대신하지 않는다.

## 학습 목표

- 원문이 설명하는 modeld 입력, 모델 추론, 파싱, 메시지 발행 흐름을 설명한다.
- 모델의 예측 메시지와 실제 차량 actuator 명령을 구분한다.
- 지연, 누락 frame, calibration, freshness, safety fallback을 점검 항목으로 만든다.

**선행 지식:** Python, publish/subscribe 메시징, camera frame과 tensor, 차량 계획/제어 개념.

## 1. modeld의 데이터 흐름

원문은 sunnypilot의 `modeld`가 카메라 frame 및 차량/운전자/calibration 입력을 받아 vision/policy 계열 모델을 실행하고, 결과를 `modelV2`, `drivingModelData`, `cameraOdometry` 같은 메시지로 발행한다고 설명한다. subscriber인 controls/planner 등은 메시지를 구독해 자신의 계산에 사용한다. [150780458]

~~~mermaid
flowchart LR
  CAM[카메라 frame] --> MD[modeld 입력 버퍼·전처리]
  STATE[차량 상태·calibration·운전자 입력] --> MD
  MD --> VM[vision features]
  VM --> PM[policy / trajectory prediction]
  PM --> PARSE[raw tensor parsing]
  PARSE --> MSG[modelV2·drivingModelData·cameraOdometry]
  MSG --> PLAN[downstream planner/control components]
~~~

그림은 원문 본문을 토대로 한 학습용 구조도다. 실제 모델의 입력/출력 schema와 메시지 필드가 모든 sunnypilot/OpenPilot 리비전에서 같은 것은 아니다. [150780458]

## 2. Raw output은 곧바로 제어 값이 아니다

원문은 모델 output에서 plan trajectory, predicted velocity/acceleration/yaw 등을 읽고 `get_action_from_model`에서 목표 시각의 desired curvature/acceleration을 추정한 뒤 smoothing하는 코드 조각을 보여 준다. 이어 결과 메시지를 채워 publish한다. [150780458]

핵심 경계는 “모델 예측”과 “차량이 실제로 수행하는 제어”의 분리다. 이 원문은 예측과 downstream consumer를 소개할 뿐, 해당 출력이 정확하다거나 안전한 차량 동작을 보증하지 않는다. 글의 “10초 경로를 정확히 안다”, “눈과 crystal ball” 같은 비유는 의인화·과장으로 읽고, model output은 불확실성·시간 정렬·센서 오차가 있는 추정치로 취급한다. [150780458]

## 3. 코드 리뷰에서 확인할 것

- frame ID와 sensor timestamp가 입력부터 출력까지 올바르게 전달되는가?
- stale frame, dropped frame, 카메라 지연, calibration 변경을 어떻게 감지하는가?
- `sm.updated[...]`가 false일 때 오래된 상태를 재사용하는 규칙은 무엇인가?
- model inference duration과 deadline miss가 기록되는가?
- output NaN/Inf, 범위 위반, 빈 output에 안전한 fallback이 있는가?
- planner/control 쪽에서 confidence, validity, freshness를 검사하는가?
- 모델 및 parser 버전이 메시지 schema와 함께 기록되는가?

원문은 frame drop ratio, execution time, calibration freshness 같은 필드 일부를 보여 주지만, 전체 fail-safe 절차와 안전 보증 근거는 제공하지 않는다. [150780458]

## 4. 합성 학습 예제

다음은 publish/subscribe 데이터 흐름을 실습하기 위한 **가짜 입력 예시**다. 차량에 명령을 보내지 않는다.

~~~python
# 학습용 의사 코드: 실제 cereal schema/API가 아니다.
if message_is_new("modelV2"):
    prediction = read_prediction("modelV2")
    if not prediction.valid or is_stale(prediction.timestamp):
        record("prediction unavailable")
    else:
        plot(prediction.path, prediction.velocity)
~~~

실습에서는 recorded/offline data를 사용해 timestamp alignment, parser output, invalid-data handling만 검사한다. 차량에 적용하는 실험은 별도의 승인·시험 절차와 안전 엔지니어링이 필요하며 이 노트는 그 지침이 아니다.

## 연습 문제와 답

**Q1. `modelV2`에 desired curvature 필드가 있으면 steering이 바로 그 값으로 바뀌는가?**  
아니다. 원문은 해당 값을 downstream components가 읽는다고 설명한다. 실제 제어기, 제한, feedback, safety checks와 actuator command까지 추적해야 한다. [150780458]

**Q2. CPU/GPU inference가 빨랐다는 평균만으로 실시간 요구사항을 판단할 수 있는가?**  
아니다. tail latency, deadline misses, thermal throttling, frame drop, system load와 sensor freshness를 함께 평가한다.

**Q3. 원문 예의 `sm.update(0)`에서 새 메시지가 없으면?**  
새 값으로 해석하지 말고 freshness/updated flag를 확인한다. stale data 재사용 정책은 실제 downstream safety design을 읽어야 한다. [150780458]

## 용어 사전

| 용어 | 설명 |
|---|---|
| `modeld` | 원문에서 카메라/차량 입력을 받아 모델 예측을 publish하는 daemon |
| `SubMaster` / `PubMaster` | 원문 예시의 구독·발행 추상화 |
| `modelV2` | 원문이 주요 예측 메시지로 소개하는 schema 이름 |
| Latency | 입력 취득부터 유효 출력까지 걸리는 시간 |
| Freshness | 값이 지정된 deadline 안의 최신 데이터인지 여부 |

## 출처와 검증 범위

- [150780458 — sunnypilot model daemon](https://lvynote.blog.csdn.net/article/details/150780458): 카메라·차량 입력, 모델 실행, 메시지 발행, action 추출 예시.

원문은 코드 일부를 축약하며 safety case, 실제 차량 시험, 최신 schema를 제공하지 않는다. 재현성이나 도로 안전에 대한 근거로 사용할 수 없다. 원문 라이선스를 본문에서 판독하지 못해 코드를 장문 재사용하지 않고 설명만 재구성했다.
