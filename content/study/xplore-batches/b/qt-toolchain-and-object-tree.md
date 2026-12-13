---
title: "Qt 프로젝트 시작하기: 도구 체인과 객체 트리"
description: Qt Creator 프로젝트의 구성 요소와 QObject 소유권, QWidget 좌표·리소스의 관계를 작은 화면 예제로 연결한다.
stage: qt-toolchain-and-object-tree
order: 121
kind: 원문 기반 심화 교재
publish: true
source_ids: [144857117, 144866081, 144897063, 144908242]
coverage_status: authored_from_read_bodies
---

# Qt 프로젝트 시작하기: 도구 체인과 객체 트리

Qt를 처음 실행할 때 중요한 것은 설치 파일 하나가 아니라 서로 맞는 도구 묶음이다. C++ 컴파일러, Qt SDK(헤더·라이브러리·도구), IDE와 빌드 구성이 한 세트로 맞아야 한다. 원문은 Qt Creator를 중심으로 프로젝트 생성, 위젯 기반 화면, `QObject` 소유권, 창 속성과 리소스 경로를 설명한다. 특정 화면이나 설치 경로는 Qt 버전에 따라 달라지므로 설치 안내는 현재 공식 Qt 문서의 버전별 안내를 확인한다.

## 1. Qt Creator의 Kit는 무엇을 묶나

Qt Creator에서 프로젝트가 빌드되는지 여부는 대체로 세 가지의 조합에 달려 있다.

| 구성 | 책임 | 점검할 것 |
|---|---|---|
| 컴파일러 | C++ 코드를 대상 플랫폼용 바이너리로 변환 | MSVC/MinGW 등 선택한 ABI |
| Qt 버전 | Qt 헤더·라이브러리·도구 제공 | 컴파일러와 아키텍처가 호환되는지 |
| 빌드 설정(Kit) | 컴파일러와 Qt, 디버거를 한 개발 대상으로 연결 | 프로젝트가 실제로 이 Kit를 쓰는지 |

IDE는 편집기일 뿐이다. 에디터에서 코드가 보여도 Kit에 올바른 Qt 라이브러리가 연결되지 않으면 빌드가 되지 않는다. Qt Creator는 CMake나 qmake 프로젝트를 다룰 수 있는데, 새 프로젝트를 만들 때 보이는 선택 항목은 설치된 Qt Creator 버전에 따라 다르다. 오래된 원문의 Qbs 관련 언급도 현재 프로젝트의 기본 선택으로 간주하지 않는다.

위젯 화면은 C++로 직접 만들거나 `.ui` Form을 Designer에서 편집하는 두 방식이 있다. 둘 다 실행 시 위젯 객체 트리를 만든다. Designer는 레이아웃과 초기 속성을 편집하는 도구이며, 이벤트 처리와 도메인 로직은 여전히 코드에서 설계해야 한다.

## 2. 부모 객체와 수명

`QObject` 계열에서 부모를 지정하면 부모가 자식 객체의 수명을 관리한다. 예를 들어 부모 위젯이 파괴되면 그 소유 트리에 들어 있는 자식 위젯도 정리된다. 이 규칙은 자식 포인터를 수동으로 지우는 일을 줄여 주지만, 부모 없이 생성한 객체의 수명까지 자동으로 해결하는 것은 아니다.

```cpp
auto *panel = new QWidget(this);        // this가 소유자
auto *layout = new QVBoxLayout(panel);  // panel에 연결
auto *save = new QPushButton("저장", panel);
layout->addWidget(save);
```

`panel`이 `this`의 자식이면 `this`가 없어질 때 `panel`도 정리된다. 반대로 다음처럼 지역 변수로 부모 위젯을 만들 때는 선언 순서와 객체 소유 관계를 이해해야 한다.

```cpp
QWidget window;
QPushButton button("확인", &window);
```

