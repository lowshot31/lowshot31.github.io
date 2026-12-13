---
title: "SAM2 이미지 인코더: Hiera 다중 스케일과 FPN Neck"
description: 원본 픽셀을 mask decoder가 사용할 특징 텐서로 바꾸는 Hiera backbone, FPN neck, positional encoding과 predictor cache 흐름을 공부한다.
stage: sam2-image-encoder
order: 39
kind: 원문 기반 모델 구조 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, sam2, computer-vision, hiera, fpn, segmentation]
source_ids: [153884417]
coverage_status: complete
sources-read: [153884417]
---

# SAM2 이미지 인코더: Hiera 다중 스케일과 FPN Neck

## 학습 목표

이미지 segmentation 모델은 픽셀 배열을 바로 마스크로 바꾸지 않는다. 먼저 backbone이 이미지에서 시각 특징을 뽑고, neck이 여러 해상도의 특징을 정리해 후속 prompt/mask decoder가 사용할 입력을 만든다. 이 장은 실제로 읽은 SAM2 이미지 인코더 설명을 바탕으로 Hiera와 FPN Neck, 위치 인코딩, predictor의 feature cache 역할을 알아본다.

**선행 지식:** 이미지 tensor의 batch/channel/height/width, convolution/attention의 기본 개념, encoder/decoder 구조.

> 이 자료는 CSDN 본문의 코드와 설명을 교재 형태로 재구성한 것이다. SAM2 저장소 checkout에서 tensor shape나 predictor API를 실행 검증하지 않았다. 출력 순서와 설정 세부는 model config/version으로 다시 확인한다.

## 1. 인코더가 필요한 이유: 픽셀을 특징으로 바꾼다

