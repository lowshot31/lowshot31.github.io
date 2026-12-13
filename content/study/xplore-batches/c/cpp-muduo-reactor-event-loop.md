---
title: "muduo Reactor 기초: EventLoop, Channel, Poller"
description: "비차단 서버의 이벤트 루프와 채널 등록·멀티플렉싱·타이머·스레드 경계를 한 흐름으로 이해한다."
stage: muduo-reactor-event-loop
order: 84
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["148784204", "148795086", "148793913"]
---

# muduo Reactor 기초: EventLoop, Channel, Poller

Reactor는 네트워크 소켓마다 스레드를 하나씩 두는 대신, 이벤트가 준비된 소켓만 기다렸다 처리하는 구조다. muduo는 `EventLoop`, `Channel`, `Poller`를 나눠 이 책임을 표현한다. 소켓에서 실제로 읽고 쓰는 연결 객체는 별도이며, 여기서는 무엇을 감시하고 누가 이벤트를 분배하는지 살펴본다.

## 학습 목표

- Reactor에서 `EventLoop`, `Channel`, `Poller`의 역할을 구분한다.
- level-triggered와 edge-triggered 이벤트 처리의 차이를 설명한다.
- 한 이벤트 루프의 스레드 소유권과 타이머·교차 스레드 작업 흐름을 이해한다.
- Channel의 tie가 이벤트 처리 중 객체 수명을 지키는 이유를 말한다.

## 1. EventLoop는 기다리고 분배한다

EventLoop는 생성된 스레드에 귀속되는 단일 스레드 이벤트 조정자다. `loop()`는 Poller를 통해 이벤트를 기다리고, 활성 Channel의 콜백을 호출한 다음 큐에 쌓인 작업을 실행한다. 타이머 이벤트도 TimerQueue를 통해 같은 루프 흐름으로 처리한다. 여러 스레드가 임의로 같은 루프의 상태를 직접 변경하면 데이터 경쟁이 생기므로, 외부 스레드가 일을 제출할 때는 루프 스레드를 깨우고 해당 스레드에서 실행해야 한다.

```cpp
// muduo API 형태를 보여주는 개념 예시
muduo::net::EventLoop loop;
loop.runAfter(2.0, [] { std::puts("2초 뒤 실행"); });
loop.loop();
```

`runAfter`는 루프가 돌아야 콜백이 실행된다. 종료 조건을 별도로 설계하지 않은 예시는 계속 동작하므로, 실제 프로그램에서는 종료 신호나 서버 생명주기를 포함한다. 각 스레드는 최대 하나의 EventLoop를 갖는 모델을 지켜 루프 내부 구조의 락 사용을 줄인다.

## 2. Channel은 FD 이벤트와 콜백을 잇는다

Channel은 파일 디스크립터를 EventLoop에 연결하고, 읽기·쓰기·오류·닫힘 등 감시할 이벤트와 이에 대응하는 콜백을 보관한다. 자체적으로 FD를 소유해 닫는 객체가 아니라는 점이 중요하다. `enableReading()`처럼 관심 이벤트를 변경하면 EventLoop에 상태 변경을 전달하고 Poller 등록이 갱신된다.

```cpp
channel.setReadCallback([&](muduo::Timestamp when) {
    // 해당 FD에서 읽을 수 있을 때 실행
    handleReadable(when);
});
channel.enableReading();
```

객체 수명과 이벤트 콜백이 겹칠 수 있다. muduo의 tie 방식은 Channel이 연결 객체를 약한 참조로 묶고, 콜백 실행 직전에 강한 참조를 확보해 처리 도중 대상이 파괴되지 않게 한다. 이미 대상이 사라졌다면 콜백을 건너뛴다. FD를 닫고 Channel을 제거하는 책임은 소유 객체의 생명주기와 순서에 맞춰 구현한다.

## 3. Poller는 I/O 멀티플렉싱을 감싼다

