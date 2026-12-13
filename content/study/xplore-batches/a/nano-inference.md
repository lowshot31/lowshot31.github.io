---
title: 텍스트에서 GPT 학습과 생성까지
description: 실제로 읽은 nanoGPT·nano-vLLM 원문을 연결해 데이터, 학습, 추론 흐름을 따라간다.
stage: nano-inference
order: 20
kind: 원문 기반 심화 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, llm, inference, nanogpt]
source_ids: [154618233, 154618314, 153975643, 153975856, 153966571, 153930355, 153930252, 153792813, 153792688, 153792577]
coverage_status: partial
sources-read: [154618233, 153975643, 153975856, 153966571, 153930355, 153930252, 153792813, 153792688, 153792577]
sources-backup: [153966571, 153930355, 153930252, 153792813, 153792688, 153792577]
sources-short: [154618314]
---

# 텍스트에서 GPT 학습과 생성까지

## 이 장에서 확인한 원문

아래 자료 가운데 CSDN에서 세 편의 본문 전체와 한 편의 짧은 목차를 확인했다. CSDN에서 일부만 확인할 수 있었던 nanoGPT 여섯 편은 동일 저자 lvy-의 공개 GitHub 백업에서 장 제목, 순서, 겹치는 코드와 설명을 대조한 다음 Markdown 본문을 끝까지 읽었다. CSDN과 백업의 열람 경로는 아래 표에 표시했다. 학습용 코드는 새로 작성했다.

