---
title: "DeepSeek-OCR 추론 파이프라인: 이미지 전처리부터 출력 제어까지"
description: vLLM 실행 흐름, 문서 이미지 crop, 시각 인코더, projector, LLM 입력 융합과 n-gram 생성 제어를 본문 출처에 따라 학습한다.
stage: deepseek-ocr-inference
order: 33
kind: 원문 기반 심화 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, deepseek-ocr, vision-language, vllm, document-ai, inference]
source_ids: [154306118, 154309457, 154311196, 154338695, 154339288, 154339625]
coverage_status: complete
sources-read: [154306118, 154309457, 154311196, 154338695, 154339288, 154339625]
---

# DeepSeek-OCR 추론 파이프라인: 이미지 전처리부터 출력 제어까지

## 이 장의 목표

문서 이미지 한 장을 입력해 OCR 결과를 만들려면 입력 이미지를 읽는 것만으로는 충분하지 않다. 실행기가 모델 엔진을 준비하고, 이미지 processor가 크기·crop·입력 표현을 만들고, 시각 모델의 특징을 언어 모델의 입력 공간에 연결하고, 생성 결과를 저장·후처리해야 한다. 이 장은 실제로 읽은 여섯 편의 DeepSeek-OCR 관련 CSDN 본문을 따라 그 데이터 흐름을 설명한다.

**선행 지식:** Python 함수/딕셔너리, 이미지 픽셀과 crop, token ID, 모델 추론 API의 기본 개념.

> 범위 주의: 원문은 프로젝트 구조와 축약 코드 예를 설명한다. 이 장에서는 공개 저장소의 현재 커밋과 대조하거나 코드를 실행하지 않았다. 따라서 메서드 이름, vLLM API, 모델 내부 구조는 원문에 실린 설명으로 표시하며 설치 버전의 사실이라고 보증하지 않는다.

## 1. 큰 흐름: 입력 준비와 생성 실행을 분리한다

