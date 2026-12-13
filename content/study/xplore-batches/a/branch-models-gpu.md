---
title: "모델과 GPU 심화 경로: 자동미분에서 추론 병목까지"
description: "PyTorch, nanoGPT, nano-vLLM, CUDA 원문을 이어 읽고 텐서·어텐션·KV 캐시·GPU 메모리 접근을 실습한다."
stage: branch-models-gpu
order: 11
kind: 심화 경로
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, pytorch, inference, cuda]
parent: "[[01. Projects/X-Plore/X-Plore MOC]]"
source_ids: [152936468, 153792688, 153792813, 154618233, 154618314, 155076489, 155168784]
created: 2026-12-13
---

# 모델과 GPU 심화 경로: 자동미분에서 추론 병목까지

작은 신경망의 입력과 출력이 어떻게 연결되는지 먼저 계산합니다. 그다음 토큰을 받아 다음 토큰을 내는 모델과, 여러 요청에 GPU 시간을 나누는 추론 엔진을 차례로 읽습니다. 각 절의 `assert`는 입력을 바꿔도 검증 기준이 분명하도록 붙였습니다. PyTorch가 필요한 예제를 제외한 Python 코드는 표준 라이브러리만 사용합니다.

## 1. 텐서와 자동미분

X-Plore의 비교 글은 PyTorch에서 텐서 계산·모델 정의·학습을 직접 구성하는 방식과, Hugging Face Transformers에서 모델과 토크나이저 등 이미 구현된 구성 요소를 가져와 쓰는 방식을 비교합니다. 원문의 TensorFlow 관련 설명은 글이 쓰인 시점의 예시입니다. 여기서는 PyTorch로 기울기를 직접 확인합니다. [lvy-의 PyTorch·Transformers 비교](https://lvynote.blog.csdn.net/article/details/152936468) · [PyTorch 자동미분 가이드](https://docs.pytorch.org/tutorials/beginner/basics/autogradqs_tutorial.html)

텐서에서 `shape`는 각 축의 크기입니다. 여러 입력을 묶은 선형층에서는 `X`의 모양이 `[배치 크기, 입력 특성 수]`, 가중치 `W`의 모양이 `[입력 특성 수, 출력 특성 수]`라면 `X @ W`의 모양은 `[배치 크기, 출력 특성 수]`입니다. 여기에 편향을 더해 예측값을 얻습니다. PyTorch의 `nn.Linear`는 가중치를 `[출력 특성 수, 입력 특성 수]`로 저장해 내부적으로 전치한 형태를 사용합니다.

자동미분은 순전파에서 만들어진 연산 관계를 거꾸로 따라가면서 연쇄법칙을 적용합니다. 예를 들어 `prediction = w * x + b`에 제곱 오차 `loss = (prediction - target) ** 2`를 적용하면 `w`의 기울기는 `2 * (prediction - target) * x`입니다. `b`에 대해서는 마지막 곱이 1입니다. 같은 순전파 결과를 반복 역전파하는 대신 학습 반복마다 새 예측과 손실을 계산하고, 누적이 의도되지 않았다면 이전 기울기를 초기화합니다.

### 예제 · 가중치 한 번 갱신하기

```python
x, target = 3.0, 7.0
w, b = 1.0, 1.0
error = w * x + b - target
dw, db = 2 * error * x, 2 * error
assert (dw, db) == (-18.0, -6.0)

step = 0.05
w -= step * dw
b -= step * db
assert abs((w * x + b - target) ** 2) < 1e-12
```

이 입력에서는 예측값이 `-step * (x * dw + db) = 3`만큼 오르도록 학습률을 골랐습니다. 여러 샘플을 학습하거나 입력과 학습률을 바꾸면 한 번의 갱신으로 오차가 0이 되지 않을 수 있습니다.

같은 초기값을 PyTorch로 확인하려면 설치된 환경에서 다음 코드를 실행합니다.

```python
import torch

w = torch.tensor(1.0, requires_grad=True)
b = torch.tensor(1.0, requires_grad=True)
loss = (w * 3.0 + b - 7.0).square()
loss.backward()
assert (w.grad.item(), b.grad.item()) == (-18.0, -6.0)
```

**확인 문제** 입력이 `x=0`이면 어느 매개변수에 기울기가 남을까요? **답** 이 가중치의 영향이 0이므로 `dw`가 0입니다. 편향에는 `2 * (b - target)`가 남습니다.

## 2. 토큰화와 작은 Transformer

nanoGPT의 데이터 전처리 원문은 문자 단위 예제와 GPT-2 계열의 BPE를 비교합니다. BPE는 훈련 코퍼스에서 자주 만나는 인접 기호 쌍을 하나의 토큰 후보로 병합합니다. GPT-2의 바이트 수준 BPE는 바이트를 기본 기호로 표현합니다. 토큰화할 때는 학습된 병합 우선순위를 적용하고, 설정에 따라 특수 토큰을 처리합니다. 모델에 토큰 ID `[12, 9, 4]`를 넣었다면 다음 토큰 맞히기 데이터에서는 앞의 `[12, 9]`를 입력, 한 칸 옮긴 `[9, 4]`를 정답으로 두는 식입니다. 문서나 데이터 분할의 경계를 먼저 세워 검증 샘플이 학습에 섞이지 않게 합니다. [저자 백업의 전처리·토큰화 장](https://github.com/lvy010/lvynote/blob/049980ebf8ccbf54554d51de6441da3882179459/note/%E6%9C%BA%E5%99%A8%E5%AD%A6%E4%B9%A0/nano-gpt/1.md) · [CSDN 색인 ID 153792688](https://lvynote.blog.csdn.net/article/details/153792688)

nanoGPT의 구조 글은 토큰 임베딩과 위치 임베딩을 합친 뒤, 여러 GPT 블록을 지나 어휘별 점수인 **로짓**을 출력하는 흐름을 보여 줍니다. 한 블록에서는 정규화 뒤의 어텐션과 MLP가 각각 잔차 연결을 통해 입력에 합쳐집니다. 인과 어텐션에서는 위치 `i`의 질의 `Q[i]`가 위치 `0`부터 `i`까지의 키 `K`만 참조합니다. 키와 질의의 내적을 `sqrt(헤드 차원)`으로 나누고, 허용된 위치에서 소프트맥스를 계산한 뒤 값 `V`를 가중 평균으로 읽습니다. 학습 시에는 다음 토큰 정답이 점수 계산에 미리 들어가지 않도록 마스크합니다. [저자 백업의 GPT 모델 구조 장](https://github.com/lvy010/lvynote/blob/049980ebf8ccbf54554d51de6441da3882179459/note/%E6%9C%BA%E5%99%A8%E5%AD%A6%E4%B9%A0/nano-gpt/2.md) · [CSDN 색인 ID 153792813](https://lvynote.blog.csdn.net/article/details/153792813)

### 예제 · 미래 위치의 큰 점수 가리기

스칼라 한 개를 사용하는 어텐션 헤드의 한 행을 계산합니다. 이미 계산된 점수와 값으로 마스크의 영향을 검증합니다.

```python
from math import exp, isclose

def causal_read(scores, values, position):
    allowed = scores[:position + 1]
    peak = max(allowed)
    weights = [exp(score - peak) for score in allowed]
    return sum(weight * value for weight, value in zip(weights, values)) / sum(weights)

values = [10, 20, 999]
assert causal_read([0, 99, 1000], values, 0) == 10
assert isclose(causal_read([0, 0, 1000], values, 1), 15)
```

**확인 문제** 위치 1의 첫 두 점수가 같을 때, 세 번째 점수 1000이 왜 결과에 영향이 없을까요? **답** 인과 마스크 때문에 소프트맥스의 정규화와 값의 합산에 위치 0과 1만 참여합니다.

더 읽기 · [데이터 준비와 nanochat 토크나이저](./nanochat-from-data-to-tokenizer.md) · [nanoGPT 학습과 생성의 단계별 해설](./nano-inference.md)

## 3. 추론·KV cache·배칭

nano-vLLM의 소개 글 `154618314`는 시스템 구성과 장 목록을 보여 줍니다. 실제 내부 동작은 CSDN의 엔진 편에서 `add_request`, `step`, `generate`의 관계를 확인하고, 동일 저자의 고정 리비전 백업에서 시퀀스·스케줄러·블록 관리자 이하의 설명을 대조했습니다. 원문에 섞인 의사 코드와 현재 구현의 동작을 동일하게 간주하지 않습니다. [CSDN nano-vLLM 소개](https://lvynote.blog.csdn.net/article/details/154618314) · [엔진 원문 154618233](https://lvynote.blog.csdn.net/article/details/154618233) · [저자 백업 장 목록](https://github.com/lvy010/lvynote/blob/049980ebf8ccbf54554d51de6441da3882179459/note/%E6%9C%BA%E5%99%A8%E5%AD%A6%E4%B9%A0/nano-vllm/0.md)

| 원문의 구성 요소 | 요청을 처리할 때 하는 일 |
| --- | --- |
| LLM 엔진 | 프롬프트를 토큰화해 등록하고, 스케줄링과 모델 실행을 한 단계씩 반복한 뒤 완료된 토큰을 디코딩합니다. |
| 시퀀스 | 프롬프트와 생성 토큰, 현재 상태, 캐시 블록 목록을 요청별로 보관합니다. |
| 스케줄러 | 대기 중인 요청과 실행 중인 요청 가운데 이번 단계에 처리할 것을 고릅니다. 토큰 수와 캐시 블록 한도를 고려합니다. |
| KV 캐시 블록 관리자 | 토큰 위치를 고정 크기 블록에 매핑합니다. 재사용할 수 있는 접두부 블록과 참조 횟수를 관리하고, 요청이 끝나면 그 요청의 참조를 해제합니다. |
| 모델 실행기 | 가중치를 올리고 선택된 시퀀스 배치를 모델에 전달합니다. 백업 글은 GPU 간 텐서 병렬화와 반복 호출의 CUDA Graph 사용을 함께 설명합니다. |
| 신경망 레이어 | 어텐션과 MLP 등의 순전파로 새 은닉 표현을 계산하고 출력층에서 어휘별 로짓을 만듭니다. |
| 추론 컨텍스트 | 이번 단계의 프리필 여부, 실제 캐시 슬롯을 가리키는 매핑, 블록 테이블, 시퀀스 길이처럼 동적으로 달라지는 정보를 레이어에 전달합니다. |
| 토큰 샘플러 | 온도 등 생성 설정에 따라 로짓에서 다음 토큰 ID를 선택합니다. 엔진은 그 ID를 해당 요청의 시퀀스에 붙입니다. |

프리필은 프롬프트의 각 토큰을 처리해 어텐션 레이어마다 키와 값을 캐시에 넣고 첫 생성 토큰에 필요한 출력을 준비합니다. 디코드에서는 직전에 생성한 토큰을 입력해 각 레이어에서 그 위치의 질의·키·값을 계산합니다. 새 키와 값을 캐시에 추가하고, 현재 질의는 이전 위치와 현재 위치의 키와 값을 사용합니다. 덕분에 과거 토큰의 키와 값을 매번 계산하지 않아도 되지만, 길어지는 캐시를 읽는 비용과 저장 공간은 계속 필요합니다. 연속 배칭은 요청이 끝난 뒤 그 자리에서 다른 요청을 받아 워커를 채울 수 있습니다. 긴 프롬프트가 들어올 때에는 첫 토큰까지의 대기와 기존 요청의 토큰 간 지연을 함께 살펴야 합니다. [저자 백업의 스케줄러](https://github.com/lvy010/lvynote/blob/049980ebf8ccbf54554d51de6441da3882179459/note/%E6%9C%BA%E5%99%A8%E5%AD%A6%E4%B9%A0/nano-vllm/3.md) · [KV 블록 관리자](https://github.com/lvy010/lvynote/blob/049980ebf8ccbf54554d51de6441da3882179459/note/%E6%9C%BA%E5%99%A8%E5%AD%A6%E4%B9%A0/nano-vllm/4.md) · [추론 컨텍스트](https://github.com/lvy010/lvynote/blob/049980ebf8ccbf54554d51de6441da3882179459/note/%E6%9C%BA%E5%99%A8%E5%AD%A6%E4%B9%A0/nano-vllm/7.md)

### 예제 · 블록 수와 캐시 메모리 계산

보통의 어텐션에서 토큰 한 개의 KV 데이터는 `레이어 수 × 2(K·V) × KV 헤드 수 × 헤드 차원 × 원소당 바이트`입니다. 아래 계산은 레이어 간 설정이 같고, 모든 KV를 같은 장치에 저장하며, 블록의 메타데이터·가중치·중간 텐서 비용은 별도로 보는 예입니다. 그룹드 쿼리 어텐션에서는 질의 헤드 수 대신 **KV 헤드 수**를 넣습니다.

```python
def reserve_kv(tokens, *, layers, kv_heads, head_dim, value_bytes, block_tokens):
    bytes_per_token = layers * 2 * kv_heads * head_dim * value_bytes
    blocks = (tokens + block_tokens - 1) // block_tokens
    return blocks, blocks * block_tokens * bytes_per_token

params = dict(layers=32, kv_heads=8, head_dim=128, value_bytes=2, block_tokens=16)
assert reserve_kv(1024, **params) == (64, 128 * 1024 ** 2)
assert reserve_kv(23, **params) == (2, 4 * 1024 ** 2)
assert reserve_kv(31, **params) == (2, 4 * 1024 ** 2)
```

**확인 문제** 길이 23과 31의 두 요청이 처음 16개 토큰을 정확히 공유합니다. 그 블록 하나가 재사용 가능하다고 가정할 때 필요한 물리 블록은 몇 개일까요? **답** 시퀀스별 계산은 2블록이지만 공유하는 물리 블록 하나를 한 번만 세어 3블록입니다. 이 설정에서는 6 MiB입니다. 실제 공유 가능 여부에는 모델·설정·토큰 접두부와 서비스의 캐시 격리 정책도 관여합니다.

## 4. CUDA·프로파일링·커널

CUDA의 행렬 전치 원문은 GPU 메모리 계층과 주소 접근을 함께 설명합니다. 한 번에 실행되는 워프의 스레드가 인접 원소를 읽으면 요청들이 적은 메모리 구간에 모이기 쉽습니다. 전치는 읽기 또는 쓰기 쪽 주소가 멀어지기 쉽습니다. 타일을 공유 메모리에 올려 읽기와 쓰기의 방향을 바꿔 보고, 공유 메모리의 열 접근에서 여러 스레드가 같은 뱅크의 다른 주소에 몰리는지도 확인합니다. 원문의 패딩 사례는 특정 타일과 주소 배치의 사례입니다. [CUDA 메모리와 전치 원문 155076489](https://lvynote.blog.csdn.net/article/details/155076489) · [NVIDIA CUDA 최적화 가이드](https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/)

성능 분석 글은 CPU 병렬 버전, GPU 포팅과 공유 메모리 리덕션, 메모리 접근과 리덕션 구조를 조정한 버전을 비교합니다. 글에 나온 점유율과 워프 정체 지표는 원인을 좁힐 단서입니다. 먼저 복사 시간과 계산 시간을 분리하고, 처리량이 떨어지는 커널을 찾은 후 병목 가설을 하나씩 바꾸어 비교합니다. 비동기 커널의 시간은 완료를 기다리지 않은 호스트 시계만으로 재기 어렵습니다. 반복 실행의 워밍업을 분리하고 CUDA 이벤트나 프로파일러를 이용합니다. [Nsight 성능 분석 원문 155168784](https://lvynote.blog.csdn.net/article/details/155168784)

### 예제 · 연속 접근과 간격 접근을 모형으로 비교

스레드 네 개와 원소 네 개당 하나의 가상 메모리 구간을 가정합니다. 실제 장치의 워프 크기, 정렬, 캐시 효과 대신 주소가 몇 구간에 흩어지는지만 셉니다.

```python
def segments(addresses, segment_width=4):
    return len({address // segment_width for address in addresses})

assert segments([0, 1, 2, 3]) == 1
assert segments([0, 4, 8, 12]) == 4
assert segments([1, 2, 3, 4]) == 2
```

**확인 문제** 두 연속 접근의 구간 수가 다른 이유는 무엇일까요? **답** `[1, 2, 3, 4]`가 구간 경계를 지나기 때문입니다. 실제 커널에서도 같은 메모리 명령에서 스레드들이 읽는 주소의 간격과 시작 주소의 정렬을 함께 확인합니다.

### 남길 결과물 · 측정 비교표

GPU가 있다면 모델·정밀도·프롬프트 집합·생성 한도·장비와 엔진 설정을 고정합니다. 클라이언트의 동시 요청 수를 1·4·8로 바꾸어 비교합니다. 각 조건에서 처음에 그 수만큼 요청을 보내고, 요청 하나가 끝날 때마다 다음 프롬프트를 보내 같은 집합을 모두 처리합니다. 스트리밍 측정에서는 요청 ID별로 제출 시각과 첫 토큰 도착 시각을 기록합니다. 토큰 간 지연은 **같은 요청** 안에서 연속한 두 토큰의 도착 간격으로 잽니다. 스트림이 여러 토큰을 합친 청크만 제공하면 청크 간격을 별도 지표로 적습니다. 완성된 응답만 받는 호출에서는 총 응답 시간만 직접 잴 수 있습니다. 처리량은 관측한 전체 출력 토큰 수를 같은 구간의 시간(초)으로 나눈 값입니다. 사용한 GPU 메모리 지표가 할당량인지 예약량인지도 기록합니다. 장비가 없다면 예제의 블록과 주소를 계산한 설명을 남깁니다.

더 읽기 · [CUDA의 실행 모델과 성능 최적화](../b/cuda-programming.md) · [CUTLASS로 보는 GPU 행렬 곱](../b/cutlass-gemm.md)

## 출처와 번역 범위

PyTorch·Transformers 비교, nano-vLLM 엔진, CUDA 전치·프로파일링은 CSDN에 공개된 설명을 읽었습니다. 접힌 원문 코드 대신 공개 저자 백업과 공식 문서를 참고했습니다. nanoGPT의 BPE와 GPT 구조는 저자의 고정 리비전 Markdown을 바탕으로 한국어로 해설했습니다. 구성 요소 이름과 원문 ID는 출처를 따라갈 수 있게 남겼습니다. 각 예제와 확인 문제는 이 글을 위해 작성했습니다. CSDN 원저자 lvy-의 기사에는 CC BY-SA 4.0 표시가 있습니다. [lvy010 X-Plore](https://github.com/lvy010/X-Plore) · [CC BY-SA 4.0 라이선스](https://creativecommons.org/licenses/by-sa/4.0/deed.ko)
