---
title: DJI SDK의 실시간 텔레메트리와 영상 스트림
description: DataSubscription의 수치 토픽과 AdvancedSensing의 영상·스테레오 데이터를 구분하고, 구독 생명주기를 설계한다.
stage: dji-sdk-telemetry-vision
order: 43
kind: 원문 기반 심화 교재
publish: true
source_ids: [154082798, 154017101]
coverage_status: authored_from_read_bodies
---

# DJI SDK의 실시간 텔레메트리와 영상 스트림

이 장은 X-Plore의 DataSubscription과 AdvancedSensing 본문을 읽고 두 데이터 경로를 비교한다. 배터리·GPS·비행 상태 같은 수치 데이터는 토픽과 갱신 주기를 설정해 받으며, 카메라 영상과 스테레오 영상은 고대역폭 스트림과 콜백을 사용한다. 둘은 같은 “센서 데이터”로 뭉뚱그릴 수 없다. 기체, 카메라, SDK 버전에서 기능과 허용 주기를 반드시 확인한다.

## 1. 먼저 데이터 종류를 나눈다

| 필요 정보 | SDK 경로 | 전달 방식 | 설계에서 볼 점 |
|---|---|---|---|
| GPS·고도·배터리·비행 상태 | `DataSubscription` | 주제(topic)를 패키지로 묶고 정한 주기로 갱신 | 필요한 토픽만 선택, 신선도와 주기 확인 |
| FPV/H.264, RGB 프레임 | `AdvancedSensing` | 비디오 스트림을 시작하고 프레임 콜백으로 받음 | 프레임 처리 시간·버퍼 소유권·정지 시점 |
| 좌/우 스테레오 이미지, 시차/깊이 관련 자료 | `AdvancedSensing` | 스트림 또는 구독 콜백 | 기체의 카메라 구성·해상도·대역폭 확인 |

수치 텔레메트리는 예를 들어 “현재 배터리 퍼센트는 얼마인가?”에 답한다. 시각 데이터는 “영상에서 어떤 물체가 어느 픽셀에 보이는가?”를 처리하는 입력이다. 데이터의 목적, 크기, 갱신 지연 허용치에 따라 API를 선택한다.

## 2. 수치 텔레메트리: topic → package → start → read → remove

원문 예시의 구독 절차는 다음과 같다.

1. `verify()` 등으로 기능 지원 여부를 확인한다.
2. GPS, 배터리, 비행 상태 등 필요한 토픽 목록과 갱신 주기를 고른다.
3. 각 토픽을 구독 패키지에 넣고 패키지를 초기화한다.
4. 패키지를 시작한다.
5. `getValue<TOPIC>()` 등으로 최신 저장 값을 읽는다.
6. 작업이 끝나면 패키지를 제거해 스트림과 SDK 자원을 해제한다.

여러 주제를 함께 패키지로 관리하면 설정과 생명주기를 묶기 쉽다. 높은 주기를 무작정 설정하면 필요한 데이터보다 통신량과 처리 부담이 커질 수 있다. 원문은 1/10/50/200Hz 예시를 들지만, 이를 모든 기체가 지원하는 값으로 가정하지 않는다. 실제 최소·최대 주기와 여러 토픽 동시 구독 제한은 대상 SDK를 확인한다.

다음은 순서를 드러내기 위한 새 의사 코드다.

```cpp
auto subscription = vehicle.telemetry();
if (!subscription.supports(required_topics)) {
    return Error::Unsupported;
}

PackageId package = subscription.create_package(
    {Topic::Gps, Topic::Battery, Topic::FlightState},
    RateHz{10});

if (!subscription.start(package)) {
    subscription.remove(package);  // 초기화/시작 실패도 정리 경로로 보낸다.
    return Error::StartFailed;
}

while (running) {
    auto sample = subscription.latest(package);
    if (sample.is_fresh(now())) {
        update_status_panel(sample);
    } else {
        show_stale_data_indicator();
    }
}

subscription.stop(package);
subscription.remove(package);
```

가상의 `latest()`는 구체 SDK API가 아니다. 실전에서는 각 데이터의 timestamp나 sequence를 확인해 오래된 값을 최신값으로 오인하지 않는다. 스레드가 다른 곳에서 읽는 경우 동기화 및 수명 관리도 필요하다.

## 3. 영상과 스테레오: 콜백의 실행 시간과 자원 수명

AdvancedSensing 원문은 FPV 카메라 스트림 시작, 새 RGB 이미지가 준비되었을 때 호출되는 콜백, 작업 완료 후 스트림 중단을 보여 준다. 스테레오 이미지 구독 예시는 전면 VGA 영상의 요청 주기와 프레임 시간표시를 설명한다. VGA로 소개된 예는 640×480 회색조 이미지지만, 해상도·카메라 방향·기능은 특정 기체/설정 예시에 한정된다.

콜백에서 무거운 추론이나 디스크 기록을 오래 수행하면 프레임 지연·큐 적체·메모리 고갈이 생길 수 있다. SDK 콜백은 최소한의 검증과 프레임 소유권 이전만 하고, 별도 bounded queue의 작업자가 처리하도록 고려한다. 프레임 버퍼를 콜백이 끝난 뒤에도 보관할 수 있는지는 SDK가 제공하는 소유권 규칙을 따른다.