원문은 Image Encoder를 원시 RGB 이미지에서 edge, texture, shape 같은 시각 단서를 추출해 SAM2Base가 사용할 수 있는 feature tensor로 바꾸는 구성요소라고 설명한다. 출력은 원본 해상도의 다른 이미지가 아니라, 모델 내부에서 mask decoder가 후속 처리할 수 있는 표현이다. [153884417](https://lvynote.blog.csdn.net/article/details/153884417)

```mermaid
flowchart LR
  IMG[RGB image] --> PRE[resize / normalize]
  PRE --> H[Hiera trunk]
  H -->|여러 stage의 feature| F[FPN Neck]
  F -->|multi-scale feature + position encoding| BASE[SAM2Base]
  BASE --> CACHE[predictor feature cache]
  PROMPT[point / box / mask prompt] --> DEC[mask decoder]
  CACHE --> DEC
  DEC --> MASK[segmentation masks]
```

이 흐름에서 `set_image(image)`는 predictor에 이미지를 설정하고, 내부적으로 전처리와 image encoder 실행을 준비하는 원문 예다. 이후 여러 point/box prompt로 마스크를 요청할 때 같은 이미지 feature를 다시 사용할 수 있어 중복 backbone 계산을 줄일 수 있다. 메서드 이름과 cache 구현은 버전/모델에 따라 실제 코드를 확인한다. [153884417](https://lvynote.blog.csdn.net/article/details/153884417)

## 2. Hiera trunk는 여러 단계에서 특징을 뽑는다

원문은 SAM2 image encoder의 backbone으로 Hiera를 제시한다. Hiera trunk가 이미지 tensor를 단계적으로 처리해 서로 다른 해상도/추상 수준의 feature들을 출력하고, neck이 이 다중 scale 결과를 후속 모델이 사용할 표현으로 만든다고 설명한다. [153884417](https://lvynote.blog.csdn.net/article/details/153884417)

직관적으로 얕은 feature는 작은 경계/질감 같은 세부를 보존하고, 깊은 feature는 넓은 문맥/객체 형태를 압축한다. 작은 물체와 큰 물체를 같은 이미지에서 처리할 때 여러 scale feature가 유용할 수 있다. 다만 “얕은 곳은 무엇만, 깊은 곳은 무엇만 본다”는 기능이 고정된 것은 아니며, 이 비유는 feature hierarchy의 이해를 돕는 설명이다.

## 3. FPN Neck은 서로 다른 scale을 맞춰 연결한다

원문 설명에서 FpnNeck은 Hiera의 multi-scale feature를 입력받아 조합하고 positional encoding을 추가한다. encoder 출력은 `vision_features`, `vision_pos_enc`, `backbone_fpn`처럼 후속 Base Model이 쓸 feature와 위치 정보를 포함하는 예로 제시된다. [153884417](https://lvynote.blog.csdn.net/article/details/153884417)

FPN 계열의 핵심 직관은 높은 수준의 semantic 정보를 공간 해상도가 다른 feature map들로 전달하면서, detail과 context를 함께 활용하는 것이다. positional encoding은 feature grid의 공간 위치 정보를 후속 attention block이 구분할 수 있도록 돕는다.

```text
Hiera stage 1 ─┐
Hiera stage 2 ─┼─> FPN merge / scale alignment ─> feature pyramid + positional encoding
Hiera stage 3 ─┘
```

원문은 `features[-1]`을 `src`로 선택하고 별도 FPN feature 전체를 반환하는 축약 예를 보여준다. 어느 list element가 어느 해상도/역할을 갖는지는 설정, `scalp` 값과 코드 버전에 따라 달라질 수 있으므로 “마지막 원소가 항상 최고 해상도” 같은 문장으로 일반화하지 않는다. [153884417](https://lvynote.blog.csdn.net/article/details/153884417)

## 4. Configuration이 trunk와 neck을 조립한다

원문은 YAML config에서 `ImageEncoder`를 만들고, `trunk`에 Hiera, `neck`에 FpnNeck을 넣는 구성을 소개한다. `SAM2Base`가 `image_encoder`를 보유하고 `forward_image(img_batch)`에서 encoder에 입력을 전달한다는 simplified code도 있다. [153884417](https://lvynote.blog.csdn.net/article/details/153884417)

```yaml
# 원문의 구조를 설명용으로 축약한 예. 실행 configuration이 아님.
model:
  image_encoder:
    trunk: Hiera
    neck: FpnNeck
```

원문에는 `sam2_hiera_b+` config의 `scalp: 1` 예가 나온다. feature pyramid 일부를 제거하는 선택은 계산/후속 입력과 연계되므로, 임의로 바꾸면 mask decoder가 기대하는 pyramid levels/shape와 맞지 않을 수 있다. 실제 checkpoint와 config를 한 쌍으로 사용하고 shape를 확인한다. [153884417](https://lvynote.blog.csdn.net/article/details/153884417)

## 5. Predictor가 encoder 출력을 보관하고 mask decoder에 전달한다

원문은 `SAM2ImagePredictor`를 통해 `set_image(my_image)`를 호출하는 간단한 예를 보여준다. 내부에서 이미지를 preprocess한 뒤 SAM2Base의 image encoder를 호출하고, 반환 feature를 predictor에 보관해 추후 prompt/mask decoding에 사용한다고 설명한다. [153884417](https://lvynote.blog.csdn.net/article/details/153884417)

```python
# 개념 예: checkpoint/model builder와 predictor API는 설치한 SAM2 version 확인
predictor.set_image(rgb_image)        # image encoder 결과를 준비/보관
masks, scores, logits = predictor.predict(point_coords=points, point_labels=labels)
```

같은 이미지에 prompt를 여러 번 바꾸는 대화형 UI에서는 feature cache를 재사용하면 전체 encoder를 매번 다시 수행하지 않아도 된다. 단, 다른 이미지를 설정할 때 cache가 정확히 교체되는지, 이미지 크기/정규화 metadata가 predictor state와 함께 관리되는지 확인한다.

## 6. 출력 feature를 점검하는 방법

모델을 수정하거나 새로운 이미지 크기를 넣을 때는 다음을 기록하면 encoder/necks 사이 shape 불일치를 빨리 찾을 수 있다.

| 단계 | 점검 내용 |
| --- | --- |
| 전처리 | color channel, dtype, pixel range, resized dimensions |
| Hiera | 각 stage feature의 shape/channel/resolution |
| FPN | 출력 level 수와 각 level shape/channel |
| Positional encoding | feature grid와 공간 shape가 맞는지 |
| Predictor cache | 새 이미지 설정 후 과거 feature가 남지 않는지 |
| Decoder 입력 | prompt embedding과 image feature가 기대 dimension인지 |

숫자 shape를 임의로 외우는 대신, 사용하는 model config와 실제 tensor를 함께 확인한다. [153884417](https://lvynote.blog.csdn.net/article/details/153884417)

### 확인 문제와 답안

1. Hiera와 FPN Neck은 각각 어떤 역할인가?
   - Hiera는 여러 수준의 이미지 feature를 추출하는 backbone이며, neck은 이 feature들을 조합/정렬하고 positional information을 제공하는 계층으로 원문에서 설명된다. [153884417]
2. 같은 이미지에 여러 점 prompt를 줄 때 encoder feature cache가 유용한 이유는?
   - 이미지 자체가 바뀌지 않는 동안 backbone 계산을 재사용해 반복 prompt 작업 비용을 줄일 수 있기 때문이다. [153884417]
3. `scalp` 같은 config 값을 임의로 바꾸면 안 되는 이유는?
   - feature level 수/shape가 바뀌어 decoder 입력 계약과 맞지 않을 수 있기 때문이다. [153884417]
4. FPN feature list의 마지막 항목이 항상 최고 해상도라고 단정하면 왜 위험한가?
   - 목록 순서와 scale 정의가 구현/config에 의존할 수 있으므로 실제 소스/shape를 확인해야 한다. [153884417]
5. image encoder가 높은 성능이면 분할 mask도 항상 정확한가?
   - 아니다. prompt 품질, decoder, 대상/경계, 전처리와 평가 조건 등 후속 요소가 결과에 영향을 준다.

## 용어집

| 용어 | 뜻 |
| --- | --- |
| Hiera | 계층 구조로 여러 단계의 이미지 feature를 만드는 SAM2 backbone |
| FPN Neck | 서로 다른 해상도 수준의 feature들을 후속 head에 맞게 결합/정렬하는 모듈 |
| feature map | 이미지 위치별로 계산된 channel feature tensor |
| multi-scale | 여러 공간 해상도/추상 수준의 특징을 함께 사용하는 구조 |
| positional encoding | feature 위치 정보를 attention 등 후속 모델에 전달하는 표현 |
| predictor | image feature 설정과 prompt 기반 prediction API를 묶는 편의 계층 |
| mask decoder | image feature와 사용자 prompt를 받아 segmentation mask를 예측하는 모듈 |
| feature cache | 같은 image의 encoder output을 저장해 반복 사용하기 위한 캐시 |

## 원문 출처와 저작권

ID 153884417의 전체 CSDN 본문을 Chrome 렌더링 페이지에서 확인하고 학습 노트로 재구성했다. API, tensor shape, model config와 mask prediction을 현재 SAM2 checkout에서 실행 검증한 것은 아니다.

- [CSDN 원문 153884417](https://lvynote.blog.csdn.net/article/details/153884417)

원문은 **CC BY-SA 4.0**을 표시한다. 저자·출처·라이선스 및 변경 사실을 표시하고 동일조건변경허락 요건을 확인한다. 이 노트는 한국어 재구성, 비판과 새 학습 문항을 추가했으며 긴 원문을 복제하지 않는다.
