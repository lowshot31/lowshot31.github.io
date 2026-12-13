---
title: "Manim 장면부터 렌더링까지: Mobject·Animation·Camera·Shader"
description: 수학 애니메이션의 장면 그래프, 객체, 상태 전이, 카메라, 프레임 갱신과 GPU 렌더링을 원문 시리즈 기반으로 공부한다.
stage: manim-rendering
order: 31
kind: 원문 기반 실습 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, manim, animation, rendering, shader, python]
source_ids: [155139422, 155139495, 155139528, 155139602]
coverage_status: complete
sources-read: [155139422, 155139495, 155139528, 155139602]
---

# Manim 장면부터 렌더링까지: Mobject·Animation·Camera·Shader

## 학습 목표

수학 애니메이션을 코드로 만든다고 할 때, 그림 객체를 만들기만 하면 영상이 완성되는 것은 아니다. 무엇을 화면에 올릴지 정하는 장면, 시간에 따른 객체 상태 변화, 카메라가 볼 영역, 프레임을 갱신하고 출력하는 렌더 과정이 연결되어야 한다. 이 장에서는 실제로 읽은 네 편의 Manim 소개글을 바탕으로 이 구성요소를 설명하고, 짧은 장면을 설계한다.

**선행 지식:** Python 클래스/함수, 좌표와 벡터, 프레임이 시간에 따라 바뀌는 애니메이션의 기본 개념.

### 먼저 확인할 버전 경계

