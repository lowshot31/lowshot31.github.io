---
title: "TCP의 신뢰성과 흐름 제어: 바이트 스트림을 다루는 법"
description: "TCP 헤더·연결·확인 응답·흐름/혼잡 제어와 애플리케이션 프레이밍을 정리한다."
stage: tcp-stream-reliability-control
order: 120
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["142768350", "142833281", "142887980", "142905160"]
---

# TCP의 신뢰성과 흐름 제어: 바이트 스트림을 다루는 법

TCP는 연결 상태를 관리하는 전송 계층이며, 애플리케이션에는 순서가 있는 바이트 스트림을 제공한다. TCP 세그먼트가 애플리케이션 메시지 한 개와 일대일로 대응한다고 가정하면 안 된다. 한 번 write한 데이터가 여러 번 read로 나뉘거나, 여러 write가 한 번 read에 함께 나타날 수 있다.

## 헤더와 연결 상태

포트는 호스트 안의 서비스 경계를 구분하고, 양 끝 IP·포트와 프로토콜이 연결의 식별에 쓰인다. TCP 헤더에는 포트, 시퀀스/확인 번호, 헤더 길이, 플래그, 윈도우와 체크섬 등이 있다. SYN은 연결 설정, FIN은 종료 방향 표시, ACK는 확인 정보의 유효성을 나타낸다. 세 방향 handshake에서 양쪽의 초기 시퀀스 공간을 맞춘 뒤 데이터가 흐르고, 종료는 각 방향을 따로 닫는 과정을 거친다.

TCP의 누적 ACK 번호는 수신 측이 연속으로 받은 바이트 다음의 위치를 뜻한다. 빠진 바이트가 있으면 후속 바이트가 도착해도 누적 ACK가 빠진 구간 앞에서 멈출 수 있다. 송신 측은 반복 ACK나 재전송 타임아웃 등으로 손실을 판단해 누락된 바이트를 다시 보낸다. 수신 측은 시퀀스 번호로 순서와 중복을 처리한다.

## 흐름 제어와 혼잡 제어

수신 윈도우는 수신 측 버퍼가 받아들일 수 있는 양을 송신자에게 알려서 과속으로 버퍼를 넘치지 않게 한다. 확인 응답을 잠시 미루거나 데이터와 ACK를 함께 보내는 방식은 헤더 오버헤드와 처리 효율을 조정할 수 있다. 네트워크 혼잡은 수신 버퍼 문제와 다르다. 윈도우·손실 신호를 통해 네트워크가 감당할 수 있는 전송 속도도 조절해야 한다.

## worked example: 메시지 경계 정의

간단한 서비스가 길이와 payload를 보내도록 약속한다.

    if (payload_size > MAX_FRAME_SIZE || payload_size > UINT32_MAX)
        return FRAME_TOO_LARGE;
    uint32_t length = htonl((uint32_t)payload_size);
    send_all(fd, &length, sizeof length);
    send_all(fd, payload, payload_size);

수신 측은 먼저 헤더가 완전히 도착할 때까지 읽고, 선언된 길이가 최대 허용치를 넘지 않는지 검증한 뒤 payload를 그 길이만큼 반복해서 읽는다. send/recv 한 번이 요청한 바이트를 전부 처리한다고 가정하지 않는다. 실제 구현에는 부분 전송, 종료, 오류, 타임아웃 처리가 필요하다.

## 연습과 답

UDP처럼 TCP에도 수신한 데이터그램의 메시지 경계가 보존되는가? 아니다. TCP는 순서가 있는 바이트 스트림을 제공하므로 프레이밍은 애플리케이션 프로토콜이 정의한다.

## 용어

- **시퀀스 번호**: 스트림에서 바이트 위치를 식별하는 번호.
- **ACK 번호**: 다음에 기대하는 바이트 위치를 확인하는 번호.
- **수신 윈도우**: 수신 측이 현재 받아들일 수 있는 데이터 양.
- **혼잡 제어**: 네트워크 상태에 맞춰 송신 속도를 조절하는 정책.

## 원문에서 확인한 범위

- [TCP 헤더·시퀀스 번호·슬라이딩 윈도우](https://lvynote.blog.csdn.net/article/details/142768350)
- [TCP 플래그와 연결 설정·종료](https://lvynote.blog.csdn.net/article/details/142833281)
- [TCP ACK·흐름 제어·혼잡 제어](https://lvynote.blog.csdn.net/article/details/142887980)
- [TCP 바이트 스트림과 소켓](https://lvynote.blog.csdn.net/article/details/142905160)
