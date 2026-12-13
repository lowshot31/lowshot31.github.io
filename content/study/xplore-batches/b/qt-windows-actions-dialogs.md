---
title: Qt 창에 메뉴·툴바·대화상자 연결하기
description: QAction을 메뉴와 툴바에서 재사용하고 대화상자 결과를 기존 창의 동작으로 연결한다.
stage: qt-windows-actions-dialogs
order: 123
kind: 원문 기반 심화 교재
publish: true
source_ids: [145148089, 145139780, 145121807]
coverage_status: authored_from_read_bodies
---

# Qt 창에 메뉴·툴바·대화상자 연결하기

데스크톱 앱의 메뉴와 툴바는 서로 다른 모양으로 같은 명령을 제공한다. 명령을 `QAction`으로 표현하면 메뉴 항목, 툴바 버튼, 단축키가 한 동작을 공유한다. `QMainWindow`는 이 명령들을 붙일 메뉴 바·툴바·상태 표시줄·도킹 위젯을 관리하는 창 구조를 제공한다.

## 1. QAction을 한 번 정의하고 재사용하기

```cpp
auto *saveAction = new QAction("저장(&S)", this);
saveAction->setShortcut(QKeySequence::Save);
connect(saveAction, &QAction::triggered,
        this, &MainWindow::saveDocument);

fileMenu->addAction(saveAction);
toolBar->addAction(saveAction);
```

동일 액션을 메뉴와 툴바에 연결하면 단축키, 활성화 여부, 실행 로직이 어긋날 가능성이 줄어든다. `&S` 같은 니모닉 표기는 플랫폼 관례와 번역을 고려해 정한다. 저장 전 확인처럼 사용자 결정을 받아야 하는 동작은 별도의 대화상자로 분리한다.

`QToolBar`는 이동·분리 가능한 창으로 구성할 수 있고 `QDockWidget`은 도킹 가능한 패널에 적합하다. 허용 도킹 방향을 제한하면 작업 영역을 예측하기 쉽다. `QStatusBar`는 짧은 상태 메시지나 고정 상태 위젯을 보여주는 곳이다. 모든 로그나 장문 설명을 상태 표시줄에 밀어 넣지 않는다.

## 2. 대화상자의 반환과 모드

대화상자는 기존 창의 흐름을 잠시 멈추고 사용자의 선택을 받는다. 모달 다이얼로그는 완료될 때까지 부모 창의 상호작용을 막으며, 비모달은 창을 유지한 채 부모와 계속 상호작용할 수 있다. 문서 원문은 `exec()`/`show()` 중심의 오래된 패턴을 예시로 든다. 실제 선택은 현재 Qt 버전과 비동기 흐름을 고려하고, 가능하면 콜백 또는 완료 신호로 결과를 처리한다.

Qt가 제공하는 자주 쓰는 대화상자에는 메시지, 파일 열기/저장, 색상, 글꼴, 간단한 입력 다이얼로그가 있다. 파일 선택기는 파일 경로만 반환한다. 실제 파일 열기·쓰기 실패, 권한 부족, 인코딩, 덮어쓰기 확인은 호출 코드가 책임져야 한다.

```cpp
connect(openAction, &QAction::triggered, this, [this] {
    const QString path = QFileDialog::getOpenFileName(
        this, "문서 열기", {}, "텍스트 (*.txt)");
    if (path.isEmpty()) return;          // 취소

    QFile file(path);
    if (!file.open(QIODevice::ReadOnly | QIODevice::Text)) {
        QMessageBox::warning(this, "열기 실패", file.errorString());
        return;
    }
    editor->setPlainText(QString::fromUtf8(file.readAll()));
});
```

## 3. 연습: 동작 하나를 메뉴와 툴바에 제공하기

메모 앱에 `새 문서`, `열기`, `저장`을 추가한다고 하자. 각 동작마다 QAction을 만들고 단축키와 슬롯을 연결한 뒤, 파일 메뉴와 툴바 양쪽에 같은 QAction을 추가한다. `저장`은 파일 경로를 아직 모르는 새 문서라면 다른 이름으로 저장 대화상자를 열고, 취소되면 문서 상태를 바꾸지 않는다.

### 점검 답

- 명령 실행 로직이 두 군데 복제되지 않았는가?
- 파일 선택 취소를 오류로 처리하지 않았는가?
- 파일 열기/쓰기 실패를 사용자에게 설명하는가?
- 현재 문서 상태와 저장 경로를 함께 갱신하는가?

## 용어

- **QAction**: 사용자가 실행할 수 있는 명령을 나타내는 객체.
- **모달**: 다이얼로그 완료 전까지 부모 창의 입력을 제한하는 방식.
- **QDockWidget**: 메인 창의 가장자리에 붙이거나 분리할 수 있는 패널.
- **니모닉**: 메뉴에서 키보드로 항목을 선택하기 위한 표시 문자.

## 원문

- [QDialog와 내장 대화상자 (145148089)](https://lvynote.blog.csdn.net/article/details/145148089)
- [QMainWindow의 툴바·상태 표시줄·도킹 창 (145139780)](https://lvynote.blog.csdn.net/article/details/145139780)
- [메뉴 바와 QAction (145121807)](https://lvynote.blog.csdn.net/article/details/145121807)
