---
title: LVGL 화면의 객체·레이아웃·이벤트·렌더링
description: 객체 트리와 스타일에서 입력 장치 이벤트, 레이아웃 계산, draw task와 flush까지 임베디드 화면의 흐름을 연결한다.
stage: lvgl-ui-events-rendering
order: 126
kind: 원문 기반 심화 교재
publish: true
source_ids: [150714791, 150012972, 150013498, 150010334, 149979501, 149973774]
coverage_status: authored_from_read_bodies
---

# LVGL 화면의 객체·레이아웃·이벤트·렌더링

임베디드 UI는 화면 위젯을 만드는 것으로 끝나지 않는다. 객체를 트리로 묶고 스타일과 레이아웃을 정한 뒤, 터치·버튼 입력을 이벤트로 전달하고, 화면을 그려 디스플레이 드라이버로 내보낸다. 원문 여섯 편은 LVGL의 객체·스타일·Flex/Grid·입력 장치·이벤트·그리기 설정을 다룬다. LVGL은 버전별 API 변화가 있으므로 아래 개념과 코드를 프로젝트가 쓰는 LVGL 버전에서 대조한다.

## 1. 객체 트리와 스타일 상태

LVGL 화면 요소는 `lv_obj`를 바탕으로 한 객체다. 부모 객체가 화면 구조를 형성하고 자식은 부모의 좌표·크기 및 생명주기 맥락을 따른다. 버튼이나 레이블처럼 의미 있는 컴포넌트는 공통 `lv_obj` 기능 위에 입력·표시 역할을 더한다.

스타일을 객체 하나에 직접 붙이면 작은 실습에는 충분하지만, 여러 버튼의 모양이 달라지기 쉽다. 공유 `lv_style`을 만들고 필요한 객체·파트에 적용하면 디자인 토큰을 재사용할 수 있다. 한 객체는 기본 상태와 pressed/checked/disabled 같은 상태를 가질 수 있고, 배경·테두리·텍스트 등 파트별로 규칙이 적용된다.

```c
static lv_style_t action_style;
lv_style_init(&action_style);
lv_style_set_bg_color(&action_style, lv_color_hex(0x2563EB));
lv_style_set_radius(&action_style, 10);

lv_obj_t *button = lv_button_create(parent);
lv_obj_add_style(button, &action_style, LV_PART_MAIN);
```

위 코드의 정확한 함수 이름과 파트 상수는 LVGL 주 버전에 따라 다를 수 있다. 원문의 `lv_conf.h`와 display 설정 설명처럼 구성 옵션, include 경로, 드라이버 초기화도 버전에 결합되어 있다. 이 예는 구조를 보여주는 의사 코드에 가깝고, 현재 프로젝트에서 컴파일 검증 없이 그대로 붙이지 않는다.

## 2. 레이아웃과 입력 장치

Flex는 한 방향 흐름과 공간 분배에 적합하고 Grid는 행·열 배치에 적합하다. 자식의 고정 좌표를 모두 직접 설정하는 대신 레이아웃을 지정하면 화면 크기·문구 변화에 대응하기 쉬워진다.

입력 장치는 터치스크린, 마우스, 키패드, 인코더 등으로 추상화된다. LVGL 입력 드라이버는 장치의 상태를 읽어 포인터 위치, 버튼 상태 또는 회전 입력을 전달한다. 같은 UI를 여러 장치에서 쓰려면 화면 객체가 하드웨어 드라이버를 직접 읽지 않도록 입력 계층을 분리한다.

## 3. 이벤트는 전달 경로를 가진다

버튼 클릭·값 변경 등은 이벤트 콜백으로 알 수 있다. 콜백은 대상 객체, 이벤트 코드, 사용자 데이터와 이벤트별 매개변수를 이용한다. 자식 이벤트가 부모로 올라가는 bubbling과 부모에서 자식으로 전달되는 trickle은 전파 방향이 다르다. 필요한 위젯에서만 전파를 사용하고 콜백에서 객체를 삭제하거나 상태를 재진입시키는 동작은 버전 문서와 수명 규칙을 확인한다.