이 예제에서는 `window`가 `button`의 QObject 부모다. C++의 스택 수명과 QObject 부모 소유권이 함께 작동할 수 있지만, 객체를 부모보다 먼저 선언하거나 부모가 자식보다 먼저 파괴되는 구조를 만들면 이중 해제 위험이 생길 수 있다. 간단한 코드는 부모·자식 선언 순서를 명확히 유지하고, 동적 화면 요소는 부모를 지정해 수명을 한 곳에서 관리한다.

## 3. 좌표와 창 크기

위젯 좌표의 기준은 부모다. 자식 위젯의 `(0, 0)`은 최상위 화면의 왼쪽 위가 아니라 부모 위젯의 콘텐츠 영역에서 시작한다. `geometry()`는 위젯의 위치와 크기이고, 최상위 창에서는 창 프레임이 포함되는 범위와 클라이언트 영역을 혼동하면 안 된다. 운영체제 창 테두리까지 고려할 때는 `frameGeometry()`와 비교한다.

절대 좌표 `setGeometry(x, y, w, h)`는 실습에는 간단하지만 글꼴 배율·번역 길이·창 크기에 취약하다. 실제 화면은 레이아웃에 위젯을 넣고 크기 정책을 지정하는 편이 안전하다. 화면 자원을 `.qrc`에 등록했다면 런타임 경로는 소스 파일 경로가 아니라 리소스 경로(예: `:/icons/save.svg`)다.

## 4. 미니 실습: 소유 트리가 있는 창

```cpp
#include <QApplication>
#include <QLabel>
#include <QPushButton>
#include <QVBoxLayout>
#include <QWidget>

int main(int argc, char **argv) {
    QApplication app(argc, argv);
    QWidget window;
    auto *layout = new QVBoxLayout(&window);
    auto *label = new QLabel("준비됨", &window);
    auto *button = new QPushButton("완료", &window);
    layout->addWidget(label);
    layout->addWidget(button);
    window.setWindowTitle("소유 트리 실습");
    window.show();
    return app.exec();
}
```

`QApplication`은 GUI 애플리케이션과 이벤트 루프의 기반이다. `window`는 자동 변수이고, 레이아웃과 자식 위젯은 `window`를 부모로 가진다. 이처럼 소유 관계를 눈에 보이게 작성하면 화면이 닫힐 때 객체가 어떻게 정리되는지 따라가기 쉽다.

## 연습

1. 컴파일러는 정상인데 `QWidget` 헤더를 찾지 못한다. 우선 무엇을 점검해야 할까?
2. 위 예제에서 버튼을 만들 때 부모를 지정하지 않으면 어떤 수명 문제가 생길 수 있을까?
3. 부모 위젯 안에서 자식 위젯 좌표 `(0,0)`은 어디를 기준으로 하는가?

### 정답

1. 선택한 Kit의 Qt 버전과 빌드 설정, 해당 모듈의 개발 파일을 점검한다.
2. 부모가 버튼을 관리하지 않으므로 버튼의 소유자를 명확히 정하지 않으면 누수나 잘못된 수명 관리가 발생할 수 있다.
3. 부모 위젯의 콘텐츠 좌표계다.

## 용어

- **Kit**: 컴파일러·Qt 버전·디버거 등을 묶은 빌드 대상 설정.
- **QObject 트리**: 부모가 자식의 수명을 관리하는 객체 관계.
- **Form (`.ui`)**: Designer에서 위젯 구성과 레이아웃을 편집하는 UI 파일.
- **리소스 경로**: `.qrc`에 등록된 앱 내 자원을 가리키는 `:/...` 경로.

## 원문

- [Qt 소개와 SDK 설정 (144857117)](https://lvynote.blog.csdn.net/article/details/144857117)
- [Qt Creator·객체 트리·레이아웃 (144866081)](https://lvynote.blog.csdn.net/article/details/144866081)
- [QWidget 속성과 객체 트리 (144897063)](https://lvynote.blog.csdn.net/article/details/144897063)
- [QWidget 창 속성·리소스·QSS (144908242)](https://lvynote.blog.csdn.net/article/details/144908242)
