---
title: Qt 데스크톱 앱의 화면 이벤트와 백그라운드 작업
description: 게임 목록·설정 대화상자·신호와 슬롯의 구조를 따라가고, UI 스레드 안전성과 성능 예제의 한계를 구분한다.
stage: qt-desktop-gui-architecture
order: 119
kind: 원문 기반 심화 교재
publish: true
source_ids: [149177386]
coverage_status: authored_from_read_bodies
---

# Qt 데스크톱 GUI 아키텍처

원문은 shadPS4의 Qt 사용자 인터페이스를 사례로 게임 목록·설정 대화상자·실행 코어의 관계를 소개한다. GUI 자체는 게임을 실행하는 엔진이 아니라 사용자의 입력을 도메인 코어로 전달하는 제어 계층이다. 원문의 일부 구현은 설명용 코드와 실제 저장소 코드가 섞였을 수 있으므로 스레드·API 주장은 해당 리비전에서 재검증해야 한다.

## 1. 위젯, 레이아웃, 신호와 슬롯

위젯은 버튼·표·텍스트 필드 같은 UI 요소다. 레이아웃은 창 크기에 따라 위젯 위치와 크기를 관리한다. Qt의 signal/slot은 이벤트를 수신 객체의 동작으로 연결한다. 예를 들어 검색 입력의 textChanged 신호를 검색 함수에, 목록 행 더블클릭을 선택 항목 처리 슬롯에 연결한다.

```cpp
connect(searchBox, &QLineEdit::textChanged,
        this, &MainWindow::filterItems);
connect(table, &QTableWidget::cellDoubleClicked,
        this, &MainWindow::openSelectedItem);
```

## 2. UI 스레드와 작업 실행

사용자 인터페이스는 보통 UI 스레드의 이벤트 루프가 화면 입력과 그리기를 처리한다. 긴 작업을 같은 스레드에서 수행하면 창이 멈춰 보일 수 있다. 백그라운드 작업 후 UI 갱신은 Qt의 queued signal/slot 같은 스레드 안전한 경로를 이용한다. 원문은 macOS에서 특정 코어 동작을 메인 스레드로 실행하고 그 외 플랫폼에서는 별도 스레드를 쓰는 예를 제시하지만, 이는 플랫폼·라이브러리 요구를 확인해야 하는 프로젝트 특수 조건이지 일반 Qt 규칙이 아니다. detached thread는 객체 생명주기와 종료 동기화를 놓치기 쉬우므로 무조건적인 권장 패턴이 아니다.

## 3. 대규모 목록은 측정 후 최적화

아이콘 캐시·지연 로딩·비동기 메타데이터 조회는 큰 라이브러리를 다룰 때 도움이 될 수 있다. 다만 캐시 크기·LRU 정책·렌더 지연 수치는 원문 설명을 실제 벤치마크로 읽지 않는다. 화면 virtualization이나 Qt model/view 구조와 비교해 데이터 크기별로 측정한다.

### 연습

버튼 클릭 후 3초 동안 창이 응답하지 않는다. 원인을 어떻게 분리할까?

<details><summary>예시 답안</summary>

signal이 연결된 slot에서 동기적으로 실행되는 무거운 작업이 있는지 확인한다. 작업을 worker/thread pool로 옮기고 진행 상태·취소를 설계한 뒤, 결과만 queued 방식으로 UI 스레드에서 적용한다. 대상 객체가 작업 완료 전에 파괴되지 않는지도 테스트한다.

</details>

### 용어

- **위젯:** Qt GUI의 화면 구성 요소.
- **signal/slot:** 이벤트 통지와 해당 이벤트 처리 함수를 연결하는 Qt 메커니즘.
- **event loop:** 입력·타이머·비동기 완료 이벤트를 반복 처리하는 실행 구조.
- **queued connection:** 수신 객체의 스레드 이벤트 큐를 거쳐 슬롯을 실행하는 연결 방식.
- **LRU:** 가장 오래 사용되지 않은 캐시 항목부터 제거하는 정책.

<details><summary>원문 출처</summary>

- [원문 149177386 — shadPS4 Qt GUI와 게임 실행 흐름](https://lvynote.blog.csdn.net/article/details/149177386)

</details>
