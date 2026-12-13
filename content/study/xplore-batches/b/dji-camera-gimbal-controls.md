---
title: DJI SDK 카메라와 짐벌 제어 기초
description: 카메라 촬영 설정과 짐벌 방향 조작을 구분하고, 장치별 초기화와 명령 결과를 다룬다.
stage: dji-camera-gimbal-controls
order: 91
kind: 원문 기반 심화 교재
publish: true
source_ids: [154015681]
coverage_status: authored_from_read_bodies
---

# DJI SDK 카메라와 짐벌 제어 기초

이 장은 X-Plore의 CameraModule/GimbalModule 본문을 읽고 촬영 장치와 방향 장치를 각각 어떤 역할로 다루는지 정리한다. 원문은 Vehicle에서 CameraManager와 GimbalManager를 얻고, 페이로드 인덱스로 대상 장치를 초기화한 뒤 촬영 모드를 설정하고 사진을 찍는 흐름을 제시한다. 기체 모델, 탑재물, SDK 버전에 따라 기능과 API가 다르므로 아래 코드는 구조를 익히는 학습용 의사 코드다.

## 1. 카메라와 짐벌은 다른 기능 모듈

| 기능 | 담당 모듈 | 예시 |
|---|---|---|
| 사진 촬영·동영상 녹화 | CameraModule | 촬영 모드 설정, 단일 사진 또는 녹화 시작/중지 |
| 영상 설정 | CameraModule | ISO, 셔터, 노출 보정, 포커스, 줌 등 지원되는 값 변경 |
| 시선 방향 조절 | GimbalModule | 피치·롤·요 회전, 기본 자세 복귀 |
| 여러 장치 선택 | CameraManager/GimbalManager | 페이로드 인덱스로 실제 카메라·짐벌 모듈을 선택 |

사진의 노출/모드와 카메라가 향하는 방향은 별개의 상태다. 앱은 “사진을 찍는다”는 명령과 “짐벌을 아래로 향한다”는 명령을 각각 검사하고, 실제 장치 상태도 별도로 확인한다.

## 2. 장치 선택과 초기화

원문은 관리자에서 메인 페이로드 인덱스를 지정해 CameraModule과 GimbalModule을 초기화한다. 여러 카메라가 달린 기체에서는 0번 인덱스를 모든 환경에서 메인 카메라라고 가정하지 말고, 연결된 장치와 지원 기능을 확인한다.

```cpp
auto cameraManager = vehicle.camera_manager();
auto gimbalManager = vehicle.gimbal_manager();

PayloadIndex cameraId = discover_supported_camera();
PayloadIndex gimbalId = discover_associated_gimbal(cameraId);

if (!cameraManager.initialize(cameraId)) return Error::CameraInit;
if (!gimbalManager.initialize(gimbalId)) return Error::GimbalInit;
```

타입과 메서드는 구조를 보여 주기 위한 가상 API다. 실제 OSDK에는 해당 버전의 명칭·열거값·초기화 조건을 적용한다.

## 3. 촬영 명령은 모드 전환부터

원문 예시는 사진을 찍기 전에 카메라를 촬영 모드로 바꾸고, 모드 변경 성공을 확인한 다음 단일 촬영을 요청한다. 실제 앱에서는 고정 `sleep()`으로 전환 완료를 추측하기보다 SDK가 주는 응답/상태 이벤트를 활용한다. 실패하면 사진 촬영 요청을 이어서 보내지 않는다.

```cpp
Result<void> capture_one_photo(Camera& camera) {
    auto modeResult = camera.set_mode(Mode::Photo);
    if (!modeResult.ok()) return Error::ModeChangeFailed;

    auto captureResult = camera.capture(CaptureMode::Single);
    if (!captureResult.ok()) return Error::CaptureFailed;

    // 반환 성공을 파일 저장 완료로 단정하지 말고,
    // SDK 지원 상태나 저장 매체 이벤트로 완료를 확인한다.
    return wait_for_capture_completion(camera);
}
```

사진이 촬영되었다는 결과와 이미지 파일이 저장·동기화되었다는 결과는 서로 다를 수 있다. 저장 매체 가용성, 남은 공간, 촬영 진행 상태와 오류 이벤트를 다룬다.

## 4. 짐벌 방향과 좌표계

짐벌은 카메라의 방향을 제어한다. 원문은 아래쪽을 향하는 피치의 예로 약 `-90°`를 언급하지만, 축의 부호·좌표계·각도 한계는 모델과 SDK 정의로 확인해야 한다. 임의의 각도 값을 여러 기체에 공통 상수로 적용하면 안 된다.