```c
static void on_button(lv_event_t *event) {
    lv_event_code_t code = lv_event_get_code(event);
    lv_obj_t *target = lv_event_get_target(event);
    if (code == LV_EVENT_CLICKED) {
        /* 클릭을 애플리케이션 명령으로 전달 */
    }
}
```

## 4. 렌더 파이프라인과 디스플레이 버퍼

UI 상태가 바뀌면 LVGL은 다시 그려야 할 영역을 계산하고, 그리기 작업(draw task)을 만든다. draw unit은 사용 가능한 CPU/가속 경로에서 해당 작업을 수행하고, 디스플레이 드라이버의 flush 콜백은 생성한 픽셀 버퍼를 실제 패널 또는 디스플레이 인터페이스로 보낸다. 부분 버퍼와 전체 버퍼는 메모리 사용량과 갱신 전략이 다르다.

문제가 생기면 다음 경계를 차례로 확인한다.

1. 객체 스타일이나 상태가 실제로 바뀌었는가?
2. invalidation/레이아웃 계산이 실행됐는가?
3. draw task가 올바른 영역과 buffer를 가리키는가?
4. flush 콜백의 좌표, stride, 색상 형식이 패널 설정과 일치하는가?
5. flush 완료를 LVGL에 알리는 시점과 DMA 버퍼 수명이 맞는가?

## 5. 미니 실습: 반응형 제어판

화면 루트에 세로 Flex를 설정하고, 상단 상태 영역과 하단 버튼 행을 자식으로 둔다. 버튼 행은 가로 Flex로 구성하고, 각 버튼은 공통 기본 스타일과 pressed 상태 스타일을 사용한다. 버튼 클릭 이벤트는 화면 내부에서 긴 작업을 수행하지 않고 앱 명령 큐에 `PLAY` 같은 명령을 전달한다. 플레이어 상태가 바뀌면 표시 객체를 업데이트하고, LVGL의 정상 렌더·flush 흐름이 화면을 새로 그리도록 둔다.

연습: 화면이 눌린 버튼 색으로 바뀌지만 패널이 갱신되지 않을 때 확인할 두 경계는?

### 정답

우선 스타일 상태와 화면 invalidation을 확인한다. 그다음 draw task와 디스플레이 flush 콜백, DMA 완료 통지를 확인한다. 하드웨어로 보내는 마지막 경계만 고치기 전에 객체 상태와 렌더 요청부터 분리해 확인한다.

## 용어

- **객체 트리**: 부모와 자식 UI 객체의 계층 구조.
- **파트/상태**: 한 위젯 안의 시각 영역과 그 영역의 현재 상호작용 상태.
- **bubbling/trickle**: 이벤트가 부모 방향 또는 자식 방향으로 전달되는 방식.
- **draw task**: 특정 영역을 어떤 방법으로 그릴지 표현한 렌더 작업.
- **flush**: 렌더된 픽셀을 실제 디스플레이 드라이버로 전달하는 단계.

## 원문

- [LVGL 차량 오디오 UI (150714791)](https://lvynote.blog.csdn.net/article/details/150714791)
- [LVGL 이벤트 전달 (150012972)](https://lvynote.blog.csdn.net/article/details/150012972)
- [LVGL draw/renderer (150013498)](https://lvynote.blog.csdn.net/article/details/150013498)
- [Flex·Grid·입력 장치 (150010334)](https://lvynote.blog.csdn.net/article/details/150010334)
- [객체 트리와 스타일 파트/상태 (149979501)](https://lvynote.blog.csdn.net/article/details/149979501)
- [lv_conf.h와 display 설정 (149973774)](https://lvynote.blog.csdn.net/article/details/149973774)
