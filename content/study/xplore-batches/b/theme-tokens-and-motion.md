---
title: CSS 변수로 테마를 설계하고 모션을 접근 가능하게 만들기
description: HEX/RGB 변환, 런타임 CSS 변수, 모바일 내비게이션과 스크롤 이동을 설명하고 레거시 테마 변경의 위험도 살핀다.
stage: theme-tokens-and-motion
order: 114
kind: 원문 기반 심화 교재
publish: true
source_ids: [150452136, 150451968, 149301415]
coverage_status: authored_from_read_bodies
---

# CSS 변수로 테마와 모션 다루기

세 원문을 묶었다. 앞의 두 글은 테마 색상 도구와 반응형 메뉴·스크롤을 설명하고, 세 번째 글은 오래된 프런트엔드에 다크 모드를 넣을 때 상태가 여러 곳에 흩어져 생기는 문제와 마이크로태스크 관찰을 적은 짧은 노트다. 마지막 글은 완성된 테마 구현 안내가 아니므로 아래 교재는 실제 기술 조각과 보강 설계를 구분한다.

## 1. 색을 토큰으로 표현하기

CSS 사용자 정의 속성에 색의 기초 값을 두면 여러 컴포넌트가 같은 토큰을 공유한다. 원문은 RGB 채널 세 개를 CSS 변수로 분리해 `rgb(var(--themeColor))` 형태로 사용하고, JS `setProperty`로 런타임 변경하는 예를 보여 준다.

```css
:root { --theme-color: 29, 161, 242; }
.button { background: rgb(var(--theme-color)); }
```

6자리 HEX `#1DA1F2`의 각 두 글자를 16진수로 바꾸면 `29, 161, 242`가 된다. 원문 도구 함수는 기본적인 6자리 값을 대상으로 하므로 `#abc`, 8자리 알파 값, 공백·잘못된 문자를 자동 지원한다고 가정하지 않는다.

## 2. 테마 상태를 한 군데서 결정하기

레거시 화면은 각 컴포넌트가 제각각 색을 하드코딩했거나 여러 스크립트가 상태를 바꿀 수 있다. 루트 요소의 `data-theme` 또는 클래스 하나를 진실의 원천으로 두고 색상 토큰을 전환하면 화면 전체 상태를 추적하기 쉬워진다. 저장된 사용자 선택, 시스템 테마 초기값, 탭 간 변경, 페이지 로드 시 깜빡임을 각각 고려한다.

원문은 메뉴 링크에 opacity/translate와 transition delay를 붙이고, 햄버거 메뉴가 닫힌 뒤 일정 시간 후 스크롤을 이동하는 방식을 보여 준다. 고정된 `setTimeout(1300)`에 동작을 맞추면 CSS 지속 시간이 바뀔 때 어긋난다. 메뉴 전환 종료 이벤트나 즉시 가능한 `scrollIntoView`를 사용하고 포커스를 관리한다. `aria-expanded`와 `prefers-reduced-motion`도 함께 지원한다. 이는 원문의 코드에 추가한 접근성·견고성 권장사항이다.

마이크로태스크는 현재 동기 작업이 끝난 뒤 다음 일반 타이머 콜백보다 먼저 처리되는 경우가 일반적이다. 하지만 무한히 microtask를 예약하면 렌더링과 다음 task가 굶을 수 있다. “항상 마이크로태스크가 더 좋다”는 결론은 아니다.

### 연습

HEX `#0A7F10`을 RGB로 바꾸고, 이를 CSS 변수로 표시하라.

<details><summary>정답</summary>

`0A`는 10, `7F`는 127, `10`은 16이므로 `10, 127, 16`이다. `:root { --theme-color: 10, 127, 16; }` 및 `color: rgb(var(--theme-color));`로 사용할 수 있다.

</details>

### 용어

- **디자인 토큰:** 색·간격·글자 크기 등 여러 화면이 공유하는 의미 있는 값.
- **CSS 변수:** `--name` 형태로 선언하고 `var()`로 사용하는 사용자 정의 속성.
- **마이크로태스크:** 현재 JavaScript task 뒤, 렌더/다음 task 전후의 이벤트 루프 처리 단계에 예약되는 작업.
- **reduced motion:** 사용자가 운영체제에서 움직임 감소를 요청한 설정.

<details><summary>원문 출처</summary>

- [원문 150451968 — HEX/RGB와 동적 테마 도구](https://lvynote.blog.csdn.net/article/details/150451968)
- [원문 150452136 — CSS 변수·햄버거 메뉴·부드러운 스크롤](https://lvynote.blog.csdn.net/article/details/150452136)
- [원문 149301415 — 레거시 프런트엔드 다크 모드 고민](https://lvynote.blog.csdn.net/article/details/149301415)

</details>