네 글은 `from manimlib import *`, `manimgl` 명령, `manimlib` 패키지 경로를 사용하는 예를 보여준다. 따라서 모든 예시를 현재 설치된 Manim 패키지에 그대로 복사해 실행할 수 있다고 보장하지 않는다. 현재 쓰는 배포판/버전(예: manimlib 계열인지 다른 Manim 배포판인지), 설치 가이드와 CLI 도움말에 맞춰 import·명령·클래스 이름을 조정한다. 이 교재는 개념을 이어 주며, 네 글 속 코드를 최신 API로 검증했다고 주장하지 않는다. [155139422](https://lvynote.blog.csdn.net/article/details/155139422), [155139495](https://lvynote.blog.csdn.net/article/details/155139495), [155139528](https://lvynote.blog.csdn.net/article/details/155139528), [155139602](https://lvynote.blog.csdn.net/article/details/155139602)

## 1. Mobject는 화면에 그릴 대상을 표현한다

원문은 `Mobject`를 Mathematical Object의 약어로 설명하고, 원·사각형·텍스트·그래프 같은 화면 요소의 기반 객체라고 소개한다. 위치/기하 데이터와 색·투명도 등 시각 상태를 보유하고, 이동·회전·확대·그룹화·업데이트의 대상이 된다. 원문의 비유로는 Mobject가 무대 위의 배우나 소품에 해당한다. [155139495](https://lvynote.blog.csdn.net/article/details/155139495)

간단히 코드를 읽어보자.

```python
# 개념 예시: 구체 import와 매개변수는 사용 중인 Manim 버전 확인 필요
circle = Circle()
circle.set_color(BLUE)
circle.set_fill(BLUE, opacity=0.5)
circle.set_stroke(BLUE_E, width=4)
```

`Circle` 같은 구체 클래스는 점/곡선 표현을 만들고, 색상·채움·외곽선을 바꿀 수 있는 객체를 제공한다. 원문은 Mobject/VMobject의 데이터 구조와 상속 관계를 단순화해 설명한다. 그 내부 numpy 필드 목록과 실제 상속 관계는 Manim 버전에 따라 달라질 수 있으므로, 내부 메모리 구조를 이 요약만으로 구현 세부처럼 암기하지 않는다. [155139495](https://lvynote.blog.csdn.net/article/details/155139495)

여러 객체를 그룹으로 묶으면 공통 배치나 변환을 적용하기 편하다. 텍스트·도형·축·점 등을 하나의 그림 구성 요소처럼 다룰 수 있다. 원문 Quick Start 예는 도형을 만들고 색과 stroke를 설정하는 기본 동작을 보여준다. [155139422](https://lvynote.blog.csdn.net/article/details/155139422)

## 2. Scene은 객체를 배치하고 시간을 편집하는 무대다

Mobject를 생성해도 장면에 넣지 않으면 렌더링 결과에 나타나지 않는다. 원문은 `Scene`을 화면 요소와 시간 흐름을 관리하는 무대로 설명한다. `construct()` 안에서 객체 생성, 추가/제거, 애니메이션 호출, 대기를 순서대로 작성한다. [155139495](https://lvynote.blog.csdn.net/article/details/155139495)

```python
from manimlib import BLUE, Circle, Scene, ShowCreation


class BlueCircle(Scene):
    def construct(self):
        circle = Circle(color=BLUE)
        self.play(ShowCreation(circle))
        self.wait(1.5)
```

ManimGL의 `ShowCreation`은 도형의 윤곽을 그리는 과정을 애니메이션으로 재생한다. [ManimGL 빠른 시작](https://3b1b.github.io/manim/getting_started/quickstart.html#add-animations)

- `add(obj)`: 장면의 상태에 객체를 추가한다.
- `remove(obj)`: 장면의 객체를 제거한다.
- `play(animation)`: 시간에 걸친 상태 변화를 진행한다.
- `wait(seconds)`: 장면을 정지하거나 업데이트를 유지한 채 시간을 보낸다.

원문은 `construct()`를 렌더 과정이 찾는 장면 정의로 설명한다. 프레임 보간, 파일 작성기, 카메라 캡처 내부 구현의 세부는 이해를 돕는 축약 코드이므로 라이브러리 구현의 정확한 호출 순서라고 단정하지 않는다. [155139495](https://lvynote.blog.csdn.net/article/details/155139495)

## 3. Animation은 시작 상태에서 목표 상태까지의 변화를 만든다

애니메이션은 Mobject의 외형을 한 번에 바꾸는 대신 일정 시간 동안 상태를 보간한다. 원문은 대상 객체, 목표 상태, `run_time`, `rate_func`를 주요 구성으로 설명한다. 예를 들어 원을 왼쪽에서 오른쪽으로 옮기거나 사각형을 원으로 변환할 수 있다. [155139422](https://lvynote.blog.csdn.net/article/details/155139422), [155139528](https://lvynote.blog.csdn.net/article/details/155139528)

```python
# 교육용 장면 흐름: 함수/클래스 이름은 Manim 배포판별로 확인
class ShapeTransition(Scene):
    def construct(self):
        square = Square()
        circle = Circle()

        self.play(ShowCreation(square))
        self.wait(0.5)
        self.play(ReplacementTransform(square, circle), run_time=2)
        self.wait(1)
```

원문 예시에서 `ShowCreation`, `ReplacementTransform`, `ApplyMethod`, `FadeIn`, `rate_func` 등을 사용한다. 이 중 이름과 호출 방식은 버전별로 차이가 날 수 있다. 먼저 정지 이미지/도형이 표시되는지 확인하고, 그 다음 단일 애니메이션을 추가하면 오류 원인을 좁히기 쉽다. [155139422](https://lvynote.blog.csdn.net/article/details/155139422), [155139528](https://lvynote.blog.csdn.net/article/details/155139528)

### Rate function과 시간

`run_time`은 변화가 진행되는 시간을, rate function은 진행률이 시간에 따라 어떻게 달라지는지를 표현한다. linear는 일정한 속도의 진행을, easing 계열은 시작/끝의 속도 변화나 탄성 효과를 만들 수 있다. 단, rate function은 장면의 “물리 시뮬레이션” 그 자체가 아니다. 키프레임 사이의 보간 비율을 조절하는 표현 도구다. 원문은 `ease_out_bounce`를 사용한 이동 예를 포함한다. [155139528](https://lvynote.blog.csdn.net/article/details/155139528)

```text
정규화된 시간 α: 0.0 ────────────────────── 1.0
linear 진행률:    0.0 ────────────────────── 1.0
ease-in-out 예시: 느리게 시작 → 빠르게 → 느리게 도착
```

## 4. Config는 프로젝트 전반의 렌더 스타일을 모은다

원문은 카메라 배경색, 해상도, 기본 stroke/fill, 출력 위치 등 반복 설정을 YAML 파일이나 명령행 옵션으로 관리하는 구성을 설명한다. 프로젝트 설정이 기본값을 덮고, CLI 옵션이 임시로 마지막 조정을 한다는 구조가 소개된다. [155139528](https://lvynote.blog.csdn.net/article/details/155139528)

```yaml
# 설명용 YAML: 정확한 key는 설치 버전의 config 스키마 확인
camera:
  background_color: "#101522"

file_writer:
  output_directory: "./renders"
```

원문은 `custom_config.yml`, `manimlib/default_config.yml`과 `manimgl` 옵션을 예로 들고 “기본 설정 파일을 직접 수정하지 말라”고 권한다. config key, 우선순위, `-c` 옵션의 의미는 배포판에 종속된다. 설정이 적용되지 않으면 기본 파일의 경로부터 복사하지 말고, 설치된 CLI 도움말과 현재 프로젝트의 config 로딩 경로를 점검한다. [155139528](https://lvynote.blog.csdn.net/article/details/155139528)

## 5. 카메라 프레임의 위치와 크기로 보이는 영역을 정한다

Mobject와 Scene이 무엇을 보여줄지 정한다면 카메라는 어느 위치와 크기로 볼지를 정한다. 원문은 `self.camera`와 `self.camera.frame`을 구분하고, frame을 이동·확대·회전해 장면의 초점을 옮기는 예를 보여준다. 원을 확대해 보여주다가 사각형 쪽으로 시선을 옮기거나 3D view를 바꾸는 방식이다. [155139602](https://lvynote.blog.csdn.net/article/details/155139602)

```python
# 설명용 흐름: frame API는 Manim 버전 확인
self.play(
    self.camera.frame.animate
        .move_to(circle)
        .set_height(3)
)
```

기본 2D 시점에서 `move_to(circle)`은 카메라 프레임의 중심을 원에 맞춰 화면 가운데에 원을 놓는다. `set_height(3)`은 프레임에 담기는 세로 범위를 장면 좌표 3단위로 정한다. 원래 프레임 높이가 3보다 컸다면 같은 원이 화면에서 더 크게 보인다. 두 호출 모두 원 자체의 좌표와 크기를 유지한다. 원문은 이 외에 `shift`와 `reorient`도 소개한다. [155139602](https://lvynote.blog.csdn.net/article/details/155139602), [ManimGL 카메라 프레임 구현](https://github.com/3b1b/manim/blob/master/manimlib/camera/camera_frame.py)

## 6. 프레임 loop와 updater는 시간에 따른 상태를 갱신한다

원문은 실시간 미리보기 흐름을 대략 상태 업데이트 → 카메라/렌더 → 키보드·마우스 이벤트 처리로 설명한다. updater는 프레임 간 `dt`를 받아 객체를 갱신하는 callback 예로 나온다. 초침이나 움직이는 점을 시간에 맞춰 바꾸는 데 사용할 수 있다. [155139602](https://lvynote.blog.csdn.net/article/details/155139602)

```python
from manimlib import ORIGIN, TAU, UP, Line, Scene


class ClockHand(Scene):
    def construct(self):
        clock_center = ORIGIN
        hand = Line(clock_center, clock_center + UP)

        def update_hand(hand, dt):
            hand.rotate(-dt * TAU / 60, about_point=clock_center)

        hand.add_updater(update_hand)
        self.add(hand)
        self.wait(15)
```

이 장면을 `clock_hand.py`로 저장한 뒤 `manimgl clock_hand.py ClockHand -w`를 실행하면 선택한 장면을 영상 파일로 저장한다. [ManimGL 명령줄 옵션](https://3b1b.github.io/manim/getting_started/configuration.html)

기본 2D 시점에서 음의 각도는 초침을 시계 방향으로 돌린다. 초침이 12시에서 시작해 15초 뒤 3시를 가리키면 방향과 속도가 맞다. `about_point`는 초침이 회전할 시계 중심이다. 원문은 키 입력으로 정지하는 상호작용 예도 소개한다. 키 이벤트와 프레임 시간 계산 방식은 설치 버전과 실행 모드에 맞춰 확인한다. 무거운 계산을 모든 프레임마다 반복하면 미리보기가 끊길 수 있으므로 갱신 비용도 작게 유지한다. [155139602](https://lvynote.blog.csdn.net/article/details/155139602), [ManimGL의 객체 회전 구현](https://github.com/3b1b/manim/blob/master/manimlib/mobject/mobject.py)

## 7. ShaderWrapper는 그래픽 데이터를 GPU draw로 묶는다

원문은 ShaderWrapper를 Mobject의 기하·색상 데이터를 GPU 프로그램이 읽을 구조로 구성하고 셰이더 프로그램, 정점 배열, 텍스처를 관리하는 계층으로 설명한다. 정점 셰이더는 정점을 클립 공간으로 변환한다. 프래그먼트 셰이더가 계산한 색은 깊이 검사와 색 혼합 등을 거쳐 최종 픽셀 색에 반영될 수 있다. 비슷한 렌더 속성의 도형을 묶어 그리기 요청 수를 줄이는 배치 처리도 최적화 방법이다. [155139602](https://lvynote.blog.csdn.net/article/details/155139602)

```glsl
// 아주 축약한 개념 코드
void main() {
    gl_Position = camera_matrix * point_position;
}
```

실제 vertex attribute layout, uniform, 버퍼 수명, 셰이더 문법/버전은 Manim 렌더 백엔드와 OpenGL 버전에 따라 다르다. 원문 속 `ShaderWrapper` 클래스 스니펫은 데이터 흐름을 설명하는 축약 예로만 본다. GPU 렌더 최적화는 시각 출력이 정확한지 확인한 후 profile로 병목을 찾고 수행한다. [155139602](https://lvynote.blog.csdn.net/article/details/155139602)

## 8. 한 장면을 설계하는 순서

수학 개념 애니메이션을 만들 때는 아래 순서로 가면 수정하기 쉽다.

1. **핵심 메시지 한 문장:** 예를 들어 “정사각형의 변환을 복소수 제곱으로 시각화한다.”
2. **정적 객체:** 축, 점, shape와 설명 text를 만든다.
3. **초기 배치:** 객체가 화면에 들어오는지 카메라 frame을 확인한다.
4. **시간 흐름:** 장면을 어떤 순서로 등장/이동/변환할지 `play`로 구성한다.
5. **카메라:** 필요한 경우 초점과 scale을 애니메이션한다.
6. **텍스트·수식:** 가독성, 폰트, 식 변환과 한 화면 정보량을 검수한다.
7. **렌더와 검수:** 낮은 해상도/짧은 영상으로 먼저 렌더하고, 최종 출력 설정을 올린다.

원문 Quick Start는 square에서 circle로 변환, 텍스트/수식, updater, 좌표계, 3D surface와 행렬 변환 예제를 보여준다. 이 예시를 하나의 장면으로 조립할 때는 화면에서 한 번에 읽히는 정보량을 제한해야 한다. [155139422](https://lvynote.blog.csdn.net/article/details/155139422)

## 실습에서 사각형을 원으로 바꾸고 카메라로 확대하기

### 과제

화면 왼쪽에 원, 오른쪽에 사각형을 배치하고 다음 sequence의 장면을 설계한다.

- 사각형이 먼저 등장
- 사각형에서 원으로 변형
- 카메라가 원을 확대해 보여줌
- 전체 장면으로 돌아와 종료

### 체크 기준

- `construct`에 단계가 읽기 쉬운 순서로 있다.
- 객체 변환과 카메라 변환을 구별했다.
- 각 애니메이션의 run time과 대기 구간이 의도에 맞다.
- 축소된 preview에서 객체가 프레임 밖으로 잘리지 않는다.
- 사용 중인 버전의 CLI와 animation 이름에 맞춰 실행한다.

### 확인 문제

1. 화면에 도형을 만들었는데 출력되지 않을 때 확인할 두 가지는?
2. `self.play`와 `self.add`의 차이는?
3. 카메라 frame을 이동하면 객체의 좌표도 바뀌는가?
4. GPU 셰이더는 Scene/Animation과 어떤 책임이 다른가?

**답:** (1) Scene에 추가/재생했는지, render할 Scene/CLI를 선택했는지 확인한다. (2) `add`는 장면에 상태를 추가하고, `play`는 시간에 따른 애니메이션을 실행한다. (3) 보통 카메라의 view만 바뀌고 객체 자체의 좌표는 바뀌지 않는다. (4) Scene/Animation은 장면과 시간 변화를 정의하고, shader는 기하·색상 데이터를 GPU에서 어떻게 그릴지 처리한다. [155139422], [155139495], [155139528], [155139602]

## 용어집

| 용어 | 뜻 |
| --- | --- |
| Mobject | 장면에 표시되고 변환/애니메이션될 수 있는 수학 시각 객체 |
| VMobject | 벡터 곡선 기반의 시각 객체를 다루는 Manim 계열 개념 |
| Scene | 객체와 애니메이션의 순서를 구성하는 장면 |
| Animation | 객체의 상태를 일정 시간에 걸쳐 변화시키는 명령 |
| rate function | 정규화된 시간과 진행률의 대응 함수 |
| updater | 시간 간격/상태 변화에 따라 객체를 갱신하는 함수 |
| camera frame | 카메라가 바라보는 영역·크기·방향을 나타내는 프레임 객체 |
| shader | GPU에서 정점 처리와 픽셀 색 계산을 수행하는 프로그램 |
| frame loop | 상태 갱신, 렌더, 입력 이벤트가 반복되는 실행 흐름 |

## 원문 출처와 저작권

네 편의 CSDN 렌더링 본문을 전체 확인해 학습 흐름으로 재구성했다. 코드 예시는 개념 설명용으로 일부 새로 작성했으며, source의 버전별 API 코드를 실행 검증한 것이 아니다.

| ID | 읽은 범위 | URL |
| --- | --- | --- |
| 155139422 | Quick Start, 도형/변환, 텍스트·수식·updater·좌표계·3D 예제 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/155139422) |
| 155139495 | Mobject/VMobject 개념, Scene와 `construct` | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/155139495) |
| 155139528 | Animation, rate function, Config 시스템 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/155139528) |
| 155139602 | 카메라, 프레임 loop, updater, ShaderWrapper | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/155139602) |

원문 저자의 CSDN 표시 이름은 `lvy-`다. 각 원문 페이지는 저작자표시-동일조건변경허락 4.0을 표시한다. 이 노트는 네 편의 내용을 한국어로 요약·재구성하고 실습을 덧붙였다. [저자의 CSDN 프로필](https://blog.csdn.net/2301_80171004), [CC BY-SA 4.0 이용 조건](https://creativecommons.org/licenses/by-sa/4.0/deed.ko)