```cpp
auto limits = gimbal.query_limits();
Angle pitch = clamp(requested_pitch, limits.pitch_min, limits.pitch_max);

auto result = gimbal.rotate({.pitch = pitch,
                             .roll = Angle{0},
                             .yaw = Angle{0}});
if (!result.ok()) report_gimbal_error(result);
```

기체가 움직이는 중 카메라를 조작한다면 비행 임무의 제어 권한, 안전한 동작 범위, 충돌/촬영 금지 영역과 동시 제어 정책을 함께 검토한다. 원문 예제의 “카메라 동작에는 비행 제어 권한이 보통 필요 없다”는 설명을 비행 중 안전/권한 면제의 보장으로 해석하지 않는다.

## 5. 작업 단위와 실패 복구

촬영 기능을 하나의 요청으로 모델링할 때는 초기화, 모드, 촬영, 완료 확인 단계를 구분한다.

```text
대상 장치 발견
   → Camera/Gimbal 모듈 초기화
   → 촬영 모드 설정 및 확인
   → 촬영 요청 및 ACK 확인
   → 촬영 완료/저장 상태 확인
   → 필요한 경우 짐벌 목표각 요청 및 도달 상태 확인
```

명령 타임아웃은 카메라 상태가 바뀌지 않았다는 뜻이 아닐 수 있다. 먼저 장치 상태를 조회한 뒤 재시도 여부를 판단한다. 연속 촬영/녹화는 시작과 중지가 짝을 이루도록 하고 종료 경로에서도 카메라 리소스를 정리한다.

## 실습: 촬영과 방향 제어를 분리하기

사용자가 “아래를 향해 사진 한 장”을 요청했다. 기능을 두 단계로 분리하고 각 단계의 실패 조건을 하나씩 적어라.

**해설:** 먼저 선택한 짐벌 모듈에서 허용 각도 범위와 회전 결과를 확인한다. 그 다음 카메라 모드가 사진 모드인지 확인하고 단일 촬영을 요청한 뒤 촬영/저장 완료 상태를 확인한다. 지원되지 않는 카메라, 초기화 실패, 각도 한계 초과, 모드 전환 실패, 저장 공간 부족, 명령 타임아웃을 별도 실패 상태로 기록한다. 실제 기체 대신 지원되는 시뮬레이터나 모의 장치로 상태 흐름을 검증한다.

## 연습 문제와 정답

1. `CameraModule`과 `GimbalModule`의 책임 차이는 무엇인가?
2. 사진 명령 전에 촬영 모드를 설정하는 이유는 무엇인가?
3. 사진 촬영 API가 성공 응답을 줬다면 파일이 이미 저장되었다고 확정해도 되는가?
4. 원문에서 말한 `-90°`를 모든 기체의 아래 방향으로 하드코딩해도 되는가?
5. 다중 카메라 기체에서 페이로드 인덱스를 선택할 때 확인할 정보는 무엇인가?

**정답:** 1) 카메라 모듈은 촬영·노출·줌 등 카메라 기능, 짐벌 모듈은 카메라 방향을 제어한다. 2) 원하는 촬영 동작을 수행할 수 있는 상태인지 보장하기 위해 모드를 먼저 설정하고 결과를 확인한다. 3) 아니다. 촬영 요청 수락과 파일 저장 완료는 다를 수 있으므로 지원 상태/이벤트를 확인한다. 4) 아니다. 축 정의·부호·각도 한계가 기체/SDK마다 다를 수 있다. 5) 실제 장치 연결, 카메라 종류, 짐벌 연결, 지원 기능과 SDK 버전을 확인한다.

## 용어집

| 용어 | 뜻 |
|---|---|
| CameraModule | 사진·영상·노출 등 카메라 동작을 제어하는 모듈 |
| GimbalModule | 카메라 방향과 안정화를 제어하는 모듈 |
| Payload index | 기체에 연결된 카메라/짐벌 등 페이로드 장치를 구별하는 식별자 |
| Work mode | 사진·영상·재생 등 카메라 동작 상태 |
| ACK | 요청을 받았거나 처리했다는 통신 응답 |
| 완료 이벤트 | 촬영/저장 등 실제 동작이 끝났음을 나타내는 상태 신호 |

## 원문 출처와 확인 범위

- [CameraModule | GimbalModule — 장치 초기화, 사진 모드, 단일 촬영, 짐벌 방향 제어 (ID 154015681)](https://lvynote.blog.csdn.net/article/details/154015681) — 본문 전체를 확인.

예제와 연습은 원문 개념으로 새로 구성했다. 원문에는 일부 축약된 코드와 고정 대기가 포함되어 있으므로, API 계약과 각도 한계는 대상 SDK 버전 및 연결된 장치의 공식 문서를 확인한다.