| ID | 원문에서 실제로 읽은 내용 | 읽기 범위 |
| --- | --- | --- |
| 154618233 | LLMEngine 초기화, 프롬프트 등록, `step()`와 `generate()` 루프, 출력 디코딩 | 전체 본문 |
| 154618314 | nano-vLLM 프로젝트 링크, 8개 구성 장 이름, 문서 보충 예정 표시 | 짧은 안내만 확인; 세부 내용의 근거로 사용하지 않음 |
| 153975643 | 자동회귀 생성, context 길이 제한, temperature·top-k 샘플링, `generate()` 의사 코드 | 전체 본문 |
| 153975856 | nanoGPT의 `torch.compile`, Flash Attention, AMP, GradScaler, MFU 설명과 코드 | 전체 본문 |
| 153966571 | 체크포인트 저장·재개와 GPT-2 가중치 전송 | [저자 백업 전체](https://github.com/lvy010/lvynote/blob/049980ebf8ccbf54554d51de6441da3882179459/note/%E6%9C%BA%E5%99%A8%E5%AD%A6%E4%B9%A0/nano-gpt/5.md) |
| 153930355 | 파일 매핑, 학습률, 평가, AMP, 누적, DDP | [저자 백업 전체](https://github.com/lvy010/lvynote/blob/049980ebf8ccbf54554d51de6441da3882179459/note/%E6%9C%BA%E5%99%A8%E5%AD%A6%E4%B9%A0/nano-gpt/4.md) |
| 153930252 | 기본값·설정 파일·CLI 우선순위와 `exec`/`globals` | [저자 백업 전체](https://github.com/lvy010/lvynote/blob/049980ebf8ccbf54554d51de6441da3882179459/note/%E6%9C%BA%E5%99%A8%E5%AD%A6%E4%B9%A0/nano-gpt/3.md) |
| 153792813 | 토큰·위치 임베딩과 GPT 블록, 출력층 | [저자 백업 전체](https://github.com/lvy010/lvynote/blob/049980ebf8ccbf54554d51de6441da3882179459/note/%E6%9C%BA%E5%99%A8%E5%AD%A6%E4%B9%A0/nano-gpt/2.md) |
| 153792688 | 문자/BPE 토큰화, 데이터 분할, 문서 경계와 파일 형식 | [저자 백업 전체](https://github.com/lvy010/lvynote/blob/049980ebf8ccbf54554d51de6441da3882179459/note/%E6%9C%BA%E5%99%A8%E5%AD%A6%E4%B9%A0/nano-gpt/1.md) |
| 153792577 | nanoGPT README와 nanochat 실험의 훈련 단계·평가어휘 | [저자 백업 전체](https://github.com/lvy010/lvynote/blob/049980ebf8ccbf54554d51de6441da3882179459/note/%E6%9C%BA%E5%99%A8%E5%AD%A6%E4%B9%A0/nano-gpt/0-1.md) |

원문 웹페이지의 소개 코드에는 생략 표시가 있고, 일부 초기화 코드에서 정의 여부가 확인되지 않는 변수가 있다. 아래 학습용 코드는 개념을 분리해 설명하기 위해 새로 쓴 예제다. 원 저장소의 코드 그대로이거나 실행 검증된 nano-vLLM 패치라고 주장하지 않는다.

## 선수 지식

Python 함수와 클래스, 리스트와 딕셔너리, 예외, 간단한 신경망 추론을 알고 있으면 좋다. 토큰은 모델이 입력과 출력을 다루기 위한 정수 단위다. 한 토큰이 항상 한 글자나 한 단어에 대응하는 것은 아니다.

## 1. 원문을 학습 흐름으로 다시 묶기

각 원문은 nanoGPT 구성요소나 사용법 하나를 다룬다. 실제 학습에서는 아래처럼 연결해 코드의 입력과 결과를 따라간다.

```mermaid
flowchart LR
  A[원문 텍스트] --> B[토큰화와 train/validation 분할]
  B --> C[토큰 ID 배치 get_batch]
  C --> D[GPT 예측과 loss]
  D --> E[역전파와 AdamW 갱신]
  E --> F[검증과 체크포인트]
  F --> G[프롬프트 토큰화]
  G --> H[autoregressive 샘플링]
  H --> I[토큰 디코딩]
```

도표는 읽은 여러 본문을 학습자가 연결한 것이다. 세부 사실은 아래 각 절에 원문 ID를 붙였다.

## 2. 텍스트를 정수 토큰으로 바꾸기

원문은 문자 단위 예제와 GPT-2 BPE 예제를 구분한다. 문자 토큰은 구현을 이해하기 쉽고, BPE는 흔한 문자 조각을 여러 글자 토큰으로 묶는다. 토큰 ID 사전은 텍스트를 정수열로 바꾸고 다시 문자열로 되돌린다. 훈련 입력과 정답은 한 토큰 어긋나게 만들어 다음 토큰을 맞추게 한다. (원문 153792688)

```python
def shifted_examples(token_ids, block_size):
    pairs = []
    for start in range(0, len(token_ids) - block_size, block_size):
        x = token_ids[start : start + block_size]
        y = token_ids[start + 1 : start + block_size + 1]
        pairs.append((x, y))
    return pairs

pairs = shifted_examples([10, 11, 12, 13, 14], block_size=3)
assert pairs == [([10, 11, 12], [11, 12, 13])]
```

이 예제는 일정 구간 분할만 보여준다. 원문의 `get_batch`는 임의 시작점을 뽑아 겹치는 구간을 만들며, 실제 데이터 파이프라인은 작은 데이터와 마지막 구간도 처리해야 한다. 학습·검증 분할은 데이터 누수를 막도록 데이터 성격에 맞춰 정한다.

백업의 문자 실습은 문자와 ID의 양방향 사전을 따로 저장한다. BPE 실습은 고정된 GPT-2 인코더를 사용하고, OpenWebText 준비 코드는 문서 끝 토큰을 붙인 뒤 ID를 이어 쓴다. `uint16`은 모든 ID가 0~65,535에 들어갈 때 쓸 수 있다. 토크나이저를 바꾸면 ID 범위와 배열 형식을 다시 확인하고, 인코더 버전과 파일 형식을 함께 기록한다. (원문 153792688)

```python
import struct

ids = [725, 1800, 50256]  # 실습용 ID의 마지막 값은 문서 경계를 뜻한다고 가정한다.
token_bytes = struct.pack("<3H", *ids)
assert len(token_bytes) == 6
assert list(struct.unpack("<3H", token_bytes)) == ids
```

이 예의 `<`는 작은 바이트 순서를 고정했다. 기존 `.bin`을 읽을 때는 작성 코드가 실제로 사용한 순서와 자료형에 맞춘다.

## 3. 다음 토큰을 예측하는 GPT 구조

`block_size`는 한 번에 다루는 최대 토큰 문맥, `vocab_size`는 토큰 ID 범위다. `n_layer`, `n_head`, `n_embd`가 네트워크 형태와 용량을 정한다. 원문은 LayerNorm, 미래 위치를 가리는 causal self-attention, MLP, Block의 조합으로 설명한다. (원문 153792813)

```python
def can_attend(query_position, key_position):
    return key_position <= query_position

mask = [[can_attend(q, k) for k in range(4)] for q in range(4)]
assert mask[0] == [True, False, False, False]
assert mask[3] == [True, True, True, True]
```

미래 토큰을 보지 못하게 하는 것은 생성 시점에 없는 정답을 모델이 훔쳐보지 못하게 한다. 이 Boolean 예제는 개념 설명용이며 원문의 실제 PyTorch attention 커널이 아니다.

백업은 토큰 임베딩에 위치 임베딩을 더한 뒤 블록마다 정규화, 어텐션과 잔차 덧셈, 정규화, MLP와 잔차 덧셈을 적용하는 흐름을 보인다. 블록은 `[배치, 토큰 수, 임베딩 폭]` 형태를 유지한다. 출력층에서 마지막 축이 어휘 크기로 바뀌면 각 위치와 토큰 ID의 점수를 읽을 수 있다. 이 점수는 아직 확률로 정규화되지 않은 logits다. (원문 153792813)

## 4. 설정과 재현 가능한 실험

읽은 설정 원문은 기본값을 config 파일이 덮고, 명령행 인자가 마지막에 적용되는 구조를 설명한다. (원문 153930252)

```text
기본 설정: learning_rate = 0.0006
실험 config: learning_rate = 0.0001
실행 인자: --learning_rate=0.00005
최종값: 0.00005
```

`exec()`로 Python 설정 파일을 읽으면 설정값을 검사하기 전에 파일의 코드가 실행된다. 이 방식은 애플리케이션 코드와 같은 수준으로 신뢰하는 파일에 한해 사용한다. 서비스 사용자가 편집할 설정은 TOML이나 JSON으로 읽고 허용 키, 자료형, 값 범위를 확인한다.

백업의 CLI 예에서는 설정 파일과 `--key=value`를 왼쪽부터 처리한다. 따라서 우선순위 표를 따르려면 설정 파일 인자 뒤에 CLI 조정을 배치한다. CLI 값에 리터럴 파서를 써도 별도로 실행되는 Python 설정 파일에 그 보호가 적용되지는 않는다. (원문 153930252)

## 5. 학습 루프와 체크포인트

원문 학습 장에서 `get_batch`가 토큰 파일에서 입력 `x`와 한 칸 이동한 목표 `y`를 만든다. 모델의 logits로 loss를 계산한 뒤 backward와 AdamW로 가중치를 갱신한다. `get_lr` 예시는 warmup 뒤 cosine 감쇠한다. (원문 153930355)

평가 단계에서는 `eval()`로 Dropout 같은 층의 동작을 바꾸고 gradient 기록도 별도로 끈다. gradient accumulation의 동작은 작은 배치 여러 개의 기울기를 합쳐 한 번 갱신하는 것이다. 각 미니배치가 같은 수의 유효 토큰을 담으면 손실을 누적 횟수로 나눌 수 있다. 유효 토큰 수가 다르면 토큰 수에 맞춰 가중한다. DDP 예는 중간 누적 단계마다 동기화하지 않고 마지막 단계에서만 여러 장치의 기울기를 맞춘다. (원문 153930355)

체크포인트 설명에는 모델 가중치, optimizer 상태, iteration, best validation loss, 모델 구성이 포함된다. 가중치만 저장하는 것과 중단한 학습을 이어갈 상태 저장은 다르다. (원문 153966571)

```python
state = {
    "model": "weights",
    "optimizer": "momentum-and-variance",
    "iteration": 1200,
    "best_validation_loss": 1.42,
    "config": {"block_size": 128, "learning_rate": 0.0001},
}
assert state["iteration"] > 0 and state["optimizer"]
```

값은 자료 구조를 보여주는 가짜 값이지 실제 학습 기록이 아니다. 실제 재개에는 모델·optimizer 상태 외에 난수 상태나 데이터 위치가 필요한지 구현을 확인한다.

저자 백업은 `scratch`, `resume`, GPT-2 변형에서 초기화하는 경로를 비교한다. `resume`은 저장한 모델 구성과 옵티마이저를 복원하고 같은 학습을 이어간다. 사전학습 초기화는 공개 가중치를 새로운 실험의 시작점으로 가져온다. 예컨대 레이어의 가중치 저장 축이 다르면 shape를 확인하고 맞는 텐서만 전치해 옮긴다. (원문 153966571)

## 6. 한 번의 생성은 반복 처리다

외부 호출자는 모델과 샘플링 설정으로 요청을 제출한다. 엔진은 문자열 프롬프트를 토큰 ID로 바꾸고, 요청별 상태 객체를 만든 다음 스케줄러에 넣는다. 각 반복에서 스케줄러가 이번 차례에 처리할 요청을 고르고, 모델 실행기가 계산한다. 계산한 토큰을 요청 상태에 반영하고, 종료된 요청의 출력을 모은다. 모든 요청이 끝날 때까지 반복한 뒤 토큰을 다시 문자열로 디코딩한다. 이 흐름은 원문의 엔진 초기화·요청 추가·`step()`·`generate()` 설명을 요약한 것이다. (원문 154618233)

```mermaid
flowchart LR
  A[문자열 프롬프트] --> B[토크나이저]
  B --> C[요청 상태 Sequence]
  C --> D[스케줄러가 실행 대상 선택]
  D --> E[모델 실행기가 토큰 계산]
  E --> F[요청 상태 갱신]
  F --> G{모든 요청 종료?}
  G -- 아니오 --> D
  G -- 예 --> H[토큰 디코딩과 결과 반환]
```

여러 요청을 등록한 뒤 번갈아 처리하면 요청을 따로따로 끝내고 다음 요청을 시작하는 방식과 달라진다. 동시에 배치할 요청과 토큰 수를 관리하는 스케줄링이 GPU 처리량에 영향을 준다. 단, 이 원문만으로 실제 엔진의 스케줄링 정책이나 성능 수치를 일반화할 수는 없다.

## 7. 토큰을 한 번에 하나씩 생성한다

nanoGPT의 생성 글은 학습된 모델의 마지막 위치에서 다음 토큰 점수(logits)를 가져와 샘플링하고, 새 토큰을 입력 끝에 붙여 반복하는 흐름을 설명한다. 현재 입력이 모델의 최대 문맥 길이보다 길어지면 최근 구간만 사용한다. 따라서 생성 결과는 초기 프롬프트와 직전까지 추가된 토큰, 그리고 샘플링 설정에 의존한다. (원문 153975643)

- **temperature**는 logits를 나누어 확률 분포의 뾰족함을 조절한다. 낮추면 높은 점수 후보가 상대적으로 유리해지고 높이면 후보 간 차이가 완만해진다.
- **top-k**는 점수가 높은 후보 k개 바깥을 제외한다. k=1은 매 단계 최고점 후보만 남기는 결정적 선택에 가깝고, 큰 k는 더 많은 후보를 허용한다.
- **max_new_tokens**는 프롬프트 길이가 아니라 새로 생성할 토큰 수를 제한한다.

매우 낮은 temperature나 top-k=1이 항상 더 정확한 답을 만든다는 뜻은 아니다. 이 설정은 다양성을 낮출 뿐, 사실 검증을 대신하지 않는다.

## 8. 직접 손으로 계산하는 샘플링 예

가상의 다음 토큰 점수가 `고양이: 2.0`, `강아지: 1.0`, `바나나: -1.0`이라 하자. top-k=2를 먼저 적용하면 `바나나` 후보가 제거된다. 이어 temperature를 낮추면 남은 두 후보에서 `고양이`가 선택될 확률이 더 커진다. softmax와 무작위 샘플링을 거치므로 높은 점수가 매번 반드시 선택된다고 보장되지는 않는다.

교육용 코드는 확률 계산을 구현하지 않고 선택 단계를 관찰하는 의사 코드다.

```python
def filter_top_k(scores, k):
    # scores: {token: logit}; 같은 점수에서는 사전순으로 결과를 고정한다.
    ranked = sorted(scores.items(), key=lambda item: (-item[1], item[0]))
    return dict(ranked[:k])


scores = {"고양이": 2.0, "강아지": 1.0, "바나나": -1.0}
candidates = filter_top_k(scores, 2)
assert set(candidates) == {"고양이", "강아지"}
assert candidates["고양이"] > candidates["강아지"]
```

**연습:** top-k를 1과 3으로 바꾸었을 때 후보 집합이 어떻게 달라지는지 쓰고, temperature 조정과 후보 제외가 서로 다른 조작임을 설명한다.

## 9. 생성과 학습 성능을 혼동하지 않기

저자 백업은 nanoGPT의 GPT-2 재현 기준선과 nanochat의 별도 실험 기록을 같은 파일에 수록한다. nanoGPT 평가에서 OpenWebText로 잰 손실은 공식 GPT-2가 학습에 사용한 WebText와 데이터 분포가 다를 수 있다. nanochat 예는 사전학습, 여러 턴에 적응시키는 중간 학습, 지도 미세조정, 별도 수학 과제의 강화학습을 설명한다. 그 실험의 장치, 시간과 비용은 nanoGPT 재현 결과로 옮겨 읽지 않는다. (원문 153792577)

같은 검증 텍스트를 서로 다르게 토큰화하면 토큰 한 개당 손실의 분모가 달라진다. 바이트당 비트 수를 비교할 경우 새 토큰화별 로그 손실 합계를 구하고, 동일한 평가용 원문 바이트 수로 나눈다. 패딩과 문서 구분 토큰을 포함하는 방식도 맞춘다.

```python
from math import log

total_negative_log_likelihood = 4 * log(2)  # 가상의 두 토큰 손실 합계, 자연로그 단위
original_byte_count = 8
bits_per_byte = total_negative_log_likelihood / log(2) / original_byte_count
assert bits_per_byte == 0.5
```

## 10. 개념을 보여주는 최소 요청 루프

아래 Python 코드는 실행기와 스케줄러를 함수로 표현한 교육용 의사구현이다. 모델 계산은 결정적인 가짜 함수를 사용한다.

```python
def generate(prompts, run_one, max_steps=8):
    # 각 요청은 입력 토큰과 생성 토큰을 따로 보관한다.
    active = [
        {"prompt": prompt, "generated": [], "finished": False}
        for prompt in prompts
    ]

    for _ in range(max_steps):
        batch = [request for request in active if not request["finished"]]
        if not batch:
            break

        # 실제 엔진에서는 여기에서 스케줄러와 GPU 실행기가 협력한다.
        for request in batch:
            token = run_one(request["prompt"], request["generated"])
            request["generated"].append(token)
            request["finished"] = token == "<eos>"

    return [request["generated"] for request in active]


def fake_model(prompt, generated):
    # 단어 두 개를 낸 다음 종료 토큰을 반환하는 시험용 모델.
    tokens = ["답", "입니다", "<eos>"]
    return tokens[min(len(generated), len(tokens) - 1)]


assert generate(["질문 A", "질문 B"], fake_model) == [
    ["답", "입니다", "<eos>"],
    ["답", "입니다", "<eos>"],
]
```

### 확인 질문

1. `active`를 한 요청으로 바꾸면 어떤 동작은 검증할 수 없게 되는가?
2. `max_steps`만으로 길이를 제한할 때 모델의 종료 토큰 처리와 어떤 차이가 있는가?
3. 실제 배치 추론에서 요청별 완료 시점이 다르면 끝난 요청을 어떻게 빼야 할까?

**해설:** 첫 질문은 요청 간 상태 격리를 확인한다. 둘째는 안전장치인 반복 상한과 정상 완료 조건이 다르다는 점을 확인한다. 셋째는 완료 요청을 배치에서 제거하거나, 스케줄러가 관리하는 대기열·활성 집합을 갱신해야 함을 설명하면 된다. 이 예제의 가짜 토큰과 순차 반복은 원문 구현과 다르다.

## 11. 처리량과 지연 시간은 다른 지표다

- **지연 시간**은 한 요청이 결과를 받기까지 걸리는 시간이다.
- **처리량**은 일정 시간에 처리한 토큰 또는 요청 수다.
- **Prefill**은 입력 프롬프트를 모델에 넣어 내부 상태를 계산하는 단계다.
- **Decode**는 다음 토큰을 반복해서 생성하는 단계다.
- **MFU**(Model FLOPs Utilization)는 측정된 계산량을 하드웨어의 기준 최대 계산량과 비교한 추정치다.

MFU 하나로 제품 체감 성능을 결론 내리지 않는다. 짧은 프롬프트와 긴 프롬프트, 동시 요청 수, GPU 종류, 정밀도, 컴파일 준비 시간을 함께 기록해야 비교할 수 있다. 높은 처리량이 각 요청의 지연 시간 감소를 뜻하지도 않는다.

## 12. 성능 도구 네 가지를 구분하기

### `torch.compile`

PyTorch 그래프를 컴파일해 반복 계산의 실행을 최적화할 수 있다. 첫 실행에는 컴파일 비용이 생기므로 준비 시간을 워밍업 시간과 분리해 기록한다. 실제 속도 향상은 모델·연산·PyTorch 버전·장치에 따라 측정해야 한다. 원문에 있는 “2배 이상” 같은 수치는 모든 환경에 적용되는 보장값이 아니다. (원문 153975856)

### Flash Attention 계열 경로

어텐션 중간값의 메모리 이동을 줄이는 최적화다. API 이름만 같다고 모든 GPU와 입력에서 같은 커널이 사용되는 것은 아니다. 실제 적용 여부와 메모리·속도는 프레임워크 버전과 장치에서 확인한다. (원문 153975856)

### 자동 혼합 정밀도와 `GradScaler`

원문은 학습 상황에서 AMP와 `GradScaler`를 설명한다. `autocast`는 지원하는 연산의 계산 정밀도를 선택하고, `GradScaler`는 특히 FP16 학습에서 작은 gradient가 0으로 사라지는 문제를 줄인다. BF16은 지수 범위가 넓어 대개 scaler가 필요하지 않지만, 장치와 학습 코드 설정을 확인해야 한다. 추론 코드에 학습용 scaler를 무조건 추가하지 않는다. (원문 153975856)

### MFU 측정

원문은 모델 구조의 근사 FLOPs와 반복 시간으로 MFU를 추산하는 예를 든다. FLOPs 정의, 시퀀스 길이, forward/backward 포함 여부, GPU 피크 산정이 달라지면 숫자도 달라진다. 학습 로그에는 MFU뿐 아니라 loss, 토큰 수, 반복 시간, 배치·누적 설정도 함께 보관한다. (원문 153975856)

## 13. 내 환경에서 비교 실험 설계하기

모델 체크포인트와 입력 데이터를 고정한다. 바꾸는 조건은 한 번에 하나씩 둔다. 예를 들면 `compile=False/True` 또는 기본 attention/가속 경로를 비교한다. 워밍업 5회 뒤 같은 설정으로 여러 번 측정하고 중앙값을 기록한다. 이는 이 장에서 제안하는 재현 실습 절차이며, 인용한 글의 실험 수치가 아니다.

GPU 연산만 비교하려면 같은 스트림에 기록한 장치 이벤트의 경과 시간을 쓴다. 호스트 시계로 전체 시간을 잴 때는 측정 시작과 끝에서 해당 장치 작업이 완료되기를 기다린다. 표에 장치 연산 시간과 전체 경과 시간 중 어느 쪽을 썼는지 적는다.

| 조건 | 워밍업 후 반복 시간 중앙값 | 토큰/초 | 최대 GPU 메모리 | 결과 |
| --- | ---: | ---: | ---: | --- |
| 기준 실행 | 직접 측정 | 직접 측정 | 직접 측정 | loss와 출력 확인 |
| 한 옵션 변경 | 직접 측정 | 직접 측정 | 직접 측정 | 동일 입력 비교 |

이 표의 칸은 실험 결과가 들어갈 자리다. 숫자를 채워 넣기 전에는 성능 개선을 주장하지 않는다.

## 완료 기준

- 프롬프트가 Sequence 상태가 되어 생성 후 다시 디코딩되는 흐름을 그림 없이 설명한다.
- `generate`의 종료 조건과 `step`이 맡는 역할을 구분한다.
- 처리량, 요청 지연 시간, MFU가 각각 답하는 질문을 예로 든다.
- `compile`, attention 커널, 혼합 정밀도를 하나씩 바꾸는 비교표를 작성한다.
- 환경과 실측 데이터 없이 성능 숫자를 일반화하지 않는다.
- 같은 학습 데이터의 micro-batch에서 유효 토큰이 각각 2개와 6개면 두 배치의 평균 손실을 그대로 반씩 합쳐도 될까? **해설.** 토큰마다 같은 가중치를 주려면 두 평균을 각각 `2/8`, `6/8`로 가중한다.

## 용어

| 용어 | 뜻 |
| --- | --- |
| 요청 상태 | 한 생성 요청의 입력 토큰, 생성 토큰, 종료 여부를 추적하는 데이터 |
| 스케줄러 | 다음 실행 묶음에 넣을 요청을 선택·관리하는 구성 요소 |
| 모델 실행기 | 선택된 입력으로 실제 모델 계산을 수행하는 구성 요소 |
| 워밍업 | 측정에 앞서 컴파일·캐시 등 첫 실행 영향을 줄이는 준비 실행 |
| FP16/BF16/FP32 | 16비트·brain floating point 16비트·32비트 부동소수점 형식 |
| MFU | 이론상 계산 성능과 실측을 비교한 모델 계산 활용도 추정치 |

## 출처와 확인 범위

- [154618233: nano-vLLM LLMEngine, `generate` 반복과 요청 등록](https://lvynote.blog.csdn.net/article/details/154618233) — 본문을 열어 읽었다.
- [154618314: nano-vLLM 프로젝트와 장 목록](https://lvynote.blog.csdn.net/article/details/154618314) — 목차·프로젝트 소개만 확인했다.
- [153975643: nanoGPT 텍스트 생성과 자동회귀 샘플링](https://lvynote.blog.csdn.net/article/details/153975643) — 본문을 열어 읽었다.
- [153975856: nanoGPT 성능·효율 도구](https://lvynote.blog.csdn.net/article/details/153975856) — 코드 예시와 성능 도구 설명을 읽었다.
- [153966571 · 체크포인트](https://lvynote.blog.csdn.net/article/details/153966571), [153930355 · 학습 루프](https://lvynote.blog.csdn.net/article/details/153930355), [153930252 · 설정](https://lvynote.blog.csdn.net/article/details/153930252) — CSDN 일부와 위 표의 해당 저자 백업 전체를 확인했다.
- [153792813 · GPT 구조](https://lvynote.blog.csdn.net/article/details/153792813), [153792688 · 토큰화](https://lvynote.blog.csdn.net/article/details/153792688), [153792577 · 실험 기록](https://lvynote.blog.csdn.net/article/details/153792577) — CSDN 일부와 위 표의 해당 저자 백업 전체를 확인했다.

다른 X-Plore 자료를 읽은 것처럼 인용하지 않는다. 이 글의 가짜 모델과 실험 절차는 읽은 원문과 구별해 작성한 교육 예제다.

원문 출처: CSDN 블로그 lvy-. 확인한 원문 페이지의 저작권 표시는 CC BY-SA 4.0을 요구하며 원문 URL·표시를 함께 남기도록 한다. 이 한국어 해설은 원문을 재구성한 2차 학습 자료이며 동일한 저작자 표시와 동일조건변경허락을 유지한다.
