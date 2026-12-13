---
title: "DJI SDK 기초 흐름: 기체 초기화부터 자동 비행 임무까지"
description: Vehicle 초기화·기체 활성화·직접 비행 명령·자동 항로 임무의 역할과 생명주기를 이해한다.
stage: dji-flight-control-missions
order: 62
kind: 원문 기반 심화 교재
publish: true
source_ids: [153976325, 153976931, 153977266]
coverage_status: authored_from_read_bodies
---

# DJI SDK 기초 흐름: 기체 초기화부터 자동 비행 임무까지

이 장은 X-Plore의 Vehicle 초기화, FlightController, MissionManager 원문 세 편을 읽고 애플리케이션이 기체를 준비해 명령을 전달하는 흐름을 다시 구성한다. 학습용 개념서이며 실제 비행을 위한 운용 지침이 아니다. 기체와 SDK 버전에 따라 기능과 권한 방식이 다르고, 실기체 운용에는 제조사 문서·비행장 규정·숙련된 감독이 필요하다.

## 1. 객체 계층: Vehicle이 SDK 기능의 진입점

원문은 `Vehicle`을 여러 SDK 모듈에 접근하는 중심 객체로 설명한다. `Vehicle::init()`은 Linker, 하트비트, 데이터 구독, 기본 제어, 카메라, 짐벌, MissionManager 등 하위 모듈을 준비하는 과정으로 소개된다.

```text
애플리케이션
   ↓
Vehicle: 초기화·기체 상태·기능 모듈 접근
   ├─ FlightController: 즉시 비행 동작과 직접 제어
   ├─ MissionManager: 자동화 비행 임무 관리
   ├─ DataSubscription: 수치 텔레메트리
   ├─ Camera/Gimbal: 촬영 장치 제어
   └─ Linker: 장치 채널과 하위 통신
```

원문의 Linux 예제는 플랫폼 도우미가 설정을 읽고 `Vehicle`을 제공하는 형태다. API 자격 증명을 코드에 박아 넣지 말고 안전한 설정 경로를 사용한다. 설정이 끝난 뒤에는 활성화 결과와 기체 모델/펌웨어 정보를 확인하고, 사용할 기능이 해당 조합에서 지원되는지 확인해야 한다.

초기화·활성화·지원 확인을 하나의 성공/실패 흐름으로 생각한다.

```cpp
auto vehicle = platform.create_vehicle();
if (!vehicle) return InitError::Connection;
if (!vehicle->initialize()) return InitError::Modules;
if (!vehicle->activate(load_credentials_securely())) return InitError::Activation;

auto version = vehicle->query_version();
if (!capabilities_for(version).supports(required_features))
    return InitError::UnsupportedModel;
```

코드의 타입과 메서드는 읽기 쉬운 구조를 보여 주는 가상 예시다. 실제 DJI Onboard SDK API가 아니다.

## 2. FlightController: 한 번의 동작과 제어권

`FlightController`는 애플리케이션이 기체에 고수준 비행 동작을 요청하는 인터페이스다. 원문은 이륙·착륙 같은 동작을 `FlightActions`로 위임하고, 조이스틱 방식 직접 제어와 비행 보조 설정도 하위 책임으로 둔다.

원문 흐름에서 직접 조이스틱 제어를 하기 전에는 제어 권한을 요청하고, 작업이 끝나면 권한을 반환한다. 요청에 실패하면 다음 동작을 진행하지 않는다. 동기 호출이 성공했는지는 해당 API 호출 결과를 나타낸다. 그것이 곧 주변 환경이 안전하다거나 실제 동작이 완료되었다는 뜻은 아니므로 기체 상태/센서 응답도 관찰해야 한다.

```text
기체 상태 확인 → 제어권 요청 → 결과 확인
→ 명령 발행 → 상태/ACK/텔레메트리 관찰
→ 필요 시 중단 → 제어권 반환
```

정상 반환이나 스택 해제를 동반하는 예외 경로에서는 scope guard나 RAII로 제어권 반환을 요청한다. 프로세스 강제 종료나 통신 링크 상실 시에는 그 코드가 실행되거나 기체에 도달한다는 보장이 없다. 대상 기체와 SDK의 연결 상실 정책을 별도로 확인한다. 고정 시간 대기 대신 상태나 응답을 확인한다.

