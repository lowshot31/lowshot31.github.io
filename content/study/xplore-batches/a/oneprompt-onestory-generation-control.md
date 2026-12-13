---
title: "1Prompt1Story: 슬라이딩 윈도우와 생성 제어를 비판적으로 읽기"
description: 1Prompt1Story 원문 세 편의 창 구성, Stable Diffusion XL pipeline, controller, SVR, IPCA, UNet을 정리하고 검증되지 않은 일관성·성능 주장을 구분한다.
stage: oneprompt-onestory
order: 68
kind: 원문 비판적 학습서
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, oneprompt-onestory, diffusion, unet, attention, prompt-conditioning]
source_ids: [150447470, 150449059, 150449348]
coverage_status: complete
sources-read: [150447470, 150449059, 150449348]
---

# 1Prompt1Story: 슬라이딩 윈도우와 생성 제어를 비판적으로 읽기

원문 세 편은 한 prompt로 이미지 sequence를 구성하려는 1Prompt1Story의 슬라이딩 창, diffusion pipeline, controller, semantic vector reweighting(SVR), IPCA attention, UNet 설명을 다룬다. 본문은 프로젝트에서 본 구체 구현을 축약해 설명하지만, 예시·주장과 현재 논문/코드의 실증 결과는 구분해서 읽는다. [150447470] [150449059] [150449348]

**선행 지식:** text embedding, diffusion denoising, Transformer attention, latent tensor 기초.

## 1. Sliding window: 긴 이야기 대신 겹치는 장면 입력

고정된 `id_prompt`와 시간 순서가 있는 `frame_prompt_list`를 준비하고, 매 장면마다 인접 prompt 일부를 묶는 접근이다. 예를 들어 `[눈밭 걷기, 열매 먹기, 나무 아래 쉬기]`에서 window length 2라면 두 장면을 묶는 prompt 묶음을 만들 수 있다. 원문 `circular_sliding_windows` 예시는 끝에 도달하면 리스트의 처음으로 되돌아간다. 순환은 loop narrative에 편리하지만, 독립적인 선형 이야기에선 마지막 장면 다음에 첫 장면이 오는 전환을 만들어 의도와 달라질 수 있다. [150447470]

원문 `get_max_window_length`는 `split()`으로 단어 수를 세며 77 제한을 검사한다. 이는 tokenizer token 수와 같지 않다. 실제 token limit를 지키려면 해당 모델 tokenizer로 전체 prompt를 인코딩해야 한다. `[1,2]`에서 두 개 window를 만들 때 장면 순서·반복·정렬 정책도 명확히 한다. [150447470]

## 2. Pipeline의 구성요소

원문은 Stable Diffusion XL 계열 pipeline에서 text encoder가 prompt를 embedding으로 바꾸고, scheduler가 latent의 noise를 업데이트하며, UNet이 각 timestep의 noise prediction을 만들고, VAE가 마지막 latent를 image로 decode하는 흐름을 설명한다. `UNetController`를 pipeline 및 attention 호출에 전달해 여러 generation setting을 적용한다는 것이 핵심 연결점이다. [150447470] [150449348]

~~~mermaid
flowchart LR
  P[ID + frame prompts] --> E[text encoder / embeddings]
  L[initial latent noise] --> U[UNet + controller]
  E --> U
  U --> S[scheduler step 반복]
  S --> U
  S --> V[VAE decode]
  V --> I[frame image sequence]
~~~

기본 seed는 initial noise 재현을 도울 수 있으나 모든 장치와 library version에서 같은 결과를 보장하지 않는다. 원문 pipeline 코드와 설치된 Diffusers signature를 맞추고, 동일 seed에서 실제 generator object를 어떤 방식으로 소비하는지 검사한다. [150447470]

## 3. Controller는 정책 설정과 동적 상태를 함께 가진다

`UNetController` 예는 `Use_ipca`, `Prompt_embeds_mode`, `Use_same_latents` 같은 switch와 `id_prompt`, 현재 프레임의 express/suppress prompt, timestep, attention cache를 보관하는 모습을 보여 준다. 여러 프레임을 처리할 때 불변 설정과 프레임별 상태·모델 실행 상태를 분리해야 누수와 예상치 못한 cross-run coupling을 막을 수 있다. [150449059]

원문은 frame 간 동일 초기 latent를 재사용하는 예를 주며 일관성 향상이라고 설명한다. 같은 noise는 비슷한 초기 구조를 제공할 수 있지만, 내용·의상·포즈·scene가 유지된다는 증명은 아니다. 프롬프트/seed가 같아도 model nondeterminism, scheduler, GPU, version이 결과에 영향을 줄 수 있다. [150449059]

## 4. SVR: embedding 조정이라는 설명과 수식의 긴장

원문은 ID prompt를 강화하고 비중이 낮은 장면 prompt를 억제하기 위해 embedding에 변환을 적용한다고 설명한다. 예시는 `Alpha_enhance`, `Beta_enhance`, `Alpha_weaken`, `Beta_weaken`으로 계수를 정하고 SVD 기반 함수를 보여 준다. [150449059]

