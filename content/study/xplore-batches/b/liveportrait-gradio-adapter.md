---
title: LivePortrait와 Gradio 사이에 입력 어댑터 두기
description: 웹 UI 입력과 모델 추론을 분리하는 어댑터의 책임, 오류 처리, 출력 정규화 흐름을 익힌다.
stage: liveportrait-gradio-adapter
order: 109
kind: 원문 기반 심화 교재
publish: true
source_ids: [154883046]
coverage_status: authored_from_read_bodies
---

# LivePortrait의 Gradio 사용자 인터페이스

원문은 이미지·비디오 입력, 조절 슬라이더, 실행 버튼과 결과 영상 표시를 Gradio로 엮는 UI를 소개한다. 더 중요한 설계 포인트는 UI 코드와 애니메이션 엔진 사이에 파이프라인 어댑터를 둔다는 점이다.

## 1. 어댑터가 맡는 경계 작업

Gradio가 전달한 입력은 파일 경로·임시 파일·옵션 값일 수 있다. 어댑터는 입력 형식을 검사하고 내부 파이프라인이 기대하는 데이터로 변환한 다음, 추론 엔진을 호출한다. 엔진 결과는 웹 UI가 표시할 경로·영상·메타데이터로 정규화한다. 지원하지 않는 입력이나 추론 실패를 사용자에게 이해 가능한 메시지로 바꾸는 것도 경계 계층의 책임이다.

```python
def run_job(image_path, driving_video, strength):
    validate_image(image_path)
    validate_video(driving_video)
    options = normalize_options(strength=strength)
    result = pipeline.animate(image_path, driving_video, options)
    return to_gradio_output(result)
```

이 코드는 설명용 의사 코드이며 LivePortrait의 실제 API 시그니처가 아니다. 프로젝트의 Gradio 버전, 파일 객체 형식, 엔진 입력 계약은 해당 리비전에서 확인해야 한다.

## 2. UI 바깥에서도 테스트할 수 있게 하기

모델 파이프라인을 Gradio 콜백에서 직접 구성하면 UI 테스트와 모델 테스트가 강하게 결합된다. 입력 검증, 경로 변환, 엔진 호출, 결과 변환을 작은 함수로 분리하면 모델 없이도 잘못된 파일·누락된 옵션·오류 응답을 검사할 수 있다. 동물 입력처럼 모드별 입력 종류가 다르면 UI 화면을 복제하기 전에 공통 엔진 인터페이스가 실제로 같은지 확인한다.

### 연습

업로드한 파일 경로는 유효하지만 코덱을 읽을 수 없다. 어느 계층에서 무엇을 기록하고 사용자에게 무엇을 반환해야 할까?

<details><summary>예시 답안</summary>

입력 어댑터나 엔진 경계에서 디코딩 오류를 분류하고, 서버 로그에는 요청 ID·파일 형식·실패 단계를 남긴다. 화면에는 경로 등 민감한 내부 정보를 노출하지 말고 “지원되지 않는 영상 형식”처럼 수정 가능한 안내를 준다. 원본 파일은 필요 이상 보관하지 않는다.

</details>

### 용어

- **어댑터:** 서로 다른 인터페이스 사이에서 입력·출력 형식을 맞추는 계층.
- **파이프라인:** 입력 검증부터 변환·추론·출력까지 연결한 처리 흐름.
- **정규화:** 다양한 형식의 데이터를 내부에서 다루기 쉬운 공통 형태로 바꾸는 과정.

<details><summary>원문 출처</summary>

- [원문 154883046 — LivePortrait Gradio UI 문서](https://lvynote.blog.csdn.net/article/details/154883046)

</details>