원문은 단일 이미지 실행기, vLLM engine, DeepSeek-OCR 모델, 출력 후처리를 한 스크립트에서 연결하는 흐름을 소개한다. 실행기는 요청 준비·생성 규칙·실행·저장 역할을 맡고, 모델은 이미지/텍스트 입력으로 결과를 생성한다. PDF나 batch 작업은 입력과 출력 목적이 다르므로 전용 runner를 둘 수 있다고 설명한다. [154306118](https://lvynote.blog.csdn.net/article/details/154306118)

```mermaid
flowchart LR
  IMG[문서 이미지] --> PRE[Processor: resize / pad / crop]
  TXT[사용자 지시문] --> TOK[텍스트 tokenizer]
  PRE --> VIS[시각 인코더: 원문 설명상 SAM + CLIP]
  VIS --> PROJ[시각-언어 projector]
  TOK --> FUSE[텍스트 token과 시각 embedding 융합]
  PROJ --> FUSE
  FUSE --> LM[언어 모델 생성]
  LM --> CTRL[SamplingParams / logits processor]
  CTRL --> OUT[텍스트 저장 또는 후처리]
```

출력 형식 예시로 원문은 단일 이미지, batch 이미지와 PDF별 실행 스크립트를 나열한다. 이 분리는 처리량, 출력 레이아웃, 페이지/이미지 추적, 실패 복구 방식이 서로 다르기 때문에 학습용으로 유용하다. 단, 해당 스크립트 명칭과 현재 프로젝트 파일 존재 여부는 원문 글만으로 독립 검증하지 않았다. [154306118](https://lvynote.blog.csdn.net/article/details/154306118)

## 2. vLLM 실행기는 모델을 호출하는 요청 수명주기를 관리한다

원문은 실행기의 단계로 모델 설정, 입력 준비, `SamplingParams` 지정, `engine.generate` 실행, 출력 후처리를 소개한다. 비동기 엔진은 생성 결과를 차례로 받을 수 있으며, 예시 코드는 마지막 텍스트를 저장한다. 이는 특정 시점 vLLM API 예시이므로, 최신 버전의 engine class/인자/비동기 사용법과 동일하다고 단정하지 않는다. [154306118](https://lvynote.blog.csdn.net/article/details/154306118)

또 다른 원문은 `DeepseekOCRForCausalLM`을 vLLM 모델 registry에 등록하고, 엔진에서 모델 경로·모델 길이·architecture override를 설정하는 코드를 소개한다. `trust_remote_code=True` 예시도 포함한다. 외부 저장소의 코드를 프로세스 안에서 실행하도록 허용할 수 있는 옵션이므로, 신뢰 가능한 source/revision인지 검토하고 격리 환경에서 시험해야 한다. [154309457](https://lvynote.blog.csdn.net/article/details/154309457)

### 요청-응답 순서

1. 모델 checkpoint와 실행 설정을 선택한다.
2. 입력 이미지 및 prompt를 processor가 요구하는 구조로 만든다.
3. Sampling parameters와 요청 ID를 붙여 generation API를 호출한다.
4. 완료/실패를 확인한 뒤 결과를 저장한다.
5. OCR 결과와 원본 페이지·crop·좌표를 필요한 경우 추적 가능하게 보존한다.

마지막 항목은 실무용 권고로 추가했다. 원문 예시는 `result_ori.mmd` 저장과 결과 이미지에 bounding box를 그리는 후처리를 언급한다. [154306118](https://lvynote.blog.csdn.net/article/details/154306118)

## 3. 이미지 전처리는 전역 맥락과 세부를 함께 보존하려 한다

문서는 크기와 비율이 제각각이다. 전처리 원문은 resize/pad, 큰 이미지를 crop으로 나누기, tensor 변환/정규화, crop 위치 메타데이터 기록, prompt 내 `<image>` 자리표시자 처리 등을 설명한다. 출력 예시에는 text `input_ids`, 전체 view의 `pixel_values`, crop tensor와 spatial crop 정보가 포함된다. [154311196](https://lvynote.blog.csdn.net/article/details/154311196)

전역 view는 문서 전체 배치를 파악하는 데, 작은 crop은 작은 글자와 표 세부를 읽는 데 기여할 수 있다. 그러나 crop 수가 늘면 계산량과 입력 토큰 수가 증가하고, 문서의 문맥/읽기 순서를 잘못 조합할 수도 있다. 큰 문서일수록 “전체 배치”와 “작은 글자의 정밀도” 사이의 tradeoff를 따로 평가한다. [154311196](https://lvynote.blog.csdn.net/article/details/154311196)

```text
원본 페이지
   ├── global view: 페이지 레이아웃과 문맥
   ├── crop 1: 표의 첫 부분
   ├── crop 2: 표의 나머지 부분
   └── crop metadata: 각 부분의 위치/분할 관계
```

원문은 `<image>` 위치에 시각 token sequence를 구성한다고 설명한다. 하지만 이미지를 “텍스트 토큰으로 바꾼다”는 말은 개념적 표현이다. 일반적으로 pixel tensor와 시각 embedding도 입력에 포함되며, 실제 모델 processor가 반환하는 딕셔너리·특수 token·batch shape를 확인해야 한다. [154311196](https://lvynote.blog.csdn.net/article/details/154311196)

## 4. 원문이 설명하는 시각 인코더와 projector

### SAM과 CLIP을 결합한다고 소개하는 설명

원문은 시스템의 시각부를 SAM 기반 encoder와 CLIP 기반 encoder의 협력으로 설명한다. SAM은 구조/영역 단서, CLIP은 이미지-언어 사전학습 특징을 제공한다는 직관을 제시한다. 메인 모델 설명은 두 특징을 결합한 뒤 projector에 넘긴다고 소개한다. [154338695](https://lvynote.blog.csdn.net/article/details/154338695), [154309457](https://lvynote.blog.csdn.net/article/details/154309457)

이 구조 설명은 여기서 **원문 주장**으로 기록한다. 공개 모델의 실제 architecture, 선택된 SAM/CLIP variant, tensor shape, 어느 feature를 제거/flatten/concat하는지 확인하려면 해당 저장소 revision의 config와 model code, checkpoint를 대조해야 한다. 원문에 적힌 클래스/함수만으로 모든 모델 버전에서 이 구성이 실제 사용된다고 보장할 수 없다. [154309457](https://lvynote.blog.csdn.net/article/details/154309457)

### Projector는 서로 다른 벡터 차원을 맞추는 학습된 변환이다

시각 encoder의 feature 차원과 언어 모델 embedding 차원이 다르면, projector가 시각 feature를 언어 모델이 사용할 입력 크기로 변환한다. 원문은 `MlpProjector` 안의 linear layer를 예로 들고 `input_dim`에서 `n_embed`로 mapping하는 흐름을 보여준다. [154339288](https://lvynote.blog.csdn.net/article/details/154339288)

```python
# 새로 만든 단순 예: 차원 투영의 모양만 설명
projected = linear_layer(vision_features)  # [..., vision_dim] -> [..., language_dim]
joint_input = merge_at_image_positions(text_embeddings, projected)
```

선형 변환 하나가 이미지의 “완전한 의미”를 추출하거나 모든 정보 손실 없이 번역하는 것은 아니다. 실제 성능은 encoder, projector 학습, token alignment, 학습 데이터와 downstream 평가에 좌우된다. 원문의 “언어 공간으로 번역 완료” 표현은 이해를 돕는 비유로 제한해 읽는다. [154339288](https://lvynote.blog.csdn.net/article/details/154339288)

## 5. 입력 결합 뒤 언어 모델이 답변을 생성한다

메인 모델 원문은 multimodal embedding을 text embedding과 결합해 language model에 전달하고 출력 텍스트를 생성하는 구조를 예로 든다. 이 흐름에서 processor가 만든 `<image>` 표식과 이미지 embedding의 위치/길이가 맞지 않으면 입력 정렬 오류가 날 수 있다. [154309457](https://lvynote.blog.csdn.net/article/details/154309457), [154311196](https://lvynote.blog.csdn.net/article/details/154311196)

문서 OCR은 내용 이해와 레이아웃 이해를 함께 평가해야 한다. 원문은 OCR 문장을 생성하고 출력 이미지에 bounding box를 표시하는 옵션을 소개한다. 실제로는 문자 오류율만 보면 표 행/열 관계와 좌표를 놓칠 수 있다. 문서유형별 정답 샘플을 만들어 텍스트 정확도, 표 구조, 읽기 순서, 좌표 정합을 별도로 평가한다. 이는 이 장의 실무 확장 제안이다. [154306118](https://lvynote.blog.csdn.net/article/details/154306118)

## 6. NoRepeatNGramLogitsProcessor와 생성 제어

원문은 생성된 token history에서 반복 N-gram이 생길 가능성을 찾아, 해당 패턴을 완성할 token의 logit을 매우 낮게 만드는 예를 보여준다. `ngram_size`, 최근 history 탐색 `window_size`, whitelist token ID를 인자로 설명한다. [154339625](https://lvynote.blog.csdn.net/article/details/154339625)

교육용 알고리즘은 다음처럼 요약할 수 있다.

```text
현재 suffix = 직전 n-1 token
과거에 같은 suffix로 시작하는 n-gram의 다음 token을 찾는다
그 token이 다시 선택되어 같은 n-gram을 만들지 않도록 후보를 제한한다
```

이 제약은 반복을 줄일 수 있지만 OCR의 표 셀, 반복되는 라벨, 공통 접두어 같은 정상 구조까지 막을 수 있다. whitelist token id는 모델 tokenizer의 버전에 따라 달라질 수 있으므로 이름/ID를 확인해야 한다. `temperature=0`도 사실성을 보장하는 장치가 아니며, 출력 길이 `max_tokens`를 키우면 과도한 중복/비용이 늘 수 있다. [154306118](https://lvynote.blog.csdn.net/article/details/154306118), [154339625](https://lvynote.blog.csdn.net/article/details/154339625)

원문 코드 조각은 단일 `input_ids` 시퀀스처럼 단순화되어 있다. 배치 입력, 모델 API가 요구하는 tensor shape/device, prompt token이 history에 포함되는지, N-gram 경계 및 max-history 처리를 실제 구현에서 검증해야 한다. processor가 `-inf`로 logit을 막으면 나머지 후보가 비어 있는 경우도 처리해야 한다. 따라서 코드 설명만 보고 production용 logits processor를 그대로 작성하면 안 된다. [154339625](https://lvynote.blog.csdn.net/article/details/154339625)

## 7. 단계별 점검 실습

### 실습 A: 문서 입력 기록표

이미지 파일 한 장을 처리하기 전에 아래 항목을 기록한다.

| 항목 | 기록 값 |
| --- | --- |
| 원본 크기와 방향 | 가로×세로, EXIF 회전 적용 여부 |
| 전역 이미지 크기 | processor 출력 크기 |
| crop 수·위치 | crop별 원본 좌표/순서 |
| prompt의 image marker 수 | 이미지 입력과 marker 연결 확인 |
| 최종 sequence 길이 | crop 증가가 context에 미치는 영향 |
| 출력 정답 비교 | 글자·표 구조·순서·좌표별 오류 |

### 실습 B: 반복 제약 비교

동일한 문서/프롬프트로 다음을 비교한다.

1. no-repeat processor 없음
2. 작은 n-gram 크기와 넓은 history window
3. 더 큰 n-gram 크기와 whitelist token 구성

동일한 평가 샘플에서 반복 비율뿐 아니라 OCR 누락/표 구조 오류/출력 길이/지연을 기록한다. 어느 한 제약이 전체 품질을 자동으로 높인다고 가정하지 않는다.

### 확인 문제

1. 전역 이미지와 local crop을 함께 쓰는 이유는?
2. projector가 시각 feature를 언어 embedding 차원으로 바꿨다는 사실이 곧 의미 보존을 뜻하는가?
3. parser/processor로 생성한 시각 token과 pixel tensor는 어떻게 다른가?
4. no-repeat N-gram을 OCR에 강하게 적용할 때 어떤 오류가 생길 수 있는가?
5. `trust_remote_code=True`를 켜기 전 무엇을 점검해야 하는가?

**답:** (1) 전체 레이아웃과 작은 세부를 동시에 다루려는 목적이다. (2) 아니다. feature alignment는 차원/학습된 투영을 뜻하며 의미 정확도는 별도 평가가 필요하다. (3) token id는 언어 sequence의 자리표시/구조이고, pixel tensor는 이미지의 수치 표현이다. 모델별 입력 형식에 맞춰 연결된다. (4) 표 헤더·반복 라벨·동일 문구를 정상 출력에서 차단할 수 있다. (5) 코드 출처와 고정 revision, 격리 여부와 실제 실행 권한을 점검한다. [154311196], [154339288], [154339625], [154309457]

## 용어집

| 용어 | 뜻 |
| --- | --- |
| processor | 텍스트/이미지를 모델 입력 규격으로 전처리하는 구성요소 |
| global view | 페이지 전체 레이아웃을 보존하려는 축소/정규화 이미지 |
| crop/tile | 세부를 살리기 위해 원본 이미지 일부를 나눈 조각 |
| visual encoder | 이미지에서 특징 텐서를 계산하는 신경망 |
| projector | encoder feature를 다음 모델의 embedding 크기/표현에 맞추는 변환 |
| multimodal embedding | 텍스트와 이미지 등 여러 modality에서 얻은 모델 내부 표현 |
| vLLM | LLM 추론 요청/생성을 서빙하는 런타임. API는 버전별 확인 필요 |
| logits | 다음 token 후보의 점수 |
| N-gram | 길이 N인 연속 token sequence |
| logits processor | generation 중 후보 token 점수를 수정하는 규칙/모듈 |
| OCR | 이미지 문서에서 문자·구조 정보를 추출하는 작업 |

## 원문 출처와 저작권

여섯 편의 CSDN 본문을 Chrome 렌더링 화면에서 전체 읽고 이 장으로 재구성했다. 원문은 모델 구조와 메서드를 설명하지만 저장소의 같은 revision 코드와 교차 검증하지 않았다. 코드/실험/벤치마크 재현을 했다고 주장하지 않는다.

| ID | 읽은 범위 | URL |
| --- | --- | --- |
| 154306118 | 단일 이미지 vLLM 추론 실행기, batch/PDF 실행기와 후처리 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/154306118) |
| 154309457 | DeepSeek-OCR 메인 모델과 vLLM 통합 설명 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/154309457) |
| 154311196 | 이미지 processor, resize/crop/marker와 tensor 입력 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/154311196) |
| 154338695 | SAM/CLIP 시각 encoder 설명 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/154338695) |
| 154339288 | 시각-언어 projector와 linear layer 예시 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/154339288) |
| 154339625 | NoRepeatNGramLogitsProcessor와 sampling 설정 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/154339625) |

각 원문 페이지는 **CC BY-SA 4.0**을 표시한다. 출처·저자·라이선스와 변경 사실을 표시하고 동일조건변경허락 조건을 확인한다. 이 노트는 한국어 요약·비평과 새 학습 예시를 더했으며 원문을 길게 전재하지 않는다.
