---
title: "nanochat의 첫 파이프라인: 웹 문서에서 BPE 토크나이저까지"
description: nanochat 소개 본문을 바탕으로 데이터 준비, Rust BPE 토크나이저, 토큰 평가와 재현성 있는 실습 계획을 공부한다.
stage: nanochat-data-tokenizer
order: 30
kind: 원문 기반 입문 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, llm, tokenizer, bpe, nanochat, data-pipeline]
source_ids: [153792363]
coverage_status: complete
sources-read: [153792363]
---

# nanochat의 첫 파이프라인: 웹 문서에서 BPE 토크나이저까지

## 먼저 이름과 범위를 정확히 잡기

이 CSDN 글의 제목은 `[nanoGPT]`로 시작하지만, 본문은 Karpathy의 **nanochat** 프로젝트와 `karpathy/nanochat` 저장소, FineWeb-EDU 데이터, Rust BPE 토크나이저 설치·평가를 설명한다. nanoGPT와 nanochat은 이름이 비슷해도 같은 프로젝트로 보면 안 된다. 이 노트는 실제 본문이 다루는 nanochat만 정리한다. [153792363](https://lvynote.blog.csdn.net/article/details/153792363)

본문은 nanochat을 데이터 처리부터 모델 학습과 추론 UI까지 이어지는 소규모 LLM 학습용 풀스택 프로젝트로 소개한다. 구체적으로 토크나이저, 사전학습, 중간학습, SFT, 선택적 GRPO, KV cache 추론, 간단한 Python 도구 실행, 웹 채팅 UI와 평가 보고서 같은 구성요소를 언급한다. 하지만 본문에서 상세히 다루는 실제 절차는 환경 준비와 데이터 다운로드, 토크나이저 학습·평가까지다. 아래의 모델 학습 단계는 개요 수준으로만 설명한다. [153792363](https://lvynote.blog.csdn.net/article/details/153792363)

## 선행 지식

- 텍스트 파일과 데이터셋이 무엇인지
- Python 가상 환경과 패키지 설치의 기본 개념
- 문자열이 토큰 ID의 배열로 바뀐다는 개념
- GPU 학습은 시간·메모리·클라우드 비용이 든다는 점

## 1. LLM 학습을 데이터에서 시작하는 이유

모델은 원시 문장을 그대로 계산하지 않는다. 먼저 데이터 수집·정리·분할을 하고, tokenizer가 텍스트를 token ID 시퀀스로 바꾼다. 그 ID 배열이 모델이 처리하는 입력 단위가 된다. 토크나이저는 모델 입력 형식의 일부이기 때문에 학습과 추론에서 호환되는 토크나이저를 사용해야 한다. 본문은 프로젝트의 큰 흐름을 원시 텍스트 처리 → 숫자화 → 학습 orchestration → 텍스트 생성으로 설명한다. [153792363](https://lvynote.blog.csdn.net/article/details/153792363)

```mermaid
flowchart LR
  D[원시 텍스트 데이터] --> S[분할·섞기·저장]
  S --> T[Tokenizer 학습/인코딩]
  T --> I[Token ID 시퀀스]
  I --> P[사전학습: 다음 token 예측]
  P --> F[SFT 등 후속 학습]
  F --> R[추론·대화 인터페이스]
```

본문은 FineWeb-EDU를 nanochat 예제의 사전학습 데이터로 언급하고, Hugging Face `datasets.load_dataset()` 방식 대신 간단히 분할한 Parquet 파일을 내려받는 방식을 선택했다고 전한다. 이는 해당 프로젝트 설명자의 설계 선택을 옮긴 것으로, 모든 데이터 파이프라인에 Parquet shard가 더 낫다는 보편 결론은 아니다. [153792363](https://lvynote.blog.csdn.net/article/details/153792363)

## 2. 학습 데이터를 분할하고 관리하기

본문에 따르면 예제 데이터는 여러 Parquet shard로 구성되며, 학습할 분할 개수에 따라 필요한 데이터를 내려받는다. 예시는 다음 형태다.

```bash
python -m nanochat.dataset -n 240
```

본문은 해당 실행이 데이터를 `~/.cache/nanochat` 아래에 저장한다고 설명한다. 이는 글에서 소개한 당시 CLI·기본 경로다. 현재 코드 버전의 옵션과 실제 캐시 위치는 실행 전 저장소 문서와 `--help` 출력으로 확인해야 한다. 또한 내려받는 데이터의 출처, 라이선스, 개인정보/유해 문서 필터, train/eval 분리 기준도 별도로 검토해야 한다. [153792363](https://lvynote.blog.csdn.net/article/details/153792363)

**왜 분할 데이터인가?** 데이터를 여러 조각으로 나눠 저장하면, 작업 단위로 내려받거나 순회하기 쉬워질 수 있다. 본문은 shard를 간편하게 무작위 섞어 저장해 빠르게 접근하는 설계를 소개한다. 다만 분할 크기나 셔플 방식이 학습 샘플의 독립성, 데이터 중복, 평가 누수 문제를 해결해주지는 않는다. 데이터셋 구축 시 중복 검사와 평가 데이터 격리는 따로 설계해야 한다. (후반은 학습용 일반 설명)

## 3. 토크나이저: 문자열을 token ID로

### BPE의 역할

byte-level BPE 계열 토크나이저는 입력을 일정한 기초 단위로 나눈 뒤, 자주 함께 나타나는 조각들을 병합해 vocabulary를 학습한다. 문장 전체를 한 token으로 저장하지 않으므로, 학습에서 자주 나온 단어·부분 문자열은 더 적은 토큰으로 표현될 수 있다. 본문은 nanochat이 정규식 기반 사전 분할과 byte-level BPE를 사용한다고 소개한다. [153792363](https://lvynote.blog.csdn.net/article/details/153792363)

가령 다음 문자열이 있다고 하자.

```text
data pipeline data
```

실제 token 경계는 학습한 vocabulary와 규칙에 따라 달라진다. 같은 문자열도 토크나이저 버전이 다르면 다른 ID 배열이 될 수 있다. 이 예시는 경계를 상상하기 위한 것이며 nanochat이 정확히 어떤 token ID를 내는지 나타내지 않는다.

### 왜 Rust 구현을 사용한다고 설명하는가?

본문은 프로젝트가 학습 시 Rust로 작성된 tokenizer를 사용한다고 설명한다. 저자는 Python 구현은 느리고 Hugging Face tokenizer는 해당 목적에 비해 복잡하다고 판단해 Rust 구현을 만들었다고 전한다. 본문은 학습/평가에 이 Rust tokenizer를 사용하고 추론 단계에서는 OpenAI `tiktoken`을 이용한다고 적는다. 이 도구 선택과 호환 동작은 프로젝트 버전별 사실이므로, 실제 사용하는 checkout에서 학습/추론 tokenizer가 같은 vocabulary와 규칙을 공유하는지 확인해야 한다. [153792363](https://lvynote.blog.csdn.net/article/details/153792363)

본문은 Rust 설치 후 `maturin develop --release`로 Python 환경에서 Rust extension을 빌드하는 예를 보여준다. 예시 명령은 당시 문서의 개념을 설명하기 위한 인용 범위이며, 운영체제·Rust toolchain·uv·Python 버전에 따라 추가 설정이 필요할 수 있다. 외부 설치 스크립트를 실행하기 전에 공식 배포 방법과 스크립트 내용을 확인한다. [153792363](https://lvynote.blog.csdn.net/article/details/153792363)

## 4. vocabulary 크기와 tokenizer 평가

본문은 기본 vocabulary 크기를 `2^16 = 65,536`으로 설명하고, 약 20억 문자 규모를 tokenizer 학습에 사용했다고 기술한다. 또한 약 1분의 학습 시간과 문자/token 압축률 약 4.8, GPT-2·GPT-4 tokenizer와의 비교 결과를 보고한다. 이 값은 원문이 제시한 특정 실행/데이터 조건의 주장이고, 이 노트에서 재현하거나 독립 검증한 결과가 아니다. 하드웨어·언어 분포·데이터 전처리·평가 지표가 바뀌면 결과가 달라진다. [153792363](https://lvynote.blog.csdn.net/article/details/153792363)

평가를 설계할 때는 평균 압축률만 보지 않는다.

| 평가 항목 | 살펴볼 질문 |
| --- | --- |
| 평균 tokens/character | 같은 말뭉치에서 대략 얼마나 압축되는가? |
| 언어별 결과 | 한국어·영어·중국어가 균형 있게 표현되는가? |
| 코드와 수식 | 기호·들여쓰기·수식이 과도하게 쪼개지지 않는가? |
| 희귀 문자열 | URL·식별자·오타 등을 인코딩/디코딩할 수 있는가? |
| 가역성 | `decode(encode(text))`가 기대한 문자열을 복원하는가? |
| 특수 token | 대화 구분자와 제어 token이 일반 텍스트와 충돌하지 않는가? |

### 직접 만든 작은 평가 코드

아래 코드는 특정 라이브러리에 종속되지 않은 개념 예시다.

```python
def evaluate_tokenizer(texts, tokenizer):
    total_chars = 0
    total_tokens = 0
    roundtrip_failures = []

    for text in texts:
        token_ids = tokenizer.encode(text)
        decoded = tokenizer.decode(token_ids)
        total_chars += len(text)
        total_tokens += len(token_ids)
        if decoded != text:
            roundtrip_failures.append(text)

    chars_per_token = total_chars / total_tokens if total_tokens else 0
    return {
        "chars_per_token": chars_per_token,
        "roundtrip_failure_count": len(roundtrip_failures),
    }
```

이 지표도 tokenizer 품질 전체를 대변하지 않는다. 학습 데이터에만 좋은 압축 결과를 보이는 과적합 현상을 막기 위해, 별도 검증 문장과 여러 언어·도메인의 평가 묶음을 준비한다.

## 5. 설치와 실행을 재현 가능한 학습 과제로 바꾸기

본문이 소개하는 빠른 시작은 저장소 복제, `uv` 환경 준비, 의존성 설치, Rust/Cargo 설치, tokenizer extension 빌드, 데이터 다운로드 순서다. 여기서 강조할 학습 포인트는 명령 자체보다 다음의 재현 기록이다.

```text
프로젝트 URL / commit: ______________________
OS / Python / Rust: _________________________
uv와 package lock 상태: _____________________
GPU 모델 / VRAM: ____________________________
데이터 식별자 / shard 수 / 저장 위치: _______
tokenizer vocab / 학습 데이터 revision: ______
실행 명령 / 종료 코드 / 로그 위치: __________
```

원문은 “약 100달러에 4시간”, “12시간이면 GPT-2 CORE보다 높음”, 여러 비용/시간에 따른 결과와 star 수 등을 설명한다. 이를 현재의 요금표·성능 비교·현재 인기 지표로 사용하지 않는다. 해당 숫자는 시점, 하드웨어, 실험 설정, 평가 기준이 달라지면 비교가 무의미해진다. 학습 목표는 실행 환경과 기준 모델을 고정해 직접 재현하는 것이다. [153792363](https://lvynote.blog.csdn.net/article/details/153792363)

## 6. 본문이 다루는 범위와 다음에 공부할 부분

본문은 프로젝트가 사전학습, mid-training, SFT, 선택적 RL, KV-cache 추론과 간단한 도구 호출까지 연결하는 풀스택 학습 프로젝트라고 소개하지만, 이 글 안에서는 각 단계의 모델 구조·loss·학습 루프·평가 수치가 완전히 설명되어 있지 않다. 따라서 아래는 후속 학습 체크리스트이지, 이 원문에서 상세히 배운 내용이 아니다. [153792363](https://lvynote.blog.csdn.net/article/details/153792363)

1. Transformer block, causal mask와 다음 token loss
2. 학습/검증 데이터 분리와 기준 평가
3. optimizer, learning-rate schedule, gradient accumulation
4. SFT dataset schema와 정답 형식
5. GRPO의 rollout, reward와 정책 업데이트
6. KV cache가 prefill/decode 비용에 미치는 영향
7. 도구 실행을 격리하는 sandbox와 자원 제한
8. 학습 결과 보고서의 지표 정의와 재현 조건

## 4.1 BPE 학습과 압축률을 숫자로 읽기

Byte-level BPE의 개념 절차는 다음과 같다. 원문 설명을 학습용 순서로 풀어 쓴 것이다. [153792363](https://lvynote.blog.csdn.net/article/details/153792363)

1. 정규식 등 사전 분할 규칙으로 텍스트의 기본 경계를 정한다.
2. 각 조각을 byte 기반 기호열로 바꾼다.
3. 학습 말뭉치에서 자주 인접하는 기호 쌍을 찾아 하나의 새 기호로 병합한다.
4. 목표 vocabulary 크기까지 병합 규칙을 학습한다.
5. 추론 시 같은 사전 분할·merge 규칙·특수 token 정책으로 token ID를 만든다.

다음은 개념 계산이다. 테스트 corpus가 48,000자이고 10,000 token으로 인코딩됐다면 `문자 수/token 수 = 48,000/10,000 = 4.8`이다. 이는 이 corpus에서의 평균 표현 효율이지, 모든 언어에서의 우수성이나 모델 품질을 뜻하지 않는다. 비교할 때 Unicode 정규화, byte/character 정의, 특수 token 포함 여부를 맞춘다. [153792363]

## 4.2 데이터와 tokenizer 실험의 provenance

학습 결과를 다시 만들 수 있도록 다음 항목을 기록한다. 아래 표는 이 교재에서 새로 만든 실습 artifact 예시다.

| 기록 항목 | 기록할 내용 |
|---|---|
| 데이터 | 데이터셋 이름, revision/hash, shard 목록과 순서 |
| 분할 | tokenizer train, model train, validation 분리 기준 |
| 전처리 | 정규화, 필터링, 중복 제거 및 실행 코드 revision |
| tokenizer | 구현/version, vocabulary, 특수 token 정책 |
| 실행 환경 | OS, Python/Rust 버전, 의존성 lock, 명령과 종료 코드 |
| 평가 | 언어·도메인별 결과, 평균과 분포, 왕복 실패 수 |

원문은 FineWeb-EDU에 맞춰 학습한 tokenizer가 해당 분포에서 좋은 압축을 보였을 가능성을 언급한다. 그러므로 같은 학습 말뭉치 성능만으로 다른 도메인에 대한 일반화를 결론 내리지 않고, 별도 검증 문장과 언어·코드·수식 평가 묶음을 둔다. [153792363]
## 실습과 답안

### 실습 1: tokenizer 테스트 세트 구성

한국어 문장, 영어 문장, 숫자와 수식, JSON, Python 코드, 이모지, URL을 포함하는 각 5개 문자열을 만든다. 인코딩/디코딩이 복원되는지 확인하고, 각 그룹의 평균 token 수를 표로 기록한다.

**예상 답안의 핵심:** 토큰 수를 단순 비교할 때는 문자열 길이/언어/의미가 달라 공정하지 않을 수 있다. 같은 데이터셋과 명확한 metric으로 비교하고, round-trip 오류를 별도 기록한다.

### 실습 2: 성능 주장 검증 계획

“토크나이저 A가 B보다 압축률이 좋다”를 검증한다고 가정한다. 다음을 고정한다.

- 같은 텍스트와 같은 전처리
- 데이터 언어/도메인별 결과
- 각 tokenizer의 버전과 vocabulary
- 평균 외에 중앙값/분포와 round-trip 실패
- 학습 데이터와 겹치지 않는 평가 샘플

**예상 답안의 핵심:** 특정 FineWeb 계열 데이터에 맞춰 학습된 tokenizer가 그 데이터에서 잘 압축되더라도 일반적인 우수성을 의미하지 않는다. 분포 밖 평가가 필요하다.

### 확인 문제

1. BPE tokenizer를 학습/추론에서 호환되게 써야 하는 이유는?
2. tokenizer 압축률만으로 좋은 tokenizer라고 결론 내릴 수 없는 이유는?
3. 이 원문에서 상세 학습 내용까지 확인했다고 말할 수 있는 단계는 어디까지인가?

**답:** (1) 같은 문장이 다른 token ID로 바뀌면 모델이 학습한 입력/출력 표현과 불일치한다. (2) 다국어 균형, 코드, 가역성, 특수 token, 평가 분포와 과적합을 함께 봐야 한다. (3) 실제 절차는 환경 설정, 데이터 shard 다운로드 소개, tokenizer 학습과 평가 소개까지다. 모델 학습 전체 단계는 프로젝트 개요에 열거될 뿐 세부 구현 설명은 아니다. [153792363](https://lvynote.blog.csdn.net/article/details/153792363)

## 용어집

| 용어 | 뜻 |
| --- | --- |
| tokenizer | 문자열을 token 단위로 쪼개 ID로 바꾸고, 다시 텍스트로 복원하는 구성요소 |
| BPE | 자주 나타나는 문자/문자열 조각을 병합해 vocabulary를 만드는 방법 |
| vocabulary | tokenizer가 사용할 수 있는 token과 ID의 사전 |
| shard | 데이터셋을 나눈 저장 조각 |
| Parquet | 열 기반 데이터 저장 형식 |
| FineWeb-EDU | 원문이 nanochat의 예제 사전학습 데이터로 소개한 웹 문서 데이터셋 |
| SFT | 지도 예시를 사용해 지시/응답 형식을 학습하는 후속 훈련 단계 |
| GRPO | 정책 최적화 계열의 강화학습 알고리즘으로 원문이 선택적 단계로 언급 |
| KV cache | 생성 중 이전 key/value 계산을 재사용해 토큰 생성 효율을 높이는 캐시 |
| round-trip | encode 후 decode했을 때 원문 문자열이 복원되는지 확인하는 시험 |

## 원문 출처와 상태

이 노트는 ID 153792363의 CSDN 렌더링 본문 전체를 확인하고 한국어로 재구성했다. 예시 평가 코드, 체크리스트, 실습과 답안은 이 노트에서 새로 작성했다. 원문에는 nanochat 저장소, X 게시물, discussion과 기사 링크가 언급되지만, 이 장은 그 링크의 본문을 원문으로 직접 읽었다고 주장하지 않는다.

- [CSDN 원문 153792363](https://lvynote.blog.csdn.net/article/details/153792363)
- 저작권/라이선스: 본문 끝에서 별도 라이선스 표기를 확인하지 못했다. 따라서 긴 원문 구절·코드를 복제하지 않고 출처 링크와 ID를 표시했다. 저장소 코드를 재배포할 때는 해당 저장소의 실제 라이선스를 별도로 확인해야 한다.
