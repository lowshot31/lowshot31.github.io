---
title: BlueChi 컨트롤러와 CLI로 읽는 분산 서비스 제어
description: 제어기·노드 에이전트·systemd의 책임을 분리하고 CLI 요청이 상태 응답으로 돌아오는 경로를 배운다.
stage: bluechi-controller-cli
order: 104
kind: 원문 기반 심화 교재
publish: true
source_ids: [149257238]
coverage_status: authored_from_read_bodies
---

# BlueChi 컨트롤러와 CLI

원문은 BlueChi를 여러 노드의 systemd 서비스를 중앙에서 제어·관찰하는 구조로 설명한다. 중요한 것은 특정 명령 목록을 외우는 일이 아니라, 명령을 받은 주체와 실제 서비스를 조작하는 주체가 다르다는 점이다.

## 1. 요청이 오가는 세 단계

1. 운영자가 `bluechictl`에 상태 조회나 서비스 시작 요청을 입력한다.
2. CLI는 컨트롤러에 요청한다. 컨트롤러는 대상 노드와 정책을 확인하고 해당 노드의 에이전트와 통신한다.
3. 노드 에이전트가 로컬 systemd와 상호작용하고 결과를 컨트롤러를 거쳐 CLI에 돌려준다.

이 분리는 원격 노드 관리와 로컬 서비스 관리의 경계를 만든다. D-Bus는 구성요소 사이의 메시지 인터페이스로 등장한다. 운영 화면에는 명령 성공 여부뿐 아니라 서비스의 현재 상태와 의존 관계를 함께 보여 주어야 한다.

## 2. 상태 조회와 변경 명령 구분

원문에서 다루는 CLI 예시는 버전·설치 상태에 따라 다를 수 있으므로 운영 환경에서 `--help`와 설치된 버전을 먼저 확인한다. 학습용 흐름은 다음과 같다.

```text
bluechictl --version
bluechictl status
bluechictl status node-a
bluechictl list-units node-a
```

조회가 성공하면 “컨트롤러가 응답했다”만 알 수 있다. 특정 유닛의 시작을 요청한 뒤에는 대상 노드, 요청 ID, 결과 코드, 최종 유닛 상태를 연결해 기록해야 문제를 추적할 수 있다.

### 연습

노드 `edge-2`의 `api.service`가 inactive일 때, 어디부터 확인할지 3단계로 적어 보자.

<details><summary>예시 답안</summary>

먼저 컨트롤러와 노드가 등록·통신 가능한지 확인한다. 다음으로 조회 명령으로 `api.service`의 이름과 현재 상태를 확인한다. 시작 명령을 실행했다면 노드 에이전트의 처리 결과와 로컬 systemd 로그를 비교한다. CLI의 “요청 접수”를 서비스의 “정상 동작”과 혼동하지 않는다.

</details>

### 용어

- **컨트롤러:** 원격 관리 요청을 조정하는 중앙 구성요소.
- **에이전트:** 노드에서 컨트롤러 요청을 받아 로컬 작업을 수행하는 프로세스.
- **systemd 유닛:** 서비스·소켓 등 systemd가 관리하는 리소스 단위.
- **D-Bus:** 프로세스 사이의 메시지 기반 인터페이스.

<details><summary>원문 출처</summary>

- [원문 149257238 — BlueChiCtl 명령줄 도구 문서](https://lvynote.blog.csdn.net/article/details/149257238)

</details>
