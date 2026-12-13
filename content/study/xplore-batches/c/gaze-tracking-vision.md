---
title: "OpenCV·Dlib 시선 추적: 프레임 처리와 결과의 한계"
description: "카메라 프레임에서 얼굴·눈 특징을 계산하고, 시선 결과를 표시할 때 동의·오차·저장 정책을 함께 설계한다."
stage: gaze-tracking-vision
order: 101
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["153070108", "153071134", "153071991"]
---

# OpenCV·Dlib 시선 추적: 프레임 처리와 결과의 한계

GazeTracking 원문은 OpenCV로 카메라 프레임을 읽고, Dlib으로 얼굴·눈 특징을 찾고, 눈 영역의 동공 위치를 계산한 뒤 좌/중/우 방향이나 비율을 표시하는 학습 흐름을 보여준다. 시선 값은 카메라·조명·안경·얼굴 자세에 따라 흔들리는 추정치이며 개인의 의도나 주의력을 확정적으로 판정하지 않는다.

## 학습 목표

- 카메라 캡처부터 결과 표시까지의 단계를 구분한다.
- 매 프레임 분석 뒤 계산된 값을 조회하는 흐름을 이해한다.
- 시선 비율과 좌표가 실측 ground truth가 아님을 설명한다.
- 사람 영상 데이터의 동의와 최소 보관 원칙을 적용한다.

## 1. 프레임 처리 파이프라인

카메라에서 프레임을 읽은 뒤 분석 객체에 새 프레임을 전달한다. `refresh(frame)`는 얼굴/랜드마크를 검출하고 눈 영역을 분리해 동공을 추정한다. 이후 `is_left()`, `pupil_left_coords()`, `horizontal_ratio()` 같은 메서드가 그 프레임에서 계산된 결과를 돌려준다. `annotated_frame()`은 결과를 원본 프레임에 시각화한다.

```python
import cv2
from gaze_tracking import GazeTracking

gaze = GazeTracking()
cap = cv2.VideoCapture(0)
try:
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        gaze.refresh(frame)
        view = gaze.annotated_frame()
        label = "No estimate"
        if gaze.is_left(): label = "Left"
        elif gaze.is_right(): label = "Right"
        elif gaze.is_center(): label = "Center"
        cv2.putText(view, label, (20, 35), cv2.FONT_HERSHEY_SIMPLEX, 0.8,
                    (0, 255, 0), 2)
        cv2.imshow("Local gaze demo", view)
        if cv2.waitKey(1) == 27:
            break
finally:
    cap.release()
    cv2.destroyAllWindows()
```

실행 전 카메라 권한과 사용자 동의를 확인하고, 카메라 표시등/녹화 여부를 명확히 알린다. 데모는 로컬에서 처리하고 기본적으로 프레임·좌표를 저장하지 않는다. 예시 코드도 `VideoCapture.read()` 실패와 no-face 상태를 처리해야 한다.

## 2. 좌표와 비율의 의미

좌표는 해당 이미지 프레임 안의 픽셀 위치다. 수평·수직 비율은 눈 영역 내 위치를 0~1 범위로 정규화해 비교하기 쉽게 한다. 원문의 방향 표기는 특정 라이브러리 좌표계에 따르므로 실제 화면 방향과 혼동하지 않도록 테스트한다. 값이 `None`이면 감지가 실패했거나 사용할 수 없는 상태일 수 있다.

시선 추정은 화면에서 어떤 좌표를 보고 있는지 정확한 calibration 없이 결정하지 않는다. 다양한 얼굴, 조명, 카메라 각도에서 오차를 평가하고, 부정확한 구간을 “모름” 상태로 표시한다. 시선 결과를 감시·채용·건강 판단처럼 중대한 의사결정에 쓰지 않는다.

## 실습과 답

한 프레임에서 오른쪽 시선 결과가 나왔는데 다음 프레임은 얼굴이 미검출됐다. UI와 저장 데이터는 어떻게 처리할까?

**답 예시:** 이전의 오른쪽 상태를 계속 사실처럼 보이지 말고 “감지 불가/신뢰도 낮음”으로 갱신한다. 시계열이 필요하다면 사전 동의 후 필요한 최소 데이터만 일시 처리·저장하고 보유 기간과 삭제 기능을 제공한다.

## 용어

- **landmark**: 얼굴·눈 위치를 나타내는 검출 지점.
- **frame**: 비디오 스트림의 한 장 이미지.
- **annotated frame**: 검출 결과를 덧그린 시각화 이미지.
- **calibration**: 측정 좌표와 실제 화면/환경 위치를 대응시키는 보정.
- **미검출 상태**: 충분한 신뢰도로 결과를 내기 어려운 상태.

## 원문에서 확인한 범위

- [OpenCV 카메라 캡처와 표시](https://lvynote.blog.csdn.net/article/details/153070108)
- [Dlib 얼굴·눈 탐지와 시선 핵심 로직](https://lvynote.blog.csdn.net/article/details/153071134)
- [동공 좌표·시선 비율 데이터 조회](https://lvynote.blog.csdn.net/article/details/153071991)
