---
title: "muduo TCP 연결, 버퍼와 스레드 풀"
description: "TcpConnection의 상태·콜백, 부분 I/O를 흡수하는 Buffer, 백그라운드 작업을 분리하는 ThreadPool을 함께 설계한다."
stage: muduo-tcp-buffer-threadpool
order: 85
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["148811099", "148808635", "148812237"]
---

# muduo TCP 연결, 버퍼와 스레드 풀

TCP는 메시지 경계를 보장하지 않는다. 한 번의 `read()`가 메시지 하나를 온전히 반환한다는 보장도, 한 번의 `write()`가 전체 바이트를 보냈다는 보장도 없다. muduo는 연결마다 `TcpConnection`을 두고 입력·출력 `Buffer`와 상태·콜백을 묶어 애플리케이션이 이 세부 사항을 반복 구현하지 않게 한다. CPU 집약적이거나 블로킹되는 작업은 네트워크 EventLoop를 점유하지 않도록 별도 작업 큐로 넘길 수 있다.

## 학습 목표

- 연결 객체의 상태와 callback 역할을 구분한다.
- TCP 스트림에서 버퍼와 프레이밍이 필요한 이유를 설명한다.
- reader/writer index와 부분 쓰기 흐름을 이해한다.
- ThreadPool을 사용하면서 EventLoop로 결과를 안전하게 돌려보낸다.

## 1. TcpConnection은 연결 세션을 대표한다

TcpConnection은 성립한 TCP 소켓 하나와 대응하는 고수준 객체다. 소켓, Channel, 입력 버퍼, 출력 버퍼를 가지며 특정 EventLoop 스레드에 귀속된다. 상태는 연결 중·연결됨·종료 요청·끊김의 전이를 갖는다. 애플리케이션은 대개 직접 만들지 않고 TcpServer/TcpClient가 만들며, callback으로 연결 이벤트와 메시지를 받는다.

- 연결 콜백: 연결이 올라오거나 내려갈 때 알림.
- 메시지 콜백: 새 바이트가 input buffer에 들어왔을 때 처리.
- write-complete: 출력 버퍼가 비워졌음을 알림.
- high-water-mark: 출력 적체가 정한 임계치를 넘었을 때 backpressure 대응.
- close callback: 객체와 연결 생명주기를 정리하는 내부 연결고리.

```cpp
void submitFrame(const muduo::net::TcpConnectionPtr& conn, std::string job);

void onMessage(const muduo::net::TcpConnectionPtr& conn,
               muduo::net::Buffer* input,
               muduo::Timestamp) {
    constexpr std::size_t headerSize = sizeof(std::int32_t);
    constexpr std::int32_t maxFrameSize = 64 * 1024;
    while (input->readableBytes() >= headerSize) {
        const std::int32_t frameSize = input->peekInt32();
        if (frameSize < 0 || frameSize > maxFrameSize) {
            conn->forceClose();
            return;
        }
        const auto length = static_cast<std::size_t>(frameSize);
        if (length > input->readableBytes() - headerSize) break;
        input->retrieveInt32();
        std::string payload(input->peek(), length);
        input->retrieve(length);
        submitFrame(conn, std::move(payload)); // 3절에서 작업을 제출한다.
    }
}
```

예시는 길이 프리픽스 프로토콜의 프레임 검사를 보여준다. `peekInt32()`는 네트워크 순서의 4바이트 정수를 호스트 순서로 읽는다. 헤더가 온 뒤 크기를 검증하고, 본문까지 도착한 경우에만 헤더와 본문을 소비한다. 한 콜백에 프레임 두 개와 다음 헤더의 일부가 들어왔다면 두 프레임을 차례로 작업 풀에 제출하고 남은 헤더는 버퍼에 둔다. C++ 표준 헤더 `<cstddef>`, `<cstdint>`, `<string>`, `<utility>`를 사용한다.

## 2. Buffer가 부분 I/O를 흡수한다

muduo Buffer는 읽기 가능한 구간과 쓰기 가능한 구간을 reader/writer index로 표현한다. append는 뒤에 데이터를 추가하고, retrieve/consume은 읽은 구간을 앞으로 이동시킨다. 데이터가 불연속적이거나 공간이 부족하면 내부 이동 또는 확장을 수행한다. 소켓에서 읽을 때 `readv`로 기존 여유 공간과 임시 공간을 함께 사용해 syscall 및 복사를 효율화할 수 있다.