Poller는 EventLoop가 감시할 Channel을 등록·수정·제거하고 준비된 Channel 목록을 반환하는 인터페이스다. 원문은 `poll` 기반 구현과 Linux `epoll` 구현을 비교한다. `poll`은 배열의 FD를 호출마다 검사하는 형태라 규모가 커질수록 검사 비용이 증가한다. `epoll`은 등록된 감시 집합과 준비된 이벤트를 관리해 다수 FD에 적합하다. 다만 글에 등장한 절대적인 O(1), 동시 접속 상한 같은 단순 비교는 커널·부하·관심 이벤트 변경에 따라 달라지므로 보장으로 받아들이지 않는다.

Level-triggered 모드에서는 FD가 계속 읽을 상태라면 다시 준비 이벤트가 보고된다. Edge-triggered는 상태 전환을 중심으로 통지하므로, 한 번 깨어났을 때 FD를 `EAGAIN`까지 읽지 않으면 남은 데이터가 있어도 다시 통지를 못 받을 수 있다. 논블로킹 FD와 완전 배출 루프가 필수다.

```cpp
for (;;) {
    const ssize_t n = ::read(fd, buffer, sizeof buffer);
    if (n > 0) { consume(buffer, static_cast<size_t>(n)); continue; }
    if (n == 0) { closePeer(); break; }
    if (errno == EINTR) continue;
    if (errno == EAGAIN || errno == EWOULDBLOCK) break;
    handleReadError(errno);
    break;
}
```

## 4. 함께 그리는 이벤트 흐름

1. 애플리케이션이 Channel을 구성하고 읽기 이벤트를 활성화한다.
2. Channel이 EventLoop를 통해 Poller 감시 설정을 갱신한다.
3. Poller가 하나 이상의 FD가 준비될 때까지 효율적으로 기다린다.
4. 준비된 Channel이 EventLoop의 활성 목록에 들어간다.
5. EventLoop가 해당 Channel 콜백을 호출하고, 현재 루프에서 대기 중이던 functor도 처리한다.

타이머 FD나 eventfd도 FD 기반 Channel로 루프에 연결할 수 있다. 파일 디스크립터를 읽거나 이벤트를 소비해 준비 상태를 정리해야 반복해서 같은 이벤트만 받지 않는다.

## 실습: 설계 체크

- Edge-triggered read callback에서 `read()`가 `EAGAIN`까지 반복되지 않으면 어떤 문제가 생길 수 있는가?
- 다른 스레드에서 연결 상태를 바꿔야 할 때 EventLoop를 직접 건드리지 않는 이유는 무엇인가?

**답:** 첫째, 커널이 다음 상태 전환 전까지 추가 통지를 하지 않아 남은 데이터가 정체될 수 있다. 둘째, EventLoop 소유 데이터는 루프 스레드에서만 수정하도록 해야 경쟁 조건을 막을 수 있고, 작업 큐와 wakeup을 통해 실행 스레드를 일치시킨다.

## 용어 정리

- **Reactor**: 준비된 I/O 이벤트를 감지하고 등록된 처리기로 분배하는 패턴.
- **FD**: 소켓·파일·타이머 등 커널 자원을 가리키는 프로세스 단위 정수 식별자.
- **I/O 멀티플렉싱**: 하나의 대기 호출로 여러 FD의 준비 상태를 확인하는 방식.
- **Channel**: FD와 관심 이벤트, 콜백을 연결하는 muduo 추상화.
- **Poller**: 운영체제 멀티플렉싱 API를 감추고 활성 Channel을 돌려주는 계층.
- **wakeup FD**: 다른 스레드의 제출 작업을 처리하도록 잠든 루프를 깨우는 FD.

## 원문에서 확인한 범위

- [muduo 및 EventLoop 소개](https://lvynote.blog.csdn.net/article/details/148784204)
- [Poller와 poll/epoll](https://lvynote.blog.csdn.net/article/details/148795086)
- [Channel·타이머 FD·tie](https://lvynote.blog.csdn.net/article/details/148793913)