다만 원문에 보이는 `S = S * torch.exp(-alpha*S) * beta` 식은 단순히 “주요 singular value를 크게, 나머지를 작게 한다”고 읽기 어렵다. 양의 alpha라면 큰 S에 대한 `exp(-alpha*S)`가 더 작아질 수 있고, 계수의 방향/정규화/embedding token 범위가 명확하지 않다. 따라서 성능·방향성에 대한 원문의 설명을 그대로 수학적 결론으로 받아들이지 않고, 실제 구현과 작은 tensor 단위 시험으로 검증한다. [150449059]

## 5. IPCA: 동적 attention mask와 key/value cache

원문은 positive/negative prompt branch, 저장된 key/value 결합, dropout mask와 embedding mask를 이용해 attention weight를 조절하는 IPCA 개념을 설명하고 `Ipca_position`, 시작 timestep, dropout 계수를 예로 든다. 이는 특정 프로젝트의 구현 설명이지 일반 표준 알고리즘 정의는 아니다. [150449348]

검증할 세부:

- Q/K/V의 shape, head dimension, branch split, cache axes가 서로 맞는가?
- cache는 어떤 frame·timestep·UNet layer 사이에서 유지되며 언제 초기화되는가?
- mask의 0 값을 log로 바꿀 때 `-inf`, 빈 row, NaN을 처리하는가?
- mask가 batch/head/token dimension으로 올바르게 broadcast되는가?
- attention 변화가 identity/scene consistency를 실제로 높였는가? 어떤 지표와 baseline인가?

원문의 `log(final_mask)`는 0이 있으면 `-inf`가 되고 행 전체가 막히면 softmax가 NaN이 될 수 있다. 제시된 pseudo code에선 mask의 shape과 dropout 적용 위치도 완전하게 설명되지 않는다. 구현 안전성 및 성능 측정 없이 IPCA가 “크로스 프레임 일관성을 큰 폭으로 향상한다”거나 overhead `<3%`라고 결론 내리지 않는다. [150449348] [150449059]

## 6. UNet과 timestep loop

원문은 U자형 down/mid/up block 및 skip connection, text cross-attention, timestep embedding, `UNetController` propagation을 보여 준다. 각 denoising step에서 UNet이 prediction을 만들고 scheduler가 latent를 갱신한다. 해당 구조는 SDXL/Diffusers의 특정 모델 조합에 연결한 예시이며 “모든 UNet은 이와 같다”는 뜻은 아니다. [150449348]

## 7. 실습: 주장 대신 재현 가능한 비교

아래 실험 계획은 **합성 학습 실습**이다.

1. ID prompt와 4개 frame prompt를 정하고 circular/linear window를 각각 만든다.
2. whitespace count와 actual tokenizer count를 비교한다.
3. 동일 seed, 동일 pipeline으로 controller off / same latent / SVR / IPCA 조건을 따로 생성한다.
4. 얼굴/객체 일관성, 장면 충실도, image quality를 각각 평가하고, 서로의 trade-off를 기록한다.
5. inference time, peak VRAM, NaN/invalid output, seed·library·GPU를 함께 저장한다.
6. prompt를 독립 평가자가 보고 어떤 장면 전환이 의도인지 판단하도록 한다.

**자기 점검:** “같은 latent가 곧 같은 캐릭터”는 아니다. “softmax가 호출됐다”도 valid attention mask를 보장하지 않는다. “원문에 수치가 있다”는 재현 가능한 benchmark의 대체가 아니다. [150447470] [150449059] [150449348]

## 용어

| 용어 | 뜻 |
|---|---|
| ID prompt | 장면마다 유지하고자 하는 주체 설명 |
| Frame prompt | 특정 scene/time에 추가되는 장면 설명 |
| Sliding window | 인접 prompt 일부를 겹치며 이동하는 선택 방식 |
| Latent | 이미지 생성 모델 내부의 압축 표현 |
| Scheduler | timestep별 latent update를 조정하는 구성요소 |
| SVR/IPCA | 원문이 정의한 embedding reweighting / attention control 방식 |

## 출처와 범위

- [150447470 — 1Prompt1Story sliding-window와 pipeline](https://lvynote.blog.csdn.net/article/details/150447470): scene window, SDXL pipeline, latent/UNet/scheduler/VAE 설명.
- [150449059 — controller와 SVR](https://lvynote.blog.csdn.net/article/details/150449059): controller state, same latent, SVD 기반 embedding 조정 예시.
- [150449348 — IPCA와 UNet](https://lvynote.blog.csdn.net/article/details/150449348): attention mask/cache 설명, UNet block과 denoising loop.

본문에서 라이선스 표기를 확인하지 못했다. 이 교재는 원문을 장문 복사하지 않고 한국어로 재구성했다. 원문이 제시한 수치·성능·정확성 주장은 여기서 재현하지 않았으며 출처 문서의 주장으로만 취급한다.
