---
title: 브라우저에서 음성 입력과 AI 음성 재생 연결하기
description: CSDN 원문에서 설명한 MediaStream·AudioWorklet·Recorder·Player 흐름을 직접 따라간다.
stage: browser-audio-pipeline
order: 22
kind: 원문 기반 심화 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, audio, browser, realtime]
source_ids: [152933233]
coverage_status: complete
sources-read: [152933233]
---

# 브라우저에서 음성 입력과 AI 음성 재생 연결하기

## 학습 목표와 선수 지식

이 장에서는 브라우저 마이크에서 받은 오디오를 AI 서비스에 보내고, 응답 오디오를 재생하는 경로를 이해한다. JavaScript 함수, 배열과 비동기 함수에 익숙하면 좋다.

마이크 사용은 사용자 권한을 요청해야 하고 보통 보안 컨텍스트(HTTPS 또는 localhost)가 필요하다. 원문 예제는 개념 설명용으로 단순화되어 있으므로 실제 서비스는 권한 거부, 장치 없음, 오디오 종료, 네트워크 끊김, 리소스 해제까지 처리해야 한다.

## 원문에서 확인한 구성

Chrome 브라우저에서 원문 전체를 확인했다. 글은 실시간 AI 음성 대화를 예로 들어 `AudioContext`, `MediaStream`, `AudioWorkletNode`, `Recorder`·`Player` 래퍼와 React hook의 역할을 설명한다. 원문은 입력 데이터 변환에 `Float32Array`와 `Int16Array`를 사용하며, 출력 예제의 sample rate로 24 kHz를 보여준다. 이는 해당 예시의 설정이지 모든 브라우저·모델의 필수값은 아니다. (원문 152933233)

## 1. 오디오가 흐르는 경로

```mermaid
flowchart LR
  Mic[마이크] --> Stream[MediaStream]
  Stream --> Recorder[Recorder]
  Recorder --> WorkletIn[입력 AudioWorklet]
  WorkletIn --> PCM[Float32를 Int16 PCM으로 변환]
  PCM --> Buffer[버퍼와 인코딩]
  Buffer --> Socket[서버로 전송]
  Socket --> Response[AI의 음성 바이트]
  Response --> Player[Player]
  Player --> WorkletOut[재생 AudioWorklet]
  WorkletOut --> Speaker[스피커]
```

원문에서 `useAudioRecorder`는 `start()` 때 `getUserMedia({audio:true})`로 스트림을 요청하고, 오디오 블록을 콜백으로 받는다. 충분한 블록을 모은 뒤 base64 문자열로 바꾸어 실시간 중간 계층에 보낸다. `stop()`은 녹음기 정지를 호출한다. (원문 152933233)

`useAudioPlayer`는 응답 base64를 디코딩하고 `Int16Array`로 해석한 뒤 `Player`에게 전달한다. Player는 AudioContext와 재생 Worklet을 준비하고, Worklet은 전달된 정수 샘플을 `[-1, 1]` 범위의 부동소수점 샘플로 바꿔 출력 버퍼에 넣는다. (원문 152933233)

## 2. AudioWorklet이 필요한 이유

브라우저 오디오 콜백은 일정한 시간 안에 다음 오디오 블록을 준비해야 한다. 메인 스레드가 다른 UI 작업으로 바쁘면 소리가 끊길 수 있다. 원문은 `AudioWorkletProcessor`가 처리 로직을 오디오 경로에 연결하는 방식과 `port.postMessage()`로 블록을 주고받는 예를 든다. “백그라운드에서 실행”이라는 원문 설명을 모든 구현에서 완전한 격리나 무조건 낮은 지연을 보장한다는 뜻으로 확대하지 않는다. (원문 152933233)

```js
function floatToPcm16(samples) {
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) {
    const value = Math.max(-1, Math.min(1, samples[i]));
    pcm[i] = value < 0 ? value * 32768 : value * 32767;
  }
  return pcm;
}

const example = floatToPcm16(new Float32Array([-1, -0.5, 0, 0.5, 1]));
console.assert(example[0] === -32768);
console.assert(example[4] === 32767);
```

위 코드는 변환 개념을 설명하는 독립 예제다. 전송 포맷에서 바이트 순서, 채널 수, sample rate, 프레이밍 규약은 서버와 합의해야 한다. 임의로 base64만 씌우면 호환되는 것은 아니다.

## 3. 녹음기를 안전하게 시작하고 멈추기

