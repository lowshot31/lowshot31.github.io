---
title: "pyvips의 지연 실행 이미지 파이프라인과 오류 처리"
description: "Image/Operation/Source/Target, 문자열 enum, libvips 오류를 한 흐름으로 본다."
stage: pyvips-lazy-pipeline
order: 67
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["148735668", "148739612"]
---

# pyvips의 지연 실행 이미지 파이프라인과 오류 처리

## Image는 픽셀 배열보다 계산 계획

일반적인 이미지 처리 코드는 파일 전체를 메모리에 올려 수정할 수 있다. pyvips는 `Image` 객체를 처리 계획으로 다루며, `resize`, `colourspace`, `gaussblur` 같은 연산은 새 계산 노드를 만든다. `write_to_file()`처럼 결과가 필요해지는 지점에서 데이터가 흐르며 파이프라인이 실행된다. 예시는 libvips가 읽을 수 있는 RGB TIFF를 입력으로 가정한다. [pyvips Image 문서](https://libvips.github.io/pyvips/vimage.html)

```python
import pyvips

image = pyvips.Image.new_from_file("input.tif")
result = image.resize(0.5).colourspace("b-w")
result.write_to_file("output.png")  # 이 시점에 실제 계산/쓰기
```

연산 노드를 여러 개 쌓아도 데이터가 이미 모두 RAM에 있다고 가정하면 안 된다. 반대로 lazy라는 말이 메모리 비용이 전혀 없다는 뜻도 아니다. 최종 저장 시 출력 버퍼, 중간 타일, 디코더 작업 공간이 필요할 수 있다.

## Source와 Target

`Source`는 파일·메모리·파일 디스크립터 등 입력 경로를 추상화하고, `Target`은 파일·메모리·디스크립터 등의 출력 경로를 추상화한다. 이 경계를 통해 같은 이미지 연산을 로컬 파일 외 데이터 소스와 연결할 수 있다. 사용자 입력 경로, 스트림 생명주기와 쓰기 오류는 호출자가 책임 있게 처리한다.

## 문자열 enum과 오류

pyvips는 색 공간, 보간 커널, 접근 패턴 등에 `'srgb'`, `'lanczos3'`, `'sequential'` 같은 이름을 넘길 수 있다. 이 이름은 구성 단계에서 라이브러리 enum 값으로 해석된다. 지원 값은 설치된 libvips/pyvips 버전 문서와 `pyvips.enums`에서 확인한다.

잘못된 파일이나 파라미터는 `pyvips.Error`로 전달될 수 있다. 구체적인 `message`/`detail` 형태는 버전마다 확인하고, 오류를 뭉뚱그려 성공처럼 반환하지 않는다.

```python
try:
    image = pyvips.Image.new_from_file("input.tif", access="sequential")
    image.resize(0.5, kernel="lanczos3").write_to_file("small.jpg")
except pyvips.Error as err:
    print(f"이미지 처리 오류: {err}")
```

## 연습과 답

`resize()` 호출 직후 파일이 생성되지 않아도 반드시 실패인가?

**답:** 아니다. 아직 계산 계획을 만든 단계일 수 있다. 파일 쓰기는 `write_to_file()`에서 일어난다. 단, 설치 버전 API와 경로를 확인하고 최종 단계의 예외를 처리해야 한다.

## 용어

- **지연 실행:** 결과가 필요한 시점까지 연산을 미루는 전략.
- **연산 그래프:** 입력과 변환 단계를 노드·간선으로 표현한 구조.
- **Source/Target:** 데이터 입력·출력을 추상화하는 인터페이스.
- **열거형:** 미리 정의된 값의 집합을 나타내는 타입.

## 원문 출처

- [148735668](https://lvynote.blog.csdn.net/article/details/148735668) — pyvips Image, Operation, Source/Target 처리 파이프라인.
- [148739612](https://lvynote.blog.csdn.net/article/details/148739612) — 문자열 enum과 예외 처리.
