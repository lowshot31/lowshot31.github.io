---
title: QPainter와 QSS로 Qt 화면을 그리는 두 계층
description: 직접 그리는 콘텐츠와 위젯 스타일을 구분하고, QSS 선택자·박스 모델·페인팅 상태를 이해한다.
stage: qt-painting-and-qss
order: 125
kind: 원문 기반 심화 교재
publish: true
source_ids: [145282615, 145211023, 145183796]
coverage_status: authored_from_read_bodies
---

# QPainter와 QSS로 Qt 화면을 그리는 두 계층

Qt Widgets의 모양을 바꾸는 방법은 크게 두 층이다. QSS는 버튼·입력창 같은 위젯의 속성을 선택자와 상태 규칙으로 꾸민다. `QPainter`는 차트·도형·사용자 정의 위젯처럼 직접 그려야 하는 콘텐츠를 그린다. 모든 화면을 QSS로 해결하거나, 기본 위젯까지 수동으로 다시 그리면 유지 보수가 어려워진다.

## 1. QSS 선택자와 우선순위

QSS는 CSS와 닮았지만 웹 CSS와 완전히 같은 사양은 아니다. 원문은 타입 선택자, 객체 이름(`#id`와 비슷한 `objectName`), 자손·자식 관계, 그룹 선택, 속성 선택자, 하위 컨트롤, 가상 상태 선택을 설명한다.

```css
QPushButton {
    padding: 8px 12px;
    border: 1px solid #c7cbd1;
    border-radius: 8px;
}

QPushButton:hover { background: #edf3ff; }
QPushButton:disabled { color: #858b95; }
QLineEdit#searchField { background: #f7f8fa; }
```

규칙이 겹치면 적용 범위와 선택자 우선순위 때문에 결과가 달라질 수 있다. 앱 전체 스타일, 부모 위젯 스타일, 개별 위젯 속성을 섞을 때는 작은 화면으로 검증한다. 하위 컨트롤이나 pseudo-state는 웹 브라우저의 선택자를 그대로 기대하지 말고 현재 Qt QSS 문서에서 지원 범위를 확인한다.

박스 모델의 패딩은 테두리 안 콘텐츠와 테두리 사이 공간이고, margin은 위젯 박스 바깥의 간격이다. 색상·테두리·그라데이션을 주기 전에 기본 간격과 포커스 상태가 명확한지 확인한다. 스타일은 포커스 표시와 읽기 쉬운 대비까지 책임져야 한다.

## 2. QPainter의 수명과 좌표

사용자 정의 위젯에서 그릴 때는 `paintEvent`에서 `QPainter`를 만들고 그 함수가 끝나기 전에 그리기를 완료한다. 페인터의 상태를 바꾸고 여러 도형을 그리면 `save()`/`restore()`로 상태를 격리한다. 펜은 선의 색·두께·스타일, 브러시는 도형 내부 채움, 페인터 변환은 좌표·크기·회전을 담당한다.

```cpp
void Badge::paintEvent(QPaintEvent *) {
    QPainter painter(this);
    painter.setRenderHint(QPainter::Antialiasing);
    painter.save();
    painter.setPen(QPen(QColor("#64748b"), 1.5));
    painter.setBrush(QColor("#e8f0ff"));
    painter.drawRoundedRect(rect().adjusted(1, 1, -1, -1), 10, 10);
    painter.restore();
}
```

화면을 새로 그려야 할 때는 `update()`로 다시 그리도록 요청하고, 페인팅 이벤트 밖에서 위젯 픽셀을 직접 수정하지 않는다. `QImage`는 픽셀을 직접 읽고 쓰거나 스레드 간 이미지 처리에 유용하고, `QPixmap`은 화면 표시 자원에 적합하다. 정확한 선택은 배포 플랫폼과 현재 Qt 버전 문서를 확인한다.

## 3. 미니 실습과 확인

실습으로 버튼의 기본·hover·disabled 세 상태를 QSS로 정리하고, 별도의 배지 위젯은 QPainter로 둥근 배경과 텍스트를 그린다. QSS가 콘텐츠 그리기를 대신하는지, 페인터가 위젯 상태를 대신 구현하는지 경계를 점검한다.

1. 버튼에 마우스 포인터가 올라왔을 때 바뀌는 스타일은 어떤 상태 선택자로 표현하는가?
2. 도형 내부 색과 외곽선 속성을 각각 제어하는 객체는?
3. 다른 위젯의 색상 상태를 바꾸고 싶을 때 QPainter부터 도입해야 하는가?

### 정답

1. `:hover` 상태 규칙.
2. `QBrush`가 내부를 채우고 `QPen`이 윤곽선을 그린다.
3. 보통 아니다. QSS로 표현할 수 있는 위젯 속성부터 적용한다.

## 용어

- **QSS**: Qt Widgets의 스타일시트 언어.
- **선택자**: 어떤 위젯에 스타일 규칙을 적용할지 지정하는 패턴.
- **QPainter**: 선·도형·텍스트·이미지를 그리는 Qt 페인터.
- **페인팅 이벤트**: 위젯이 다시 그려져야 할 때 Qt가 호출하는 처리 지점.

## 원문

- [QPainter·QPen·QPixmap (145282615)](https://lvynote.blog.csdn.net/article/details/145282615)
- [QSS 박스 모델과 로그인 폼 (145211023)](https://lvynote.blog.csdn.net/article/details/145211023)
- [QSS 선택자와 Qt Designer (145183796)](https://lvynote.blog.csdn.net/article/details/145183796)
