---
title: 파일 기반 파라미터 저장과 Qt 실시간 감시
description: 키-값 설정을 재시작 뒤에도 보존하고 파일 변경을 관찰해 UI에 전달하는 흐름을 배운다.
stage: persistent-parameters-and-file-watchers
order: 120
kind: 원문 기반 심화 교재
publish: true
source_ids: [150770974]
coverage_status: authored_from_read_bodies
---

# 지속성 파라미터와 QFileSystemWatcher

원문은 openpilot/sunnypilot 계열 파라미터 시스템을 설명한다. 설정은 `Params` 같은 API로 키-값을 저장하며, 장치가 다시 시작된 뒤에도 값이 남도록 파일 시스템에 기록한다. 원문에 적힌 경로와 함수 시그니처는 특정 버전의 개념 예이므로 현재 저장소 API와 일치한다고 단정하지 않는다.

## 1. 저장 API와 저장소 계층

UI에서 체크박스를 바꾸면 응용 계층이 `put_bool("FeatureEnabled", true)`처럼 값을 저장한다. 앱 시작 때는 `get_bool`로 복구한다. 사용자 인터페이스는 저장 파일의 직접 경로를 매번 조작하지 않고, 파라미터 계층에 읽기·쓰기 책임을 둔다. 이 추상화가 있으면 자료형 변환과 키 정책도 한 곳에서 관리할 수 있다.

저장된 문자열이나 바이트는 파라미터 계층에서 다시 boolean·text 등으로 변환된다. 실패 상황(키 누락·손상·구버전 값)은 기본값, 오류 표기, 마이그레이션 중 무엇으로 처리할지 명시해야 한다.

## 2. 파일 변경 알림으로 UI 갱신하기

여러 프로세스가 같은 설정 저장소를 읽고 쓸 수 있으므로, UI가 계속 파일을 polling하지 않고 `QFileSystemWatcher`로 변경 알림을 받을 수 있다. 원문 `ParamWatcher` 예는 파일 변경 콜백에서 파일 이름을 파라미터 키로 얻고 새 값을 읽은 뒤 이전 값과 비교해 내용이 실제 바뀐 경우 signal을 내보낸다.

파일 감시 알림은 이벤트의 완전한 로그가 아니다. 빠른 연속 변경이 합쳐질 수 있고, 원자적 파일 교체 뒤에는 watcher 경로를 다시 등록해야 할 수 있다. 따라서 알림을 받은 뒤 저장소의 현재 값을 다시 읽고, 실패하면 watcher를 복구하는 식으로 설계한다.

```text
프로세스 A: 키 파일 갱신 → 파일 시스템 알림
                              ↓
Qt watcher: 경로에서 키 확인 → 저장소에서 최신 값 재조회
                              ↓ 값이 달라졌을 때
UI: paramChanged signal을 구독해 화면 상태 갱신
```

### 연습

watcher 이벤트를 받았는데 읽어 온 값이 직전 값과 같다. 무조건 UI를 다시 그려야 할까?

<details><summary>정답</summary>

대부분은 아니다. mtime이나 파일 시스템 이벤트가 바뀌었어도 실제 내용은 같을 수 있다. 원문처럼 현재 값과 저장된 값을 비교하고, 변화가 있을 때만 signal을 내보내면 중복 갱신을 줄일 수 있다. 단, UI 상태를 반드시 재동기화해야 하는 별도 이유가 있다면 이를 독립적으로 정의한다.

</details>

### 용어

- **지속성(persistence):** 프로세스·장치 재시작 뒤에도 값을 유지하는 성질.
- **키-값 저장:** 이름(key)으로 값(value)을 읽고 쓰는 모델.
- **파일 watcher:** 파일·디렉터리 변화에 대한 이벤트를 구독하는 도구.
- **polling:** 일정 간격으로 반복 조회해 변경을 찾는 방식.
- **signal:** Qt 객체가 구독자에게 이벤트를 통지하는 방식.

<details><summary>원문 출처</summary>

- [원문 150770974 — 파일 기반 파라미터 지속성과 QFileSystemWatcher](https://lvynote.blog.csdn.net/article/details/150770974)

</details>