## 3. FlightController와 MissionManager를 언제 구분하는가

| 요구 | 접근 방식 | 핵심 책임 |
|---|---|---|
| 일회성 이륙/착륙 요청 | `FlightController`의 동작 API | 즉시 명령, 응답/실패 처리, 제어권 관리 |
| 여러 점을 순서대로 방문 | `MissionManager` + `WaypointMission` | 임무 설정, 항로점 구성·검증·업로드·실행 |
| 일정한 반경으로 지점을 선회 | `MissionManager` + `HotpointMission` | 중심·반경·고도 등 임무 설정과 실행 |

`MissionManager`는 작업 유형을 선택하고 해당 작업 객체로 위임한다. 이를 이용하면 애플리케이션이 세부 패킷을 직접 발행하지 않고 “어떤 임무를 실행할지”를 정의할 수 있다. 단, 높은 수준의 API를 사용한다고 해서 경로 검증·기체 상태 감시·비상 중단 책임까지 사라지는 것은 아니다.

## 4. Waypoint 임무의 생명주기

원문은 다음 순서를 보여 준다.

1. 기체를 준비하고 유효한 현재 위치/GPS와 필요한 제어 상태를 확인한다.
2. MissionManager를 통해 Waypoint 임무 설정을 초기화한다.
3. 각 항로점의 위치·고도·인덱스와 임무 제한을 구성한다.
4. 항로점을 SDK API로 업로드하고 각 응답을 검사한다.
5. 계획이 유효하고 운용 조건이 갖춰진 경우에만 임무를 시작한다.
6. 진행 상태를 관찰하고, 취소/실패 시 임무 중지 경로를 제공한다.
7. 임무가 종료되면 애플리케이션의 소유권/제어권을 정리한다.

Hotpoint 임무는 중심 좌표, 반경, 높이, 회전 방향/속도처럼 다른 종류의 설정을 사용한다. 두 임무의 설정 필드와 진행 규칙은 같은 것으로 취급하지 않는다.

학습용 코드에서 실제 좌표 대신 계획 객체를 만들고, 네트워크/기체 호출 전 입력을 검증한다.

```cpp
struct Waypoint {
    double latitude_deg;
    double longitude_deg;
    double altitude_m;
};

Result<MissionPlan> make_plan(std::vector<Waypoint> points) {
    if (points.size() < 2) return Error::TooFewPoints;
    for (const auto& p : points) {
        if (!std::isfinite(p.latitude_deg) || std::abs(p.latitude_deg) > 90.0)
            return Error::InvalidLatitude;
        if (!std::isfinite(p.longitude_deg) || std::abs(p.longitude_deg) > 180.0)
            return Error::InvalidLongitude;
        if (!within_approved_altitude(p.altitude_m))
            return Error::AltitudeOutOfPolicy;
    }
    return MissionPlan::from(std::move(points));
}
```

이 예는 소프트웨어 입력 검증만 나타낸다. 지형, 장애물, GNSS 품질, 기체별 고도 기준, 법적 운항 가능 여부를 판단하지 않는다. 평면에서 경위도에 상수를 곱해 만든 좌표도 정확한 항법 계산으로 사용하면 안 된다.

## 5. 응답과 진행 상태를 구분하기

명령 API에서 ACK/오류 응답은 요청이 프로토콜 단계에서 어떻게 처리되었는지 알려준다. 앱은 실제 상태가 기대한 대로 바뀌었는지 별도 텔레메트리/임무 상태를 통해 관찰해야 한다. 타임아웃이 났다고 명령을 즉시 반복하면 첫 명령이 이미 처리되었을 때 중복 동작이 될 수 있다. 재시도 정책은 명령의 멱등성, request ID, 현재 기체 상태를 바탕으로 설계한다.

```text
요청 발행 → 응답 대기
   ├─ 성공 응답 → 상태 변화가 관찰될 때까지 모니터링
   ├─ 명시적 거부 → 오류 사유 기록, 안전한 대체 경로
   └─ 응답 타임아웃 → 현재 상태를 확인하고 중복 명령 여부 판단
```

