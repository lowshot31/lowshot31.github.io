---
title: "Xiaozhi-ESP32 구조: 보드 추상화, IoT 기능, NVS 설정"
description: "하드웨어 차이를 보드 계층에 가두고 기능 명세와 영속 설정을 프로토콜·앱에서 분리한다."
stage: xiaozhi-board-iot-settings
order: 117
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["148829192", "148839616"]
---

# Xiaozhi-ESP32 구조: 보드 추상화, IoT 기능, NVS 설정

ESP32 보드는 화면·마이크·스피커·버튼·네트워크 칩과 핀 배치가 서로 다르다. 애플리케이션이 각 보드의 GPIO 번호와 디스플레이 드라이버를 직접 알면 새 기판을 추가할 때 대화 로직까지 수정해야 한다. 보드 추상화 계층은 공통 인터페이스 뒤에 구체 하드웨어 구현을 숨긴다.

## 세 가지 경계

- **Board**: 현재 보드의 화면·오디오·네트워크 구성에 접근하는 어댑터.
- **Thing / ThingManager**: 기능을 속성과 명령으로 설명하고 등록·라우팅한다.
- **Settings / NVS**: 재부팅 뒤에도 남아야 하는 작은 설정을 namespace와 key-value로 보관한다.

예를 들어 음량 Thing은 volume 속성과 set_volume 동작을 선언한다. 클라우드가 구조화된 명령을 보내면 애플리케이션이 이름과 파라미터를 검증하고, ThingManager가 등록된 동작을 라우팅하며, 실제 오디오 어댑터가 하드웨어 API를 호출한다. 설명 문자열은 모델이 이해하도록 돕지만 권한 검사가 되지는 않는다. 허용 가능한 동작·범위·사용자 권한은 실행 전에 별도로 검사해야 한다.

## worked example: 설정 키 읽기

    Settings prefs("audio", true); // read-write namespace
    int volume = prefs.GetInt("volume", 40);
    volume = std::clamp(volume, 0, 100);
    prefs.SetInt("volume", volume);

저장된 값이 없으면 기본값 40을 사용한다. 네임스페이스를 나누면 audio.volume과 display.brightness처럼 모듈별 설정을 분리할 수 있다. 비밀번호나 Wi-Fi 자격 증명은 로그에 노출하지 말고 장치 보안 정책에 따라 보호한다. 쓰기 주기가 높은 런타임 상태는 플래시 마모와 원자적 갱신을 고려해 저장 빈도를 설계한다.

## 연습과 답

같은 앱을 보드 두 종류에서 지원하고 싶다. UI 로직에서 GPIO를 직접 토글해야 할까? 아니다. Board/HAL 인터페이스를 통해 기능을 호출하고 보드별 구현이 핀과 드라이버를 소유하게 한다.

## 용어

- **추상화 계층**: 구체 구현을 공통 인터페이스로 감싸는 경계.
- **Thing**: 제어 가능한 장치나 기능의 디지털 표현.
- **NVS**: 전원이 끊겨도 데이터를 보존하는 ESP32 비휘발성 저장소.
- **namespace**: 설정 키를 모듈별로 분리하는 이름 공간.

## 원문에서 확인한 범위

- [Xiaozhi 보드 추상화와 통신 계층](https://lvynote.blog.csdn.net/article/details/148829192)
- [IoT 명령·Settings·NVS 저장 예제](https://lvynote.blog.csdn.net/article/details/148839616)

`ThingManager`와 `Settings`는 위 원문에서 사용한 구현 이름이다. 이 교재는 해당 원문 설명을 사용하며 현재 저장소 리비전의 인터페이스처럼 가정하지 않는다.
