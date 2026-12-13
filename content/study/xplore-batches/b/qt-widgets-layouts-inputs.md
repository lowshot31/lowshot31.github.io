---
title: Qt 위젯과 레이아웃으로 입력 화면 만들기
description: 입력 위젯·컨테이너·레이아웃을 목적에 맞춰 고르고, GUI 스레드에서 안전하게 화면을 갱신한다.
stage: qt-widgets-layouts-inputs
order: 122
kind: 원문 기반 심화 교재
publish: true
source_ids: [144995803, 144931663, 144916745]
coverage_status: authored_from_read_bodies
---

# Qt 위젯과 레이아웃으로 입력 화면 만들기

Qt Widgets 화면은 입력 컨트롤, 여러 항목을 담는 컨테이너, 크기와 위치를 관리하는 레이아웃으로 조합한다. 원문들은 버튼·레이블·진행 표시부터 텍스트 입력과 표·탭 컨테이너까지 폭넓게 열거한다. 핵심은 위젯 이름을 외우는 것이 아니라, 데이터의 형태와 사용자 작업에 맞는 컨트롤을 선택하는 것이다.

## 1. 입력 형태에 맞는 위젯

| 사용자 입력 | 후보 | 선택 기준 |
|---|---|---|
| 짧은 한 줄 문자열 | `QLineEdit` | 입력 마스크·검증기가 필요할 수 있음 |
| 여러 줄 문서 | `QTextEdit` 또는 `QPlainTextEdit` | 서식 문서인지 일반 텍스트인지 구분 |
| 미리 정한 항목 중 선택 | `QComboBox` | 항목 수와 검색 필요성 고려 |
| 정수·범위 | `QSpinBox` | 최소·최대·증가 단위 지정 |
| 날짜와 시간 | 날짜/시간 편집 위젯 | 범위와 표시 형식 지정 |
| 불리언 선택 | 체크박스·라디오 버튼 | 다중 선택인지 단일 선택인지 구분 |
| 다수 행·열 데이터 | `QTableWidget` 또는 모델/뷰 | 단순 소형 목록인지 확장성 있는 데이터인지 판단 |

`QLineEdit` 검증기는 사용자의 입력을 안내하는 도구이지 서버 검증을 대체하지 않는다. 정규식 validator API는 Qt 버전에 따라 다르므로, 예전 원문의 `QRegExpValidator` 예제를 복사하기보다 현재 버전의 `QRegularExpressionValidator` 등 공식 API를 확인한다. 마찬가지로 텍스트 편집기에서 Markdown이 자동으로 편집·렌더링된다고 가정하지 않는다. 표시·편집 모드와 지원 API를 사용하는 Qt 버전의 문서에서 확인한다.

## 2. 컨테이너와 레이아웃

- `QGroupBox`: 관련 입력을 시각적으로 묶고 제목을 붙인다.
- `QTabWidget`: 서로 다른 작업 묶음을 탭으로 전환한다. 탭 수가 많으면 탐색성이 나빠진다.
- `QListWidget`, `QTableWidget`, `QTreeWidget`: 간단한 항목을 빠르게 표시한다. 복잡하거나 큰 데이터는 모델/뷰 구조를 고려한다.
- `QVBoxLayout`, `QHBoxLayout`, `QGridLayout`, `QFormLayout`: 세로·가로·격자·라벨-입력 쌍의 배치를 표현한다.

레이아웃은 창 크기나 폰트가 바뀔 때 자식 위젯 크기를 재계산한다. 여백을 고정 좌표로 맞추기보다 레이아웃의 간격, stretch, 크기 정책을 조정한다. 수평으로 남는 공간은 stretch factor로 배분할 수 있다.

## 3. 작업 상태를 표시하기

버튼은 사용자 행동을 시작하고, 레이블은 짧은 상태를 보여 주며, 진행 막대는 긴 작업의 진행 상황을 전달한다. `QProgressBar`는 퍼센트만 바꾸기보다 현재 단계·취소 여부·실패 메시지와 함께 설계한다. 원문 중에는 작업 스레드에서 직접 GUI 위젯을 갱신하는 예제가 있지만, Qt Widgets 객체는 GUI 스레드에서 다루어야 한다. 백그라운드 작업은 결과 신호를 GUI 스레드의 슬롯에 전달하고 거기서 위젯을 변경한다.

```cpp
// GUI 스레드에서 결과를 받는 쪽의 개념 예시
connect(worker, &Worker::progressChanged,
        this, [this](int value) {
            ui->progressBar->setValue(value);
        });
```

실제 작업 스레드는 종료·취소·객체 수명·스레드 간 신호 전달을 함께 설계해야 한다. 예제만 보고 워커를 임의로 파괴하면 안 된다.

## 4. 미니 실습: 폼 레이아웃과 입력 검증

```cpp
auto *form = new QFormLayout;
auto *name = new QLineEdit;
auto *count = new QSpinBox;
count->setRange(1, 20);
form->addRow("작업명", name);
form->addRow("반복 횟수", count);

auto *group = new QGroupBox("실행 설정");
group->setLayout(form);
```

폼에서 사용자가 입력한 문자열은 저장 전에 공백·빈 값·중복 여부를 별도로 검증한다. `QSpinBox`는 정수 범위를 UI 수준에서 제한하지만, 파일이나 API에서 들어온 값은 저장 계층에서도 검사해야 한다.

## 연습

1. 고정된 3개 모드 중 하나를 고르게 할 때 긴 자유 입력란보다 적절한 컨트롤은?
2. 큰 창에서 위젯이 서로 겹치는 문제를 줄이는 기본 선택은?
3. 워커 스레드가 계산한 퍼센트를 UI에 반영할 때 직접 위젯을 호출하지 않는 이유는?

### 정답

1. 항목 수가 적고 모두 보여도 괜찮다면 `QComboBox`가 간결하다.
2. 부모에 적절한 레이아웃을 설정하고 크기 정책을 지정한다.
3. GUI 위젯은 GUI 스레드에서 다루어야 한다. 워커의 신호를 GUI 스레드 슬롯에서 받아 반영한다.

## 용어

- **Validator**: 위젯 입력이 형식 규칙을 따르는지 안내하는 객체.
- **레이아웃**: 부모 영역 안에서 자식 위젯의 크기와 배치를 관리하는 객체.
- **모델/뷰**: 데이터 저장 모델과 표시 위젯을 분리하는 Qt의 구조.
- **GUI 스레드**: GUI 이벤트 루프와 위젯을 처리하는 주 스레드.

## 원문

- [다중 요소 컨트롤과 레이아웃 (144995803)](https://lvynote.blog.csdn.net/article/details/144995803)
- [Qt 입력 위젯 (144931663)](https://lvynote.blog.csdn.net/article/details/144931663)
- [버튼·레이블·진행 표시 위젯 (144916745)](https://lvynote.blog.csdn.net/article/details/144916745)
