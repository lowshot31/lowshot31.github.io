---
title: "UDP와 Socket API: 메시지 경계와 주소 구조"
description: "포트 식별, UDP 데이터그램, sockaddr 계열과 클라이언트·서버 호출 흐름을 익힌다."
stage: udp-sockets-ports
order: 121
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["142713095", "142217649"]
---

# UDP와 Socket API: 메시지 경계와 주소 구조

포트는 한 호스트 안에서 통신 대상 프로세스의 서비스를 구분한다. IP가 호스트를 찾고 포트가 호스트 안의 소켓 끝점을 구분하므로 통신은 출발/목적 주소와 포트 및 전송 프로토콜 조합으로 식별된다. 포트 번호는 16비트 값이다. 서버가 고정 포트를 사용하는 경우가 흔하고, 클라이언트는 운영체제가 임시 포트를 할당할 수 있다.

UDP는 각 데이터그램을 독립된 메시지로 전달한다. TCP의 바이트 스트림과 달리 수신 API는 데이터그램 경계를 유지하지만, 손실·중복·순서 변경 가능성을 앱이 고려해야 한다. 한 번의 수신 버퍼가 데이터그램보다 작으면 잘림 여부를 처리해야 하며, payload 크기·재시도·중복 억제는 프로토콜 설계 사항이다.

## Socket API 흐름

서버는 socket으로 끝점을 만들고 bind로 로컬 주소/포트를 지정한다. TCP 서버는 listen과 accept를 이어 연결별 소켓을 얻는다. UDP는 보통 listen/accept 없이 bind한 소켓에서 recvfrom/sendto를 사용한다. 클라이언트는 TCP에서 connect를, UDP에서는 필요한 경우 목적 주소를 지정한다. sockaddr는 여러 주소 패밀리를 공통 API에 전달하기 위한 인터페이스이고, 실제 IPv4 주소는 sockaddr_in에 담는다.

## 실습 예제: UDP 메시지 크기 검증

Linux에서 헤더를 2바이트의 빅엔디언 본문 길이로 정한 예다. 이미 바인딩한 UDP 소켓에서 프레임을 한 번 읽는다.

```c
unsigned char buffer[1024];
struct iovec iov = { .iov_base = buffer, .iov_len = sizeof buffer };
struct msghdr message = { .msg_iov = &iov, .msg_iovlen = 1 };
const size_t header_size = 2;
ssize_t n = recvmsg(fd, &message, 0);
if (n < 0) {
    handle_socket_error();
} else if ((message.msg_flags & MSG_TRUNC) || (size_t)n < header_size) {
    reject_malformed_datagram();
} else {
    size_t declared_length = ((size_t)buffer[0] << 8) | buffer[1];
    if (declared_length != (size_t)n - header_size) {
        reject_malformed_datagram();
    } else {
        process_payload(buffer + header_size, declared_length);
    }
}
```

`<sys/socket.h>`와 `<sys/uio.h>`를 사용한다. 버퍼에 들어온 앞부분의 길이가 헤더와 맞더라도 `MSG_TRUNC`가 켜졌으면 실제 데이터그램이 잘린 것이므로 거부한다.

## 연습과 답

UDP 서버에서 손실 없이 순서가 보장되는가? 아니다. 필요하다면 애플리케이션에서 시퀀스 번호·ACK·재전송·타임아웃을 설계해야 하며, 그 복잡성이 크다면 TCP를 선택한다.

## 용어

- **데이터그램**: 경계가 있는 독립 전송 단위.
- **포트**: 호스트 내부 서비스/소켓 끝점 식별자.
- **sockaddr**: 여러 주소 패밀리를 공통으로 받기 위한 소켓 주소 인터페이스.
- **임시 포트**: 클라이언트 소켓에 OS가 동적으로 할당하는 출발 포트.

## 원문에서 확인한 범위

- [UDP 포트와 소켓 버퍼](https://lvynote.blog.csdn.net/article/details/142713095)
- [UDP 전송·소켓 주소 구조·호출 흐름](https://lvynote.blog.csdn.net/article/details/142217649)
