---
title: "ESP32 음성 에이전트: 상태 머신과 오디오 이벤트 파이프라인"
description: "보드 추상화, 통신, 상태 전이, 오디오 처리와 두 실행 루프를 연결해 임베디드 음성 흐름을 이해한다."
stage: esp32-voice-event-pipeline
order: 99
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["148830081", "148830678"]
---

# ESP32 음성 에이전트: 상태 머신과 오디오 이벤트 파이프라인

ESP32 음성 기기는 마이크에서 데이터를 받고, 오디오를 정제하고, wake word를 감지해 서버 대화를 시작하고, 음성 응답을 스피커로 재생한다. 원문 xiaozhi-esp32 설명은 Application 계층이 Board·Protocol·AudioCodec을 조정하고, MainEventLoop와 AudioLoop를 나누는 구조를 보여준다.

## 학습 목표

- 상태 머신이 음성 대화의 현재 모드를 제한하는 이유를 안다.
- 메인 이벤트 루프와 실시간 오디오 루프의 책임을 구별한다.
- AEC·NR·VAD·wake word 역할과 callback 흐름을 설명한다.
- task queue와 버퍼로 스레드 간 데이터 이동을 설계한다.

## 1. Application은 구성 요소를 조정한다

Board는 보드별 마이크·스피커·화면 차이를 숨기고, Protocol은 서버 연결과 메시지를 처리한다. Application은 구성 요소를 초기화하고 상태 변화를 조정한다. 원문은 idle, connecting, listening, speaking, upgrading, fatal error 등 9개 상태를 두고 네트워크·사용자·오디오 이벤트에 따라 상태를 전이하는 형태를 설명한다.

```text
Idle --사용자 호출/깨움말--> Listening
Listening --음성 종료--> 서버 전송/요청 대기
요청 대기 --응답 수신--> Speaking
Speaking --재생 완료--> Idle
상태 어디서든 치명 오류 --> FatalError
```

전이 표를 코드 한 곳에서 검증하면 “연결 중인데 재생 시작” 같은 불가능한 상태를 막을 수 있다. 이벤트 callback은 실행 스레드가 다를 수 있어 직접 화면을 갱신하지 말고 Application 스케줄러에 task를 넣는다.

## 2. 두 루프와 실시간 제약

MainEventLoop는 상태 변경, UI 갱신과 프로토콜 메시지 처리 같은 이벤트를 큐에서 꺼낸다. AudioLoop는 정해진 크기의 PCM 블록을 읽고 audio processor와 wake word detector에 전달한다. 오디오 경로를 막는 네트워크 호출이나 동적 할당이 길어지면 underrun/지연이 생길 수 있으므로 빠른 처리와 bounded queue를 우선한다.

Audio processor에는 노이즈 억제(NR), 스피커 echo 제거(AEC), 음성 활동 검출(VAD)이 들어갈 수 있다. Wake word detector는 특정 발화를 감지해 대화 시작 이벤트를 보낸다. 출력 음성은 압축 codec에서 PCM으로 복호화해 스피커로 보낸다.

```cpp
void onWakeWord(const std::string& word) {
    app.Schedule([word] {
        app.StartConversation(word); // 상태 변경은 main event loop에서
    });
}
```

원문 예시는 구조를 설명하는 의사 코드다. 실제 ESP-IDF/FreeRTOS API, task 우선순위, 버퍼 크기, codec과 sampling rate는 사용하는 보드 및 라이브러리에서 확인한다. 스케줄링 정책은 queue 포화, 우선순위 역전, 누락된 audio block에도 대응해야 한다.

## 연습과 답

VAD callback이 화면을 직접 변경하려 한다. 왜 main loop에 예약하는 것이 안전한가?

**답:** VAD가 audio task에서 실행될 수 있고 UI와 상태 객체는 다른 실행 문맥에 속하기 때문이다. thread-safe queue로 전달해 소유 스레드에서 처리하면 경쟁 상태와 긴 오디오 루프 지연을 피할 수 있다.

## 용어

- **AEC**: 기기 스피커 소리가 마이크로 다시 들어온 echo를 줄이는 처리.
- **NR**: 배경 잡음을 억제하는 처리.
- **VAD**: 오디오 구간에 사람 음성이 있는지 감지.
- **wake word**: 대화 시작을 트리거하는 특정 호출어.
- **PCM/codec**: 원시 오디오 샘플과 압축·복호화 알고리즘.

## 원문에서 확인한 범위

- [xiaozhi-esp32 Application·상태 머신·두 루프](https://lvynote.blog.csdn.net/article/details/148830081)
- [오디오 처리·VAD·wake word callback](https://lvynote.blog.csdn.net/article/details/148830678)