```cpp
void on_frame(const FrameView& frame) {
    if (!frame.valid() || frame.width() == 0 || frame.height() == 0) return;

    OwnedFrame copy_or_sdk_lease = retain_safely(frame);
    if (!vision_queue.try_push(std::move(copy_or_sdk_lease))) {
        metrics.dropped_frames++;
    }
}

void stop_streams() {
    advanced_sensing.stop_fpv_stream();
    advanced_sensing.unsubscribe_stereo();
    vision_queue.close_and_drain();
}
```

예시는 생명주기 아이디어를 설명할 뿐 DJI API 이름과 버퍼 처리 계약을 재현하지 않는다. 실제 중단 호출과 스레드 종료 순서는 사용 SDK의 API 문서에 맞춰야 한다.

## 4. 대역폭·지연·신선도 예산

10Hz는 초당 10번 갱신을 요청한다. 영상 10Hz는 수치 하나 10Hz와 비용이 크게 다르다. 평균 프레임 크기를 `S` bytes라고 단순화하면 원시 스트림의 전송량은 대략 `S × frame_rate`이며, 헤더·재전송·여러 카메라·해상도·압축 방식은 별도 영향을 준다. 실제 처리량을 측정하고 통신 링크가 감당하는지 검증한다.

UI나 제어기에 값을 전달할 때 “마지막으로 받은 값”만 저장하면 오래된 데이터도 그럴듯하게 표시될 수 있다. 측정 시각, 수신 시각, sequence를 함께 관리하고 신선도가 임계 시간을 넘으면 경고 또는 안전 정책으로 전환한다. 특히 안전 관련 제어에는 데이터 누락을 정상 값처럼 취급하지 않는다.

## 실습: 경로와 생명주기 설계

다음 기능을 만드는 앱이라고 하자.

- 상태 패널에는 배터리와 GPS를 표시한다.
- 영상 추론은 FPV 프레임을 처리한다.
- 카메라 화면을 닫으면 영상 처리를 멈춘다.

어떤 모듈을 선택하고, 종료 시 어떤 자원을 정리해야 하는지 적어라.

**해설:** 상태 수치는 `DataSubscription`에서 필요한 topic만 적절한 주기로 구독하고, 영상 프레임은 `AdvancedSensing` 스트림/콜백으로 받는다. 상태 패널이 닫혀도 다른 기능이 쓰는 패키지는 무조건 제거하지 말고 소유 모듈의 수명 기준으로 정리한다. 카메라 기능 종료 시 해당 스트림/구독을 중단하고 작업 큐와 콜백이 참조하는 프레임 버퍼가 안전하게 정리되었는지 확인한다.

## 연습 문제와 정답

1. 배터리 퍼센트와 FPV 영상 프레임은 왜 같은 구독 설정으로 다루지 않는가?
2. 토픽을 많이 포함하고 높은 갱신 주기를 선택하면 어떤 비용이 늘어날 수 있는가?
3. `getValue()`에서 값을 읽었는데 timestamp가 오래되었다면 화면에 그대로 최신값처럼 표시해도 되는가?
4. SDK가 대여한 이미지 버퍼를 콜백 종료 후에도 쓸 수 있는지 모를 때 어떻게 해야 하는가?
5. 화면을 닫았는데 스트림을 계속 켜 두면 발생할 수 있는 문제 두 가지를 적어라.

**정답:** 1) 데이터 크기와 전달 방식이 다르다. 수치 토픽은 샘플 주기와 패키지, 영상은 대용량 프레임·콜백·버퍼 수명·디코딩 비용을 고려한다. 2) 통신 대역폭, CPU/메모리, 큐 대기시간과 배터리 사용량이 커질 수 있다. 3) 아니다. 신선도를 판정해 stale 표시 또는 정책에 따른 대체 동작을 한다. 4) 공식 소유권 규칙을 확인하고 복사 또는 SDK가 허용하는 안전한 lease를 사용한다. 5) 불필요한 링크·CPU·메모리 사용, 큐 적체, 다른 데이터 흐름 지연 등이 생길 수 있다.

## 용어집

| 용어 | 뜻 |
|---|---|
| 텔레메트리 | 기체 위치·상태·배터리 등 주기적으로 측정하는 수치 데이터 |
| Topic | 한 종류의 데이터 스트림을 식별하는 이름/ID |
| SubscriptionPackage | 여러 topic, 주기, 버퍼와 구독 상태를 묶는 설정 단위 |
| Hz | 초당 갱신 횟수. 10Hz는 초당 10회 |
| AdvancedSensing | 영상·스테레오 등 시각 센서 데이터 스트림을 제공하는 SDK 모듈 |
| 콜백 | 새 프레임/메시지가 준비되었을 때 호출되는 함수 |
| stale data | 수신 시각이 오래되어 현재 상태를 대표하지 못할 수 있는 데이터 |
| bounded queue | 메모리 사용량과 대기량이 정해진 작업 큐 |

## 원문 출처와 범위

- [DataSubscription — topic, 주기, 패키지, 구독 생명주기 (ID 154082798)](https://lvynote.blog.csdn.net/article/details/154082798) — 본문과 코드 흐름을 확인.
- [AdvancedSensing — FPV 스트림, 스테레오 VGA 이미지 구독 (ID 154017101)](https://lvynote.blog.csdn.net/article/details/154017101) — 본문과 콜백/시작/중지 예를 확인.

예제와 설계 질문은 원문 개념으로 새로 작성했다. 원문에 등장하는 기체 모델, 주기, 장치 경로와 API 호출은 SDK 세대별 구현 예시이므로 일반 규칙으로 보지 않는다. 실제 사용 전 대상 기체 및 SDK의 호환성 표와 API 소유권·종료 규칙을 확인한다.