녹음 시작은 사용자 동작으로 호출하고, permission prompt가 거부되거나 장치가 없을 때 UI에서 복구 방법을 안내한다. 스트림 트랙과 AudioContext도 종료할 때 정리한다. 원문은 start/stop 인터페이스와 마이크 권한 요청을 보여주지만, 서비스 전체의 예외 처리까지 제공하지는 않는다. (원문 152933233)

```js
async function openMicrophone() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  return {
    stream,
    stop() {
      for (const track of stream.getTracks()) track.stop();
    },
  };
}
```

이 예시는 MediaStream 트랙 종료만 보여준다. 실제 코드에서는 WorkletNode 연결 해제와 AudioContext 종료, 중복 시작 방지, 컴포넌트 unmount 시 정리를 함께 처리한다.

## 4. 출력 청크를 재생 버퍼로 바꾸기

오디오 재생 Worklet은 메인 스레드에서 받은 청크를 재생 버퍼에 넣고, `process()` 호출마다 출력 버퍼에 맞는 샘플을 채워야 한다. 원문 예시는 `Int16Array`를 Float32로 나누어 출력하는 개념을 보인다. 청크가 출력 프레임보다 짧거나 길 때의 버퍼 이동과 무음 채움 정책은 실제 구현에서 명시해야 한다. (원문 152933233)

## 5. 흔한 오류와 검수 체크리스트

- 마이크 권한 거부나 장치 없음 상태를 오류로 처리하고 다시 시도할 수 있게 한다.
- 브라우저 AudioContext가 사용자 제스처 없이 suspended 상태인지 점검한다.
- 업로드 형식은 브라우저 인코더와 서버 디코더가 합의하고, 응답 형식은 서버 인코더와 브라우저 플레이어가 합의한다. 두 방향의 샘플레이트와 채널 수는 다를 수 있다. 실제 AudioContext 샘플레이트와 맞지 않으면 업로드 인코딩 전이나 응답 재생 전에 필요한 변환을 적용한다.
- 버퍼가 계속 쌓일 때 메모리 상한과 지연 시간 상한을 정한다.
- 정지와 화면 이동 시 MediaStream track, WorkletNode, AudioContext, WebSocket을 정리한다.
- 마지막 청크가 짧을 때 잘못된 샘플이나 오래된 음성을 재생하지 않는지 확인한다.

## 연습 문제와 답안

1. 녹음 입력에서 `Float32`를 `Int16`으로 바꾸는 이유와 주의점은?
2. 한 청크가 재생 프레임보다 짧으면 출력 버퍼의 나머지를 어떻게 처리해야 하는가?
3. 사용자가 녹음을 중지했는데 마이크 표시가 계속 켜져 있다. 어떤 리소스를 먼저 확인할까?

**답안:** 1) 전송 또는 모델 인터페이스가 정수 PCM 형식을 요구할 수 있다. 값의 범위와 샘플레이트, 채널 순서를 합의한다. 2) 큐에 다음 청크가 있으면 이어 쓰고, 부족한 출력 프레임은 무음으로 채운 뒤 이번 `process()` 호출을 끝낸다. 재생 전에 미리 모아 둘 양은 별도로 정한다. 3) `MediaStream.getTracks()`의 각 트랙을 멈추고 AudioContext와 Worklet 연결을 정리한다.

## 용어

| 용어 | 뜻 |
| --- | --- |
| `MediaStream` | 마이크나 카메라 등 입력 장치에서 전달되는 미디어 스트림 |
| `AudioContext` | 브라우저에서 오디오 노드들을 연결하고 처리하는 컨텍스트 |
| `AudioWorklet` | 오디오 처리 경로에 사용자 정의 프로세서를 연결하는 브라우저 기능 |
| PCM | 샘플 값으로 표현한 디지털 오디오 데이터 |
| sample rate | 초당 오디오 샘플 수 |
| 청크 | 네트워크나 오디오 처리에서 한 번에 전달하는 작은 데이터 블록 |

## 출처와 확인 범위

- [152933233: VoiceRAG 브라우저 오디오 처리](https://lvynote.blog.csdn.net/article/details/152933233) — Chrome에서 본문 전체를 읽었다. 원문은 개념 설명용으로 단순화한 TypeScript/JavaScript 예제를 포함한다.

코드 조각과 그림은 학습을 위해 새로 구성했다. 원 프로젝트의 현재 소스 코드나 실행 결과를 검증했다고 주장하지 않는다.

원문 출처: CSDN 블로그 lvy-. 확인한 원문 페이지의 저작권 표시는 CC BY-SA 4.0을 요구하며 원문 URL·표시를 함께 남기도록 한다. 이 한국어 해설은 원문을 재구성한 2차 학습 자료이며 동일한 저작자 표시와 동일조건변경허락을 유지한다.
