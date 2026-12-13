---
title: "Unix 터미널·세션·운영체제 객체"
description: "PTY와 표준 파일 설명자, 세션·프로세스 그룹, 파일 API로 추상화된 객체를 연결한다."
stage: unix-terminal-sessions-objects
order: 47
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["147504785", "147375295"]
---

# Unix 터미널·세션·운영체제 객체

터미널은 키 입력과 화면 출력을 셸 프로세스에 연결하는 인터페이스다. 실제 환경에서는 터미널 에뮬레이터와 PTY(master/slave) 쌍이 입력·출력 스트림을 제공한다. Ctrl-C는 일반 텍스트 한 글자가 아니라 터미널 설정에 따라 foreground process group에 신호를 전달하는 특수 입력이다.

## 세션과 작업 제어

프로세스 그룹은 함께 작업하는 관련 프로세스 집합이고, 세션은 하나 이상의 프로세스 그룹과 제어 터미널 관계를 묶는다. 셸은 foreground 작업에 터미널 입력을 넘기고, background 작업은 별도 그룹에서 실행한다. job control은 신호와 wait 상태를 사용해 작업을 중지·재개·회수한다. 데몬은 보통 제어 터미널과 분리해 장기 실행되도록 관리하지만, 단순 fork 한 번으로 완성되는 개념은 아니다.

Unix의 “everything is a file”은 모든 대상이 일반 디스크 파일이라는 뜻이 아니다. 파일 설명자와 공통 API를 통해 파일·파이프·소켓·장치 같은 여러 객체를 다루는 추상화다. 객체마다 seek 가능 여부나 read/write 의미는 다르다.

## worked example: Ctrl-C가 처리되는 경로

사용자가 Ctrl-C를 누르면 터미널 line discipline이 설정된 interrupt 문자를 인식하고 foreground process group에 SIGINT를 보낼 수 있다. 어떤 프로그램이 이를 기본 처리하는지, handler가 있는지, 신호가 block됐는지에 따라 결과는 달라진다. background 프로세스가 항상 같은 입력을 받는다고 가정하지 않는다.

## 연습과 답

소켓에 lseek을 호출하면 일반 파일처럼 위치가 이동하는가? 일반적으로 소켓은 위치 기반 파일이 아니므로 그렇지 않다. 공통 파일 설명자 인터페이스가 모든 객체에 동일한 연산 의미를 부여하는 것은 아니다.

## 용어

- **PTY**: 터미널 에뮬레이터와 셸이 통신하는 pseudo-terminal 쌍.
- **프로세스 그룹**: 터미널 신호와 작업 제어를 함께 받는 프로세스들의 집합.
- **세션**: 프로세스 그룹과 제어 터미널 관계를 관리하는 경계.
- **파일 설명자**: 프로세스에서 열린 OS 객체를 참조하는 정수 핸들.
