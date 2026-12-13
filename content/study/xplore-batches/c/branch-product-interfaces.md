---
title: 제품과 물리적 인터페이스
description: 화면 상태, 음성·영상 버퍼, 센서 입력, 가상 제어 루프를 연결해 입력 지연·실패·복구를 직접 관찰한다.
stage: branch-product-interfaces
order: 13
kind: 원문 기반 심화 경로
publish: true
source_ids: [145163396, 144873666, 148877366, 152933233, 149839378, 148829192, 148839616, 148830081, 153923545, 150274960, 154500703]
coverage_status: authored_from_read_bodies
---

# 제품과 물리적 인터페이스

**시작 조건** API 요청·응답과 오류 처리를 설명할 수 있다. 처음부터 웹·임베디드·로봇을 모두 구현할 필요는 없다. 출력 화면에 어떤 상태를 표시할지 정한 뒤, 필요한 종류의 입력을 하나 붙인다.

네 단계는 DB 조회 상태를 보여 주는 화면, 음성·영상 재생 상태, 센서 경보, 가상 설비 제어 기록으로 이어진다. 예제는 각각 독립적인 Python 3 프로그램이다. 실제 마이크, 카메라, 장치, 모델, 네트워크를 사용하지 않는다. [X-Plore 원본 색인 고정 리비전](https://github.com/lvy010/X-Plore/blob/d45d18d05ac57df4050e87bbc1f5eeeb227c27c8/README.md)

## 1. 웹·모바일 또는 Qt

### 입력과 화면 상태를 분리하기

Qt 원문은 키·마우스·타이머 같은 이벤트를 디스패처가 받는 흐름과, 버튼의 `clicked` 시그널을 슬롯에 연결하는 흐름을 나누어 설명한다. 예를 들어 특정 편집 키의 기본 동작을 바꾸려면 그 이벤트를 처리하고, 나머지 입력은 기존 핸들러에 넘긴다. 프로젝트를 불러오는 버튼은 입력 장치와 관계없이 같은 시그널로 조회를 요청할 수 있다. 작업 스레드가 결과를 보내면 큐에 넣어 수신 객체의 이벤트 루프에서 처리할 수 있다. GUI 위젯 갱신은 GUI 스레드에서 한다. [Qt 이벤트 원문 145163396](https://lvynote.blog.csdn.net/article/details/145163396) · [시그널과 슬롯 원문 144873666](https://lvynote.blog.csdn.net/article/details/144873666) · [Qt 스레드와 QObject](https://doc.qt.io/qt-6/threads-qobject.html)

원문의 이벤트 필터 예시는 레이블 객체 앞에 필터를 설치한다. `MouseButtonPress`를 가로챈 뒤 `true`를 반환하면 레이블에는 그 이벤트가 전달되지 않는다. 다른 이벤트를 상위 클래스의 필터에 맡기면 해당 경로의 기본 처리를 유지할 수 있다. 어떤 이벤트를 소비할지 좁게 정해야 이후에 툴팁·포커스 같은 동작을 이유 없이 막지 않는다. [Qt 이벤트 필터](https://doc.qt.io/qt-6/eventsandfilters.html)

React 포트폴리오 원문은 소개·경력·프로젝트처럼 바뀌는 데이터를 한곳에 두고 컴포넌트가 표시를 맡는 구조를 보여 준다. 같은 책임 분리를 적용하면 웹 컴포넌트, 모바일 화면, Qt 위젯에서 다음 상태를 일관되게 표시할 수 있다. 목록에는 순서가 바뀌어도 같은 항목을 가리키는 식별자를 쓴다. [React 컴포넌트 원문 148877366](https://lvynote.blog.csdn.net/article/details/148877366) · [Android UI 상태 가이드](https://developer.android.com/topic/architecture/ui-layer)

| 표시 상태 | 화면에서 알 수 있어야 하는 것 | 검증 |
| --- | --- | --- |
| 조회 중 | 아직 응답을 기다리는 중이다. | 첫 요청이 느려도 이전 목록을 새 결과로 표시하지 않는다. |
| 결과 있음 / 빈 결과 | 어떤 요청의 결과인지 알 수 있다. | 성공한 조회에 행이 0개인 경우와 오류를 구별한다. |
| 실패 / 재시도 | 다시 해볼 수 있고, 어느 요청이 실패했는지 확인할 수 있다. | 이전 실패 응답이 현재의 성공 화면을 덮을 수 없다. |
| 화면 종료 | 조회 결과를 받을 화면이 없다. | 응답이 나중에 도착해도 이미 닫힌 화면을 갱신하지 않는다. |

### 실습 · 먼저 보낸 요청이 늦게 끝날 때

첫 요청 후 새로고침을 한 번 더 누른다. 두 번째 결과가 먼저 도착하는 경우 아예 요청을 취소하기 힘든 상황까지 검증할 수 있도록, 요청을 보낼 때 번호를 만들고 끝날 때 번호를 대조한다.

```python
class Screen:
    def __init__(self):
        self.request = 0
        self.status = "대기"
        self.records = []

    def load(self):
        if self.status == "닫힘":
            raise RuntimeError("닫힌 화면에서 조회할 수 없습니다.")
        self.request += 1
        self.status, self.records = "조회 중", []
        return self.request

    def finish(self, request, records=None, failed=False):
        if request != self.request or self.status != "조회 중":
            return
        if failed:
            self.status = "실패"
            return
        self.records = list(records or [])
        self.status = "완료" if self.records else "결과 없음"


screen = Screen()
old, recent = screen.load(), screen.load()
screen.finish(recent, ["새 조회 결과"])
screen.finish(old, failed=True)
assert (screen.status, screen.records) == ("완료", ["새 조회 결과"])

old, recent = screen.load(), screen.load()
screen.finish(old, failed=True)
assert (screen.status, screen.records) == ("조회 중", [])
screen.finish(recent, ["현재 조회 결과"])
assert (screen.status, screen.records) == ("완료", ["현재 조회 결과"])

screen.finish(screen.load(), failed=True)
assert (screen.status, screen.records) == ("실패", [])
screen.finish(screen.load(), ["재시도 결과"])
assert (screen.status, screen.records) == ("완료", ["재시도 결과"])
screen.finish(screen.load(), [])
assert screen.status == "결과 없음"
current = screen.load()
screen.status = "닫힘"
screen.finish(current, ["뒤늦은 응답"])
assert (screen.status, screen.records) == ("닫힘", [])
```

**확인 문제** 요청이 현재 번호와 일치해도 왜 `조회 중`인지 다시 검사할까? **답** 같은 응답이 재전달되거나, 화면이 닫힌 뒤 마지막 요청이 완료될 수 있다. 완료 상태를 한 번만 반영하려면 번호와 상태가 둘 다 일치해야 한다.

이어 읽기 · [Qt 이벤트와 시그널·슬롯](../b/qt-events-signals-slots.md) · [React 3D 포트폴리오의 데이터와 화면 분리](../b/react-3d-portfolio-architecture.md)

## 2. 음성·영상 데이터 흐름

### 수집, 처리, 재생의 속도를 따로 보기

VoiceRAG 원문 4장은 `Recorder`가 브라우저 입력을 받아 `AudioWorklet`으로 넘기고, 실수 샘플을 정수 PCM으로 바꾸어 묶어서 전송하는 과정을 설명한다. `Player`는 서버의 응답 바이트를 디코딩하고 출력 쪽 Worklet에 넣는다. 두 경로의 협의 항목은 샘플레이트, 채널 수, 표본 형식과 바이트 순서다. 예시의 24 kHz는 프로젝트 설정값이다. Base64는 바이트를 문자열로 표현하는 전송 형식이고, 음성 코덱의 역할은 샘플을 다른 부호화 형식으로 바꾸는 것이다. [VoiceRAG 원문 152933233](https://lvynote.blog.csdn.net/article/details/152933233) · [저자의 고정 리비전 4장 본문](https://github.com/lvy010/lvynote/blob/049980ebf8ccbf54554d51de6441da3882179459/note/AI/VoiceRAG/4.md) · [MDN AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Using_AudioWorklet)

| 경계 | 어떤 데이터가 지나가는가 | 확인할 실패 |
| --- | --- | --- |
| 입력 장치 → 처리기 | 오디오 샘플 블록 또는 시각과 함께 받은 영상 프레임 | 권한 거부, 입력 종료, 샘플레이트 불일치 |
| 처리기 → 큐 | 인코딩한 바이트, 프레임 번호, 재생 시각 | 느린 소비자, 데이터 밀림, 프레임 누락 |
| 큐 → 화면·스피커 | 지금 시각에 표시할 프레임과 출력에 필요한 샘플 | 음성 끊김, 밀린 영상, 종료 뒤 남은 리소스 |

LVGL 플레이어 원문에서는 WAV의 `fmt ` 청크와 `data` 청크를 구분한다. `data` 앞에 다른 청크가 오는 파일도 있어 고정된 오프셋으로 샘플을 읽으면 안 된다. DMA가 읽는 버퍼와 CPU가 채우는 버퍼도 구별해야 한다. 브라우저에서도 입력 블록과 재생 블록의 크기가 같다고 가정하면 출력이 끊길 수 있다. [RIFF·DMA 원문 149839378](https://lvynote.blog.csdn.net/article/details/149839378)

라이브 영상은 프레임에 찍힌 재생 시각으로 동기화한다. 예를 들어 WebCodecs의 `VideoFrame.timestamp`는 마이크로초 단위다. 오디오의 샘플 위치를 같은 단위로 환산하되, 두 스트림이 공유하는 시작점과 시계 차이도 확인한다. 처리 속도가 입력보다 느릴 때는 지연이 무한히 쌓이지 않게 큐 상한과 버릴 정책을 정한다. 사용을 끝낸 `VideoFrame`은 닫아 연결된 리소스를 해제한다. [WebCodecs 영상 시각](https://developer.mozilla.org/en-US/docs/Web/API/VideoFrame/timestamp) · [VideoFrame 리소스 해제](https://developer.mozilla.org/en-US/docs/Web/API/VideoFrame/close)

### 실습 · 오디오가 준비되지 않은 구간과 영상 시각 맞추기

24 kHz 모노 PCM에서 240샘플은 10 ms다. 첫 재생 구간에 160샘플만 도착한 경우 나머지 80샘플을 무음으로 채우며, 시계는 실제 출력한 240샘플만큼 전진한다. 같은 시작점으로 맞춘 영상 프레임 사이의 시각을 비교해 이번 출력 구간이 끝날 때까지 표시할 수 있는 프레임을 찾는다.

```python
from collections import deque

sample_rate = 24_000
output_samples = 240
samples = deque([1] * 160)
output = [samples.popleft() if samples else 0 for _ in range(output_samples)]
clock_us = len(output) * 1_000_000 // sample_rate

video_timestamps_us = [0, 8_000, 16_000]
current_frame = max((pts for pts in video_timestamps_us if pts <= clock_us), default=None)
assert output == [1] * 160 + [0] * 80
assert clock_us == 10_000
assert current_frame == 8_000
```

**확인 문제** 스테레오 16비트 PCM에서도 10 ms가 240바이트일까? **답** 24 kHz에서 10 ms 동안 채널당 240샘플이다. 채널 2개와 샘플당 2바이트를 곱하면 960바이트다. 시간은 바이트 개수가 아니라 채널당 샘플 개수로 환산한다.

이어 읽기 · [브라우저 음성 녹음과 재생](../a/browser-audio-pipeline.md) · [LVGL 음악 플레이어와 WAV·DMA](../b/lvgl-wav-player-and-dma.md)

## 3. ESP32·센서 또는 비전

### 읽기, 판정, 설정 저장을 나누기

Xiaozhi-ESP32 원문에서는 `Board`가 보드별 화면·오디오·네트워크 차이를 숨기고, `Protocol`이 메시지 형식을 맡는다. `Thing`과 관리자는 기능을 선언하고 등록하는 애플리케이션 계층이다. 예를 들어 음량처럼 외부 입력으로 바꿀 수 있는 값은 이름과 범위를 파악한 뒤에만 확인된 기능에 전달한다. 메인 이벤트 루프가 상태·화면·메시지를 조정하는 동안 오디오 루프는 샘플 블록 처리에 집중한다. [보드 추상화 원문 148829192](https://lvynote.blog.csdn.net/article/details/148829192) · [IoT와 NVS 원문 148839616](https://lvynote.blog.csdn.net/article/details/148839616) · [두 실행 루프 원문 148830081](https://lvynote.blog.csdn.net/article/details/148830081)

읽은 버전의 보드 설명은 `GetInstance()`로 보드 인스턴스를 가져오고 보드 구현이 화면과 오디오 같은 하드웨어 인터페이스를 제공하는 구성을 보여 준다. 통신에서는 WebSocket 경로와, MQTT를 제어 메시지에 쓰고 UDP를 오디오 전송에 쓰는 경로를 나누어 소개한다. 어떤 경로에서도 애플리케이션이 마이크 핀 번호를 알 필요는 없다. 오디오가 없어지거나 늦게 올 때의 처리는 실제 사용하는 전송 구성에 맞춰 정한다. [보드 구현과 통신 계층 원문](https://lvynote.blog.csdn.net/article/details/148829192)

센서 측정기는 시각, 값, 입력 상태를 함께 반환하고, 판정기는 그 자료를 받아 화면 상태를 만든다. 테스트에서는 하드웨어 읽기 부분만 고정 배열로 교체할 수 있다. 실제 장치에서 재부팅 후 다시 읽어야 할 임계값은 NVS의 네임스페이스와 키로 저장한다. 펌웨어에서 직접 NVS를 쓰는 경우 입력 검증과 저장 결과 확인을 마친 뒤 UI에 저장 완료를 표시한다. 순간마다 바뀌는 측정값은 메모리나 별도 기록 경로에 둔다. [ESP-IDF의 비휘발성 저장소 문서](https://docs.espressif.com/projects/esp-idf/en/latest/esp32/api-reference/storage/nvs_flash.html)

비전을 선택해도 책임을 나누는 방법은 같다. SAM 2의 비디오 예측 흐름은 객체 지정용 입력, 객체 식별자, 프레임 간 분할 상태를 보관한다. [SAM 2 원문 153923545](https://lvynote.blog.csdn.net/article/details/153923545) · [SAM 2 공식 저장소의 비디오 예측 설명](https://github.com/facebookresearch/sam2#video-prediction)

이 장에서 제안하는 UI는 사용자가 프롬프트를 바꿀 때마다 입력 버전을 올린다. 결과를 표시하기 전에 요청 당시의 버전과 프레임 번호가 현재 화면과 일치하는지 확인한다. 대상이 가려지거나 바뀌는 장면을 따로 검증하고, 사람이 프롬프트를 다시 지정할 수 있게 한다.

### 실습 · 온도 경보가 흔들리지 않는 규칙

두 번 연속 30 °C 이상이면 경보를 켜고, 두 번 연속 27 °C 이하면 끈다. 켜는 값과 끄는 값을 다르게 두는 규칙을 히스테리시스라고 한다. 연속 횟수는 샘플 간격이 일정하다는 이 예제의 가정이다. 화면에는 입력 상태와 경보 상태를 함께 전달한다. 입력이 누락되면 기존 경보를 유지한 채 연속 횟수를 다시 센다.

```python
def alarm_states(readings):
    alarm = False
    streak = 0
    for value in readings:
        if value is None:
            streak = 0
            yield "입력 없음", "경보 켜짐" if alarm else "경보 꺼짐"
            continue
        eligible = value <= 27 if alarm else value >= 30
        streak = streak + 1 if eligible else 0
        if streak == 2:
            alarm = not alarm
            streak = 0
        yield "수신", "경보 켜짐" if alarm else "경보 꺼짐"


readings = [None, 29, 30, 29, 31, 32, 27, None, 26, 26]
assert list(alarm_states(readings)) == [
    ("입력 없음", "경보 꺼짐"), ("수신", "경보 꺼짐"),
    ("수신", "경보 꺼짐"), ("수신", "경보 꺼짐"),
    ("수신", "경보 꺼짐"), ("수신", "경보 켜짐"),
    ("수신", "경보 켜짐"), ("입력 없음", "경보 켜짐"),
    ("수신", "경보 켜짐"), ("수신", "경보 꺼짐"),
]
```

**확인 문제** 경보가 켜진 뒤 `27, None, 26`이 차례로 들어오면 해제해야 할까? **답** 해제하지 않는다. 누락은 유효한 두 입력 사이의 연속성을 끊는다. 실제 장치에서 샘플 간격이 달라질 수 있다면 연속 횟수와 함께 측정 간격이나 단조 시계 기준 지속 시간을 확인한다.

이어 읽기 · [Xiaozhi-ESP32 보드와 NVS](./xiaozhi-board-iot-settings.md) · [ESP32 음성 이벤트 파이프라인](./esp32-voice-event-pipeline.md) · [SAM 2의 동영상 분할](../d/sam2-interactive-video-segmentation.md)

## 4. 로봇·드론·제어

### 측정에서 판단, 출력 검사로 이어지는 주기

PythonRobotics를 다룬 원문은 상태와 자세를 수치로 표현하고, 환경을 점유 격자로 바꾸어 탐색하는 방법을 소개한다. 같은 좌표값도 센서가 기준으로 삼은 좌표계와 지도 좌표계가 다르면 바로 비교할 수 없다. 움직임을 수치로 추정하는 단계, 비용이나 제약으로 경로를 고르는 단계, 현재 편차에 반응하는 단계의 책임을 구분하면 어떤 가정이 틀렸는지 좁힐 수 있다. [상태·자세·격자 지도 원문 150274960](https://lvynote.blog.csdn.net/article/details/150274960) · [PythonRobotics 격자 탐색](https://atsushisakai.github.io/PythonRobotics/modules/5_path_planning/grid_base_search/grid_base_search.html)

Avoid-MPC 원문은 시작 준비와 대기, 작업 등 가능한 상태를 열거하고, 센서 콜백에서 받은 자료를 주기 함수 `Step`이 읽어 판단하는 구조를 다룬다. 이 경로의 실습은 그 구조를 가상 설비의 **화면 표시 상태**에 적용한다. 센서가 한 번 정상이었다는 기억보다 마지막 관측이 지금도 충분히 신선한지가 중요하다. 결과는 실제 장치 명령이나 비행 설정에 연결하지 않는다. [상태 머신 원문 154500703](https://lvynote.blog.csdn.net/article/details/154500703) · [저자의 고정 리비전 1장 본문](https://github.com/lvy010/lvynote/blob/049980ebf8ccbf54554d51de6441da3882179459/note/computer%20vision/Avoid-MPC/1.md)

### 실습 · 관측이 끊긴 가상 설비의 상태 로그

현재 시각과 관측 시각은 같은 단조 시계를 사용한다고 가정한다. 매 주기 관측 이후 100 ms 이내인지 판단한다. 입력 대기나 보류 중에 신선한 관측을 받으면 `준비됨`으로 전환한다. 준비된 상태에서 시작 이벤트를 받으면 `가동 중`으로 표시한다. 가동 중에 관측이 만료되면 `보류`로 전환한다. 자료가 돌아온 뒤 새로운 시작 이벤트를 받아야 다시 가동 상태가 된다.

```python
def tick(mode, now_ms, sample_ms, start=False):
    fresh = sample_ms is not None and 0 <= now_ms - sample_ms <= 100
    if not fresh:
        return "보류" if mode in {"가동 중", "보류"} else "입력 대기"
    if mode == "보류":
        return "준비됨"
    if mode == "가동 중" or (mode == "준비됨" and start):
        return "가동 중"
    return "준비됨"


mode = "입력 대기"
events = [(0, None, False), (30, 30, False), (60, 30, True),
          (160, 30, False), (180, 180, False), (200, 180, True)]
history = []
for now, sample, start in events:
    mode = tick(mode, now, sample, start)
    history.append(mode)

assert history == ["입력 대기", "준비됨", "가동 중", "보류", "준비됨", "가동 중"]
assert tick("준비됨", 200, 250, start=True) == "입력 대기"
```

**확인 문제** 30 ms에 받은 관측을 130 ms와 131 ms의 주기에 각각 사용하면 어떻게 달라질까? **답** 130 ms에는 관측 나이가 100 ms라 유효하다. 131 ms에는 상한을 넘는다. 가동 표시 중이었다면 보류로 간다. 관측 시각이 현재 시각보다 미래이면 이 예제는 해당 관측을 거부한다.

이어 읽기 · [PythonRobotics의 상태·계획·추종](../b/pythonrobotics-navigation-pipeline.md) · [Avoid-MPC의 센서 콜백과 상태 머신 해설](../b/avoid-mpc-state-machine.md)

**완료 기준** 예제 하나를 화면과 연결하고 해당 행의 조건을 확인한다.

| 고른 예제 | 통과 조건 |
| --- | --- |
| 화면 조회 | 성공한 빈 결과와 실패의 화면이 다르다. 재시도에 성공하면 새 목록이 표시된다. 이전 요청의 실패는 새 조회 중이나 새 결과가 반영된 뒤 모두 무시된다. |
| 음성·영상 | 160샘플만 큐에 넣었을 때 80샘플을 무음으로 채운다. 재생 시각은 10 ms로 진행하고 그 시점의 화면에는 8 ms 프레임을 표시한다. |
| 온도 경보 | 경보 중에 입력이 누락되면 화면에 두 상태를 함께 표시한다. 수신이 재개된 뒤 저온을 두 번 연속 받아야 경보가 꺼진다. |
| 가상 설비 | 오래된 관측에서는 가동 표시를 보류한다. 새 관측으로 준비 상태에 도달한 뒤 다시 시작해야 가동으로 표시한다. |

기록에는 입력 시각과 표시 상태를 남긴다. 화면에 반영한 입력에만 반영 시각을 적고, 반영하지 않은 입력은 반영 시각을 비워 둔 뒤 이유를 적는다. 실측 데이터와 가상 예제 값은 기록에서 구별한다.

**출처 표시** X-Plore에서 인용한 글의 원저자는 lvy-다. 원문을 풀어 쓴 해설에는 CSDN 글이나 저자 공개 백업을 연결했고, API 동작을 보충한 단락에는 해당 기술 문서를 연결했다. Qt 이벤트와 Xiaozhi 보드 설명은 CSDN의 공개 본문을 재확인했다. 접힌 코드의 구현 세부는 이 장의 근거로 사용하지 않았다. Qt 이벤트, Xiaozhi 보드, VoiceRAG 원문의 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 표기를 따랐다. 예제 코드는 이 장의 검증 목적에 맞춰 별도로 작성했다.