TCP 수신 버퍼에는 메시지 하나보다 짧은 데이터가 있을 수 있고, 여러 프레임이 한 번에 들어올 수도 있다. 따라서 메시지 콜백은 “이번 read가 메시지 경계”라고 가정하지 말고, 프로토콜의 delimiter 또는 길이 프리픽스를 통해 완전한 메시지가 있는 만큼만 소비해야 한다. CRLF 기반 파서도 줄 끝을 찾지 못했다면 버퍼에 보존한다.

출력 쪽에서 커널 송신 버퍼가 가득하면 남은 바이트를 output buffer에 쌓고 쓰기 준비 이벤트를 켠다. 버퍼가 커지는 것을 감지하는 high-water-mark는 생산 속도가 소비 속도를 넘을 때 입력을 늦추거나 작업을 제한하는 지점이다.

## 3. 네트워크 루프와 작업 풀 사이의 대기

ThreadPool은 작업 큐와 워커 스레드로 구성된다. muduo의 `ThreadPool::run()`은 크기가 제한된 큐가 가득 차면 제출한 스레드에서 기다릴 수 있다. 워커를 0개로 시작하면 호출한 스레드에서 작업을 실행할 수 있다. 아래 구조에서는 실행 중인 워커가 한 개 이상이며, 큐 포화 시 즉시 거부하는 제출 인터페이스가 있다고 가정한다.

```cpp
// trySubmit은 포화 또는 종료 시 false를 반환하는 앱의 큐 인터페이스다.
void submitFrame(const muduo::net::TcpConnectionPtr& conn, std::string job) {
    auto loop = conn->getLoop();
    const bool submitted = trySubmit([conn, loop, job = std::move(job)]() mutable {
        auto result = compute(job); // 네트워크 루프 밖에서 수행
        loop->runInLoop([conn, result = std::move(result)]() mutable {
            if (conn->connected()) conn->send(result);
        });
    });
    if (!submitted) {
        replyBusy(conn);
    }
}
```

1절의 프레임 루프가 완전한 프레임마다 `submitFrame()`을 호출한다. 콜백 한 번에 처리할 개수를 제한하려면, 이미 버퍼에 있는 완전한 프레임을 처리할 후속 작업도 EventLoop에 예약한다. 의사 코드의 `trySubmit()`은 앱이 제공한다. 큐 삽입 가능 여부를 큐와 같은 동기화 경계에서 결정하고, 종료할 때는 EventLoop보다 먼저 작업 제출을 닫고 워커를 회수한다. 여러 요청이 동시에 처리되는 프로토콜이라면 응답을 요청 ID로 연결하거나 연결별 응답 순서를 보존한다.

## 연습과 답

1. TCP에서 길이 프리픽스가 8바이트를 가리키는데 현재 input buffer에 헤더와 본문 일부만 있다면 무엇을 해야 할까?
2. JSON 파싱을 EventLoop callback에서 오래 수행할 때 ThreadPool로 옮기는 장점과 주의점은?

**답:** 1) 현재 예제는 헤더와 불완전 본문을 모두 버퍼에 보존하고 다음 읽기 이후 재검사한다. 2) 워커가 파싱을 맡으면 루프의 작업량을 줄일 수 있다. 작업 제출 자체도 기다리지 않아야 하며 큐 포화, 연결 종료, 결과 복귀, 메시지 처리 순서를 각각 다룬다.

## 용어 정리

- **framing**: 바이트 스트림에서 애플리케이션 메시지 경계를 복원하는 규칙.
- **reader/writer index**: 버퍼의 읽기 시작과 쓰기 끝 위치.
- **backpressure**: 소비가 늦을 때 생산을 늦추거나 거절해 자원 적체를 막는 제어.
- **high-water mark**: 출력 적체를 감지하는 임계 바이트 수.
- **ThreadPool**: 여러 작업이 제한된 워커 스레드를 공유해 실행되는 구조.

## 원문에서 확인한 범위

- [muduo Buffer](https://lvynote.blog.csdn.net/article/details/148811099)
- [TcpConnection과 callbacks](https://lvynote.blog.csdn.net/article/details/148808635)
- [muduo ThreadPool](https://lvynote.blog.csdn.net/article/details/148812237)
