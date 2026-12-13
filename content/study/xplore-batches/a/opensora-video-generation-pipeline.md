---
title: "Open-Sora 비디오 생성 학습서: 데이터부터 분산 추론까지"
description: 실제 확인한 Open-Sora 관련 원문 6편을 엮어 비디오 데이터 버킷, 잠재 공간 VAE, MMDiT 확산, 추론·체크포인트·분산 학습을 단계별로 학습한다.
stage: opensora-pipeline
order: 60
kind: 원문 기반 학습서
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, opensora, video-generation, vae, diffusion, mmdit, inference, distributed-training]
source_ids: [153417292, 153417011, 153416762, 153416432, 153416231, 153416039, 153415790]
coverage_status: complete
sources-read: [153417292, 153417011, 153416762, 153416432, 153416231, 153416039, 153415790]
sources-backup: [153415790]
---

# Open-Sora 비디오 생성 학습서: 데이터부터 분산 추론까지

이 장은 Open-Sora 관련 CSDN 글 여섯 편의 실제 본문을 읽고, 데이터 준비부터 비디오 생성과 학습 재개까지 한 흐름으로 다시 설명한다. 글의 코드 조각은 해당 글이 소개한 구조를 설명하기 위한 발췌형 예시다. 여기서는 이를 현재 Open-Sora 저장소의 실행 가능한 API라고 보증하지 않는다. 버전별 구현은 저장소 리비전과 실제 설정을 따로 확인해야 한다.

**학습 목표**

- 원본 비디오의 가변적인 크기와 길이를 버킷으로 다루는 이유를 설명한다.
- VAE 잠재 표현, 확산 모델의 반복적 예측, 디코더 복원의 역할을 구분한다.
- 추론 API의 책임과 학습 체크포인트의 책임을 구분한다.
- 데이터·모델 병렬화 및 재개 상태를 점검하는 실무 질문을 만든다.

**선행 지식:** Python, PyTorch tensor의 차원, CNN과 Transformer 기초, 학습/추론의 차이. 5차원 비디오 텐서의 축을 읽을 수 있으면 좋다.

> **범위와 출처:** 아래의 Open-Sora 구조 설명은 각 문단 끝에 적은 원문 ID에 근거한다. 표·점검 항목·학습 예제는 원문을 이해하기 쉽게 재구성한 설명 또는 별도로 표시한 합성 예제다. 원문 라이선스 표기는 확인한 본문에서 판독하지 못했다. 이 자료는 긴 원문/코드를 복제하지 않고 출처를 표시해 한국어로 재설명한다. 원문 코드·그림의 재배포 권한은 별도 확인이 필요하다.

## 1. 전체 흐름: 픽셀, 잠재 표현, 노이즈 제거, 픽셀

Open-Sora 관련 글은 비디오 생성 시스템을 대략 다음 단계로 설명한다.

~~~mermaid
flowchart LR
  D[비디오와 캡션 데이터] --> B[길이·크기 버킷과 배치 구성]
  B --> E[VAE encoder: 비디오를 잠재 표현으로 변환]
  E --> N[학습: 노이즈/시간 조건을 넣어 모델 학습]
  P[텍스트 임베딩] --> M[MMDiT: 영상 잠재 토큰과 텍스트 조건 처리]
  N --> M
  R[랜덤 잠재 노이즈] --> M
  M --> I[샘플러 반복 갱신]
  I --> Z[생성된 비디오 잠재 표현]
  Z --> V[VAE decoder]
  V --> O[프레임 저장 또는 재생]
  C[체크포인트·옵티마이저·스케줄러] -. 학습 재개 .-> N
  Q[병렬화 설정·프로세스 그룹] -. 실행 구성 .-> N
~~~