## 실습: 안전하지 않은 흐름 고치기

다음 의사 흐름은 `takeoff()`를 호출한 뒤 8초를 기다리고, 곧바로 `land()`를 부른다. 개선할 점을 세 가지 이상 적어라.

**해설:** 제어 권한 요청과 성공 검사가 필요하다. 기체 준비/활성화 및 기능 지원 확인을 먼저 한다. 고정 시간 대신 텔레메트리와 명령 결과를 관찰해 상태를 판단한다. 실패나 취소에서도 제어권/임무/구독 자원을 정리한다. 이륙·착륙은 실제 비행 영향을 주므로 시뮬레이터와 승인된 환경에서만 다룬다. 임무는 위치·고도·지원 여부를 검증하고 취소·비상 중지 경로를 준비한다.

## 연습 문제와 정답

1. `Vehicle::init()`과 `activate()`는 같은 단계인가?
2. FlightController의 단발 동작과 MissionManager의 항로 임무는 어떤 차이가 있는가?
3. 조이스틱 제어 권한을 획득한 뒤 프로그램이 조기에 종료되면 어떤 리소스가 누락될 수 있는가?
4. 임무 업로드 단계에서 각 지점마다 응답을 검사해야 하는 이유는 무엇인가?
5. API 성공 ACK만으로 실제 이륙 완료라고 말할 수 있는가?
6. 응답 타임아웃 시 같은 이륙 명령을 무조건 다시 보내는 것이 왜 위험한가?

**정답** 1) 원문은 초기화와 기체 활성화를 별도 준비 단계로 설명한다. 2) 단발 동작은 즉시 비행 동작을 요청하고, MissionManager는 여러 설정과 지점으로 구성된 자동화 임무의 생명주기를 관리한다. 3) 제어권 반환이 누락될 수 있다. 정상 반환과 스택 해제가 일어나는 예외 경로는 정리 코드로 처리하고, 강제 종료나 링크 상실은 기체와 SDK의 정책을 확인한다. 4) 중간 항목 실패를 놓치면 불완전한 계획이 실행될 수 있다. 5) 요청의 확인 응답과 실제 기체 상태를 각각 관찰한다. 6) 첫 요청이 실행된 뒤 응답이 유실됐다면 동작이 중복될 수 있다.

## 용어집

| 용어 | 뜻 |
|---|---|
| Vehicle | DJI OSDK에서 여러 기체 기능 모듈에 접근하는 중심 객체 |
| FlightController | 기체의 즉시 비행 동작과 제어 기능을 제공하는 SDK 모듈 |
| MissionManager | 자동화 임무의 유형과 생명주기를 관리하는 구성요소 |
| WaypointMission | 순서가 있는 항로점 집합을 처리하는 임무 |
| HotpointMission | 특정 중심을 기준으로 회전/선회하는 임무 |
| 제어 권한 | 특정 프로그램이 조작 책임을 가지도록 획득/반환하는 권한 |
| ACK | 요청에 대한 통신/처리 확인 응답 |
| 멱등성 | 같은 요청을 여러 번 적용해도 최종 효과가 달라지지 않는 성질 |

## 원문 출처와 범위

- [Vehicle::init — 초기화·활성화·버전 확인·하위 모듈 (ID 153976325)](https://lvynote.blog.csdn.net/article/details/153976325) — 본문 전체 확인.
- [FlightController — 제어권·이륙/착륙·하위 위임 (ID 153976931)](https://lvynote.blog.csdn.net/article/details/153976931) — 본문 전체 확인.
- [MissionManager — Waypoint/Hotpoint 설정과 실행 흐름 (ID 153977266)](https://lvynote.blog.csdn.net/article/details/153977266) — 본문 전체 확인.

원문 코드는 축약된 교육용 예시다. 이 장의 의사 코드·검증 체크·연습은 개념을 바탕으로 새로 작성했다. 원문의 GPS 샘플 좌표, 고정 대기, 환경 키 설정은 실제 비행에 복사하지 말고 대상 SDK 공식 문서 및 승인된 시뮬레이터 절차를 기준으로 한다.
