---
title: "OpenVela 커널 기초: 인터럽트, 태스크, VFS와 네트워크"
description: "ISR에서 task scheduling, 파일 descriptor 라우팅과 TCP/IP socket까지 임베디드 실행 흐름을 연결한다."
stage: openvela-kernel-subsystems
order: 111
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["148614146", "148608419"]
---

# OpenVela 커널 기초: 인터럽트, 태스크, VFS와 네트워크

OpenVela/NuttX 앱은 하드웨어 이벤트, 태스크 스케줄러, 파일 시스템과 네트워크 스택을 함께 사용한다. 원문은 주변 장치 인터럽트와 ISR, 우선순위 scheduler, VFS 장치 노드 및 저장소, TCP/IP socket 경계를 설명한다. 이들은 실시간 제약을 가진다. 인터럽트 handler에서 오래 실행하거나 막히는 작업을 하면 시스템 응답성을 해칠 수 있다.

## 학습 목표

- ISR과 thread/task context의 차이를 설명한다.
- 우선순위 스케줄러가 어떤 실행 주체를 선택하는지 이해한다.
- VFS가 device node와 일반 파일을 같은 API로 라우팅하는 과정을 안다.
- socket과 network driver 사이 계층을 구분한다.

## 1. 인터럽트에서 task로 넘긴다

UART, timer, GPIO 등 주변 장치가 IRQ를 발생시키면 CPU는 현재 실행을 잠시 중단하고 ISR을 수행한다. ISR은 원인을 확인하고 필요한 최소 데이터를 확보한 뒤 빠르게 끝내야 한다. 장시간 계산, 파일 I/O, blocking lock, printf를 ISR에서 수행하지 말고 thread/work queue에 넘긴다. 원문은 irq_attach, irq_attach_thread, irq_attach_wqueue 방식의 차이를 소개한다.

## 2. 스케줄러는 실행 준비 상태를 고른다

태스크는 running, ready, waiting 등의 상태를 바꾼다. timer tick, 외부 IRQ, 시스템 호출과 task 종료가 스케줄러 실행을 촉발한다. 높은 우선순위는 응답성을 높이지만 낮은 우선순위가 계속 밀리는 starvation을 유발할 수 있다. 같은 우선순위의 FIFO와 round-robin은 fairness와 context-switch 비용이 다르다. 우선순위와 stack size는 실제 부하·interrupt latency를 고려해 측정한다.

## 3. VFS는 경로를 driver나 filesystem으로 보낸다

VFS는 open/read/write/close 같은 공통 API를 제공한다. /dev 아래의 device node는 driver file operations로 라우팅되고, 저장 파일은 mount된 FAT/LittleFS/ROMFS 등 파일시스템으로 전달된다. 앱은 같은 fd 인터페이스를 사용하지만 장치의 blocking 특성, ioctls, 에러 코드는 다를 수 있다. 파일시스템 선택은 내구성·쓰기 횟수·전원 손실·메모리를 고려한다.

## 4. Socket은 network stack의 application boundary다

애플리케이션은 socket API를 통해 TCP/UDP와 통신하고, 프로토콜 stack은 IP와 link-layer 및 network driver와 연결된다. 계층별 추상화는 Wi-Fi와 Ethernet 차이를 윗단 코드에서 감춘다. 비동기 I/O나 제한된 자원에 맞게 timeout, packet buffer와 error handling을 설계한다.

    app → socket → TCP/UDP → IP → link layer → network driver

단순 예제라도 connect/send/recv 실패, 부분 전송, timeout, fd close를 다룬다. 링크 단절 시 무한 재시도하지 말고 backoff와 자원 상한을 둔다.

## 연습과 답

IRQ callback에서 네트워크 socket으로 바로 데이터를 보내는 것이 왜 부적절할 수 있는가?

**답:** socket 동작은 blocking, 잠금, 긴 처리시간을 포함할 수 있고 interrupt context는 짧고 제한된 실행이 필요하다. ISR은 최소 데이터를 queue에 넣고 thread context에서 네트워크 전송을 수행한다.

## 용어

- **IRQ/ISR**: 하드웨어 인터럽트 요청과 이를 즉시 처리하는 함수.
- **task scheduler**: 실행 가능 태스크 중 CPU를 줄 대상을 선택하는 커널 구성 요소.
- **VFS**: 파일·device node 접근을 공통 경로와 descriptor로 추상화하는 계층.
- **mount**: 저장 파일시스템을 VFS 경로에 연결하는 과정.
- **socket**: application과 network stack 사이의 통신 endpoint.
- **starvation**: 낮은 우선순위 작업이 실행 기회를 장시간 받지 못하는 현상.

## 원문에서 확인한 범위

- [OpenVela 인터럽트와 task scheduler](https://lvynote.blog.csdn.net/article/details/148614146)
- [VFS, filesystem과 TCP/IP network stack](https://lvynote.blog.csdn.net/article/details/148608419)