이 개념도는 Open-Sora 공부에 필요한 모듈 관계를 정리했다. CSDN 여섯 편의 본문을 읽었고, 텍스트 조절기 글 153415790은 CSDN에 보이는 부분과 같은 저자의 공개 백업에서 동일 주제의 장 전체를 대조했다. [lvy- 공개 백업 · Text Conditioners](https://github.com/lvy010/lvynote/blob/049980ebf8ccbf54554d51de6441da3882179459/note/AI/Sora/1.md)

### T5와 CLIP의 출력을 구분한다

저자 백업의 `HFEmbedder`는 모델별 토크나이저로 프롬프트를 ID로 바꾼 뒤, 지정한 길이까지 잘라내거나 패딩해 텍스트 인코더에 넣는다. 준비 단계의 요약 코드는 T5에서 나온 토큰별 조건을 `txt`에, CLIP에서 나온 텍스트 조건을 `y_vec`에 담는다. 이름이 다른 두 항목은 확산 모델이 읽는 별도 입력이다. 원문 설명의 ‘합친다’를 텐서를 같은 축에 단순 연결한다는 의미로 읽으면 전처리와 shape 검증을 놓친다.

백업의 발췌에는 `img_ids`나 `output_key`의 초기화가 생략돼 있다. 실제 연동에서 출력 축의 이름과 mask 필요 여부, CLIP pooling 위치는 쓰는 버전의 모델 계약에서 확인한다. 아래는 두 조건의 배치 수가 같아야 한다는 점을 배열로 표현한 실습이다.

```python
def pair_conditions(token_embeddings, prompt_vectors):
    if len(token_embeddings) != len(prompt_vectors):
        raise ValueError("different prompt batch counts")
    return list(zip(token_embeddings, prompt_vectors))


t5 = [[[0.2, 0.1], [0.4, 0.3]], [[0.6, 0.7], [0.2, 0.8]]]
clip = [[0.1, 0.9, 0.2], [0.3, 0.1, 0.4]]
paired = pair_conditions(t5, clip)
assert paired[0] == (t5[0], clip[0])

try:
    pair_conditions(t5, clip[:1])
except ValueError:
    pass
else:
    raise AssertionError("missing prompt vector was accepted")
```

두 배열의 배치 크기만 같고 순서가 뒤집힌 경우에는 어떻게 되는가? 이 함수의 길이 검사는 통과하지만 다른 프롬프트의 조건이 연결된다. 실제 입출력 검증에는 프롬프트 ID의 일치 검사나 같은 정렬 보장이 필요하다.

## 2. 데이터 배치: 서로 다른 비디오 크기를 묶기

비디오마다 프레임 수, 가로세로 비율, 해상도가 다르면 같은 배치 안에서 tensor를 쌓기 어렵다. 원문은 메타데이터를 바탕으로 temporal length, resolution, aspect ratio를 기준으로 샘플을 버킷에 묶고, 버킷별 sampler와 dataset이 읽을 프레임 수·크기를 전달하는 구성을 설명한다. `group_by_bucket`, `get_bucket_id`, `VideoTextDataset.__getitem__`, `read_video` 등이 예로 나온다. [153416432]

버킷을 사용하면 비슷한 shape의 샘플을 batch로 만들기 쉬워진다. 다만 “버킷이 있으면 학습 효율이 자동으로 좋아진다”는 뜻은 아니다. 샘플 분포, 버킷 경계, 확률 설정, 버려지는 나머지 샘플, rank별 step 수가 성능과 학습 편향에 영향을 준다. 원문은 프레임 수와 `t_id`를 index 문자열에 넣는 아이디어도 보이지만, 실제 저장소에서 문자열 형식과 dataset/sampler 계약을 확인해야 한다. [153416432]

### 차원 약속을 먼저 고정하자

본문 설명은 비디오를 `(T, C, H, W)`처럼 언급하는 반면, 예시 코드는 `rearrange(x, "b c t h w -> (b t) c h w")`를 사용해 `(B, C, T, H, W)` 형식을 전제한다. 이 둘은 같은 순서가 아니다. 프로젝트의 실제 계약은 다음처럼 문서화해야 한다.

| 구간 | 확인할 항목 | 예시로 적을 shape |
|---|---|---|
| Dataset 한 샘플 | 프레임/채널 축 순서 | `(C, T, H, W)` 또는 `(T, C, H, W)` |
| Collate 이후 batch | batch 축이 추가되는 위치 | `(B, C, T, H, W)` |
| VAE 입력·출력 | VAE가 기대하는 축과 정규화 범위 | 설정/구현에서 확인 |
| 저장·시각화 | 프레임 축을 꺼내는 순서, FPS | 데이터셋 및 writer 계약에서 확인 |

원문 예시가 `read_video`로 전체 영상을 읽는 경우, 긴 파일의 디코딩 메모리와 seek 비용, 손상 파일 처리도 따로 확인해야 한다. pinned memory는 CPU→GPU 전송을 도울 수 있지만 비디오 디코딩 자체나 무거운 복사 작업을 없애 주지는 않는다. 분산 sampler에서는 각 rank가 같은 수의 step을 처리하는지, 특정 버킷이 rank마다 불균형해 collective가 멈추지 않는지 검토한다. [153416432]

## 3. VAE: 픽셀을 작은 잠재 표현으로

VAE(variational autoencoder)는 입력을 잠재 공간으로 인코딩하고 다시 복원하는 encoder/decoder 쌍이다. 비디오 VAE를 쓰면 확산 모델이 모든 원본 픽셀을 직접 다루는 대신 압축된 잠재 표현에서 계산하도록 설계할 수 있다. 원문은 2D autoencoder, 시간 축도 처리하는 `AutoencoderKLCausal3D`, DCAE 등을 변형 사례로 든다. 어떤 변형을 쓰는지는 모델 설정에 달려 있다. [153416231]

원문의 2D 경로는 프레임 축을 접어 `(B, T)`를 이미지 batch로 만들고 encoder를 통과시킨 뒤 다시 비디오 축으로 되돌리는 흐름을 보여 준다. encoder 출력은 분포 매개변수로 해석되고 `DiagonalGaussianDistribution`에서 잠재값을 샘플링한다. `scale_factor`와 `shift_factor`를 적용하는 예도 나온다. decoder는 이 스케일/shift를 되돌리고 프레임을 펼쳐 이미지 decoder에 넣은 다음 비디오 형태로 복원한다. [153416231]

~~~python
# 개념을 설명하기 위한 의사 코드: 실제 모델 signature와 동일하다는 보장은 없다.
video = load_video(...)                 # 계약을 확인한 입력 축
latent, posterior = vae.encode_(video)   # 잠재값과 posterior
reconstructed = vae.decode(latent)      # 복원된 프레임 sequence
~~~

여기서 “압축/압축 해제”는 비유다. 일반 영상 코덱의 무손실 복원과 같지 않다. VAE 복원은 학습으로 얻은 근사치일 수 있으며 세부 묘사 손실이 있다. 재현 실험에서는 입력 정규화 범위, 잠재 scaling/shift, dtype, temporal compression, decoder 출력 범위를 함께 기록한다. `decode(z)`가 latent를 어떤 shape·분포로 기대하는지는 모델별 코드로 검증한다. [153416231]

## 4. 확산과 MMDiT: 잠재 영상에서 조건부 반복 예측

확산 추론의 큰 그림은 무작위 잠재값에서 출발해 반복적으로 모델의 예측을 사용하여 샘플을 갱신하는 것이다. 각 반복은 timestep/노이즈 수준과 조건을 받는다. 원문은 Open-Sora의 MMDiT를 텍스트와 이미지/비디오 정보를 함께 처리하는 Transformer 계열 모델로 소개하고, 잠재 영상 입력, timestep 임베딩, 텍스트 표현, 위치 정보를 준비한 뒤 double block과 single block을 순회한다고 설명한다. [153416039]

훈련 쪽의 예시에서는 clean latent `x_0`와 noise `x_1`을 섞어 noisy input `x_t`를 만든 후 timestep 및 텍스트 조건을 모델에 전달한다. 코드의 혼합식은 생략되어 있고, 원문 역시 실제 parameterization/target을 하나의 고정 공식으로 확정하지 않는다. 따라서 noise prediction, velocity prediction, clean sample prediction 가운데 무엇을 학습하는지는 해당 설정과 loss 구현을 확인해야 한다. [153416039]

~~하나의 반복 단계(개념)~~

1. 현재 잠재 sample과 timestep을 모델 입력으로 구성한다.
2. 텍스트/기타 조건을 같은 요청에 전달한다.
3. 모델 출력의 의미(target parameterization)에 맞는 scheduler 업데이트를 적용한다.
4. 다음 timestep으로 이동하고, 정해 둔 횟수만큼 반복한다.
5. 최종 latent를 VAE decoder로 보내 프레임을 얻는다. [153416039] [153416231]

원문 코드에서 `api_fn`의 결과를 latent라고 설명하는 부분과 “최종 생성 영상 데이터”라고 부르는 부분은 용어가 섞여 읽힐 수 있다. 앞뒤 흐름상 VAE에 넘기기 전의 압축 표현과 디코딩된 픽셀 프레임은 구분해야 한다. scheduler의 실제 구현, CFG/guidance, conditioning 종류와 latent scaling은 샘플링 설정/코드를 기준으로 확인한다. [153416039] [153416762] [153416231]

## 5. 추론 API: 입력 계약부터 저장까지

원문은 `SamplingOption`에 해상도, 종횡비, 프레임 수, step 수, guidance, seed 등을 담고 `prepare_api`가 `api_fn`을 준비하는 형태를 소개한다. 흐름은 모델 준비, 텍스트/조건 임베딩, noise에서 반복 생성, VAE decode, 샘플 저장으로 정리할 수 있다. image-to-video용 denoiser 등 조건 타입에 따라 경로가 달라질 수 있다. [153416762]

추론 코드의 검수는 함수 이름보다 계약을 중심으로 한다.

- 사용자 입력: 프롬프트, 해상도, 프레임 수, seed, 조건 image/video가 무엇인가?
- tensor 입력: text embedding, latent shape, device/dtype, 축 순서가 맞는가?
- 모델 출력: noise/velocity/clean latent 중 무엇이며 scheduler가 같은 가정을 하는가?
- 재현성: seed가 초기 noise 및 모든 난수 경로에 전달되는가? 라이브러리/장치까지 고정했는가?
- 저장: batch 항목별 프롬프트·seed·FPS·설정이 함께 기록되는가?

원문 발췌 예에는 `prepare` 경로에서 정의되지 않은 `text`를 사용하거나 저장 함수에서 `prompts`의 실제 바인딩이 명확하지 않은 부분이 있다. 그래서 발췌 코드는 그대로 실행 가능한 구현으로 복사하지 않았다. 또한 seed를 지정했다고 서로 다른 GPU/커널/라이브러리 버전에서도 bitwise 동일 결과가 보장되는 것은 아니다. [153416762]

### 합성 예제: 한 건의 생성 요청 설계

다음은 API의 입출력 계약을 생각하기 위한 **합성 의사 코드**다. 원문 저장소의 실제 함수가 아니다.

~~~python
request = {
    "prompt": "비 오는 밤, 네온사인이 비치는 골목을 천천히 지나가는 카메라",
    "frames": 49,
    "height": 512,
    "width": 896,
    "steps": 30,
    "seed": 1234,
}

# 실제 구현에서는 검증된 설정과 모델 API를 사용한다.
latent = sample_video_latents(request, text_condition=encode_prompt(request["prompt"]))
frames = vae.decode(latent)
save_video(frames, fps=24, metadata=request)
~~~

실전에서는 `49 frames`, `512×896`, `30 steps`를 무조건 받을 것이 아니라 지원되는 temporal/spatial bucket과 모델의 최대 문맥 길이, VRAM 예산, FPS 계약을 검증해야 한다. seed와 설정을 저장해도 환경까지 고정하지 않으면 재현 수준은 제한된다.

## 6. 체크포인트: 추론 가중치와 학습 재개를 구별하기

원문은 주기 저장 시 model, optimizer, LR scheduler, epoch/step 등 상태를 저장하고, Booster checkpoint API로 저장/로드하는 구성을 설명한다. EMA 모델, safetensors 또는 sharded checkpoint, 로딩 시 missing/unexpected key 확인, 비동기 writer 완료 동기화 같은 요소도 다룬다. [153417011]

두 종류의 저장 목표를 구분하자.

| 목표 | 보통 필요한 정보 | 빠뜨리면 생기는 일 |
|---|---|---|
| 추론 배포 | 모델 가중치, 모델 config, VAE/텍스트 인코더 호환 버전 | 잘못된 config·scaling·모델 조합 |
| 중단 후 학습 재개 | 모델, optimizer, scheduler, step/epoch, sampler 위치, 필요한 RNG·AMP 상태, config·코드 버전 | 이어서 학습해도 이전 run과 동등하게 재개되지 않음 |

표는 완전성 점검을 위한 일반적인 학습 설계 가이드다. 원문은 대표 상태들을 소개하지만 모든 훈련 코드에서 재개에 필요한 상태가 무엇인지 고정해 주지는 않는다. sampler/dataloader의 순서, 난수 상태, gradient scaler, EMA 업데이트 진행 상태, 분산 world size 호환성은 실제 training loop와 checkpoint format을 보고 정한다. 비동기 저장은 파일 기록이 끝나기 전에 종료하거나 다음 단계에서 읽지 않도록 완료 신호·barrier를 명확히 해야 한다. 부분 기록된 checkpoint를 정상본으로 오인하지 않도록 임시 경로 저장 후 완료 표시/원자적 rename 같은 방법도 검토한다. [153417011]

원문은 `strict=True` 설명과 `strict=False` 예시를 함께 사용하므로, 어떤 로드인지 구분해야 한다. 전체 학습 재개에서는 누락/예상 밖 key를 무시하면 안 될 수 있고, 구조가 바뀐 pretrained 가중치 이식에서는 일부 mismatch를 의도할 수도 있다. 로드 결과의 missing/unexpected keys를 출력하고, 기대한 경우에만 예외를 허용한다. 신뢰하지 않는 `.pt` pickle은 임의 객체 역직렬화 위험이 있으므로 출처를 확인하고, tensor-only 교환에서는 safetensors 같은 형식을 검토한다. [153417011]

## 7. 분산 학습: 메모리와 계산을 여러 장치에 배치

원문은 data parallel, tensor parallel, sequence parallel, pipeline parallel을 구분하고 ColossalAI Booster와 plugin 예시를 제시한다. 설정 샘플로 `plugin_type` 값과 `tp_size`, `sp_size`, `pp_size`를 보여 준다. Booster는 모델, optimizer, scheduler, dataloader를 선택한 병렬화 플러그인과 연결한다. 호출 코드가 필요하면 쓰는 버전의 매개변수 이름을 확인한다. [153417292]

| 전략 | 무엇을 나누는가 | 주된 점검 질문 |
|---|---|---|
| 데이터 병렬 | 입력 batch/모델 복제본의 gradient 처리 | rank별 샘플과 step이 올바르게 분산되는가? |
| Tensor 병렬 | 한 계층의 큰 tensor 연산 | 각 차원의 shard와 collective가 맞는가? |
| Sequence 병렬 | sequence token/activation 처리 | 주의(attention) 계산과 다른 병렬 그룹이 호환되는가? |
| Pipeline 병렬 | 계층/블록을 stage로 배치 | stage 간 microbatch 스케줄과 idle bubble은 어떠한가? |

전략은 서로 바꿔 끼우는 단순 옵션이 아니다. GPU 수, 모델 크기, activation memory, sequence length, batch, 통신 대역폭에 따라 선택한다. `TP × PP × DP`와 실제 world size가 맞는지, 각 process group의 rank가 올바르게 생성되는지, global batch/gradient accumulation이 의도한 값인지 확인한다. checkpoint shard 방식과 재시작 world size가 호환되는지도 함께 본다. Booster가 dataloader를 감쌌다고 데이터 sampler의 분산 의미나 loss 집계까지 자동으로 올바르다고 가정하지 않는다. [153417292] [153417011]

## 8. 처음부터 점검하는 작은 실습

아래는 원문 설명에 바탕을 둔 **실습 설계**다. 공개 원문에 그대로 존재하는 실습이나 결과가 아니다.

1. 데이터 샘플 10개를 선택하고 길이·해상도·종횡비를 표로 기록한다.
2. 사용할 버킷을 정의하고, 각 샘플이 어느 버킷에 들어가는지 출력한다.
3. dataset 단일 샘플과 collate batch의 tensor shape를 각각 출력해 축 순서를 검사한다.
4. VAE encode → decode를 수행하고, 입력과 복원본의 shape·값 범위를 확인한다.
5. 단일 prompt/seed로 latent 생성, decode, 저장까지 실행한다. metadata에 설정을 함께 기록한다.
6. 작은 학습 run을 저장한 뒤 새 프로세스에서 재개하고 global step, scheduler step, sampler 위치가 기대와 맞는지 확인한다.
7. GPU 수와 병렬 설정을 바꿀 때 global batch, process group, checkpoint 로드를 점검표에 기록한다.

### 점검 질문과 답

**Q1. 버킷을 사용해도 각 batch의 프레임 수가 왜 같을지 보장되지 않을 수 있는가?**  
버킷 경계와 sampler가 길이/크기를 어떻게 맞추는지에 달렸다. 경계 내 샘플을 자르거나 padding하는지, 실제로 같은 shape를 묶는지 확인한다. 이름만 bucket이라고 동일 shape가 보장되는 것은 아니다. [153416432]

**Q2. VAE의 `decode` 결과가 생성 latent보다 프레임 수가 달라질 수 있는 이유는?**  
3D VAE의 temporal compression/upsampling 설정, 프레임 padding, 첫/마지막 프레임 처리 등 모델 구현 계약에 따라 달라질 수 있다. 원문은 여러 VAE 변형을 언급하므로 모델 config와 shape를 직접 확인한다. [153416231]

**Q3. checkpoint가 로드됐다는 메시지만으로 완전한 resume라고 할 수 있는가?**  
아니다. optimizer/scheduler, epoch/global step, 샘플 순서와 난수 등 재개 목표에 필요한 상태가 함께 복원되는지 확인하고, shard/world-size 호환성과 missing/unexpected key를 검사한다. [153417011]

**Q4. seed가 같으면 결과가 항상 같다고 할 수 있는가?**  
아니다. seed는 중요한 입력이지만 장치, 연산 커널, 라이브러리, 난수 generator 전달 방식, 비결정 연산에 따라 결과가 달라질 수 있다. [153416762]

## 9. 용어 사전

| 용어 | 의미 |
|---|---|
| latent / 잠재 표현 | encoder 또는 모델이 다루는 압축된 내부 표현 |
| VAE | 분포 기반 잠재 표현을 학습하는 encoder/decoder 모델 |
| posterior | 입력에 조건부인 잠재 변수 분포 |
| diffusion / 확산 | noise 수준을 따라 반복적으로 sample을 정제하는 생성 계열 |
| timestep | 확산 과정의 현재 단계/노이즈 수준을 표현하는 조건 |
| MMDiT | 원문에서 Open-Sora의 다중 모달 확산 Transformer로 설명한 모델 구조 |
| bucket | 유사한 길이·크기 등 샘플을 묶어 batch shape/처리를 맞추는 그룹 |
| EMA | 학습 parameter의 이동 평균을 유지하는 방식. 사용 목적과 update rule은 구현에서 확인 |
| Booster | 원문에서 모델·optimizer·scheduler·dataloader를 병렬 학습 환경에 연결하는 ColossalAI abstraction |
| process group | 분산 collective 통신에 참여하는 rank 집합 |

## 10. 원문별 출처 및 읽기 범위

아래 목록에 CSDN 열람 범위와 저자 백업으로 대조한 항목을 표시했다.

- [153416432 — Open-Sora 데이터 관리와 bucket/dataloader](https://lvynote.blog.csdn.net/article/details/153416432): 메타데이터, 길이·해상도·종횡비 분류, sampler/dataset 흐름.
- [153416231 — 비디오 VAE encode/decode](https://lvynote.blog.csdn.net/article/details/153416231): 2D/3D/DCAE 개요, latent 분포, scaling/shift, decoder.
- [153416039 — diffusion/MMDiT](https://lvynote.blog.csdn.net/article/details/153416039): noisy latent, 조건 입력, double/single blocks, 반복 정제 개요.
- [153416762 — inference API 구성](https://lvynote.blog.csdn.net/article/details/153416762): sampling option, model preparation, `prepare_api`/`api_fn`, 저장 흐름.
- [153417011 — checkpoint 저장과 재개](https://lvynote.blog.csdn.net/article/details/153417011): Booster 저장/로드, EMA·가중치 형식, 비동기 writer.
- [153417292 — 분산 학습](https://lvynote.blog.csdn.net/article/details/153417292): 병렬화 전략, ColossalAI plugin, `booster.boost` 흐름.
- [153415790 — 텍스트 임베더](https://lvynote.blog.csdn.net/article/details/153415790): CSDN 일부, [저자 백업의 해당 장 전체](https://github.com/lvy010/lvynote/blob/049980ebf8ccbf54554d51de6441da3882179459/note/AI/Sora/1.md). 프롬프트 토큰화와 T5·CLIP 출력이 확산 조건으로 넘어가는 흐름을 확인했다.

**검증 범위.** `source_ids`에는 CSDN 전체 열람 6편과 CSDN 일부 및 저자 백업 전체 열람 1편을 기록했다. 새 배열 실습은 Open-Sora 모델을 불러오지 않는다. API 매개변수, 잠재 텐서의 축 순서, scheduler target, VAE와 플러그인은 작업에 쓰는 커밋에서 확인한다.
