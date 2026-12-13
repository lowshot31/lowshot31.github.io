---
title: CUDA의 실행 모델과 성능 최적화
description: 스레드·메모리·스트림·프로파일링을 연결해 GPU 프로그램을 설계하고 병목을 찾는다.
stage: cuda-programming
order: 31
kind: 원문 기반 심화 교재
publish: true
source_ids: [154958200, 155002449, 155038726, 155076489, 155110977, 155139825, 155168784]
coverage_status: authored_from_read_bodies
---

# CUDA의 실행 모델과 성능 최적화

CUDA 최적화는 “GPU에 코드를 옮기기”에서 끝나지 않는다. CPU와 GPU 사이의 데이터 이동, 스레드가 나뉘는 방식, 메모리 접근 패턴, 작업 겹치기, 측정 결과를 차례로 살펴야 한다. 이 장은 원문 7편에서 확인한 설명을 학습 흐름에 맞춰 다시 구성했다. 코드 예제는 개념을 보여 주기 위해 새로 작성했으며 원문의 코드 전체를 옮기지 않았다.

> **학습 목표**
> - Host와 Device의 메모리 경계를 설명한다.
> - grid/block/thread의 인덱스를 계산한다.
> - warp, coalescing, shared-memory bank conflict를 구분한다.
> - Unified Memory와 stream을 목적에 맞게 선택한다.
> - Nsight 측정값으로 병목 가설을 세우고 검증한다.

## 1. 먼저 Host와 Device를 분리해서 생각하기

CUDA에서 Host는 CPU와 CPU 메모리, Device는 GPU와 GPU 메모리를 가리킨다. 전통적인 CUDA 흐름은 대체로 다음과 같다.

1. CPU에서 입력 데이터를 만든다.
2. `cudaMalloc`으로 GPU 메모리를 확보한다.
3. `cudaMemcpy`로 입력을 Host에서 Device로 옮긴다.
4. `__global__` 커널을 GPU에서 실행한다.
5. 결과를 Device에서 Host로 가져온다.
6. 양쪽 메모리를 해제한다.

`__global__` 함수는 Host에서 호출할 수 있는 GPU 커널이다. `nvcc`는 CUDA 파일을 Host 쪽과 Device 쪽 코드로 나누어 처리한다. 이 구분은 포인터가 어느 메모리를 가리키는지 추적할 때 중요하다. Host 포인터를 Device 커널에 그대로 넘길 수 있다고 가정하면 잘못된 접근이 된다.

## 2. Grid, block, thread로 원소를 나누기

커널은 grid 안의 여러 block으로 실행되고, 각 block은 여러 thread를 가진다. 1차원 벡터에서 전역 인덱스는 보통 다음 식으로 만든다.

```cpp
int idx = blockIdx.x * blockDim.x + threadIdx.x;
if (idx < n) {
    out[idx] = a[idx] + b[idx];
}
```

예를 들어 블록마다 256개 스레드를 두면 `blockIdx.x == 2`, `threadIdx.x == 5`인 스레드는 `2 * 256 + 5 = 517`번 원소를 맡는다. `idx < n` 검사는 마지막 블록이 데이터 길이에 딱 맞지 않을 때 배열 바깥을 읽지 않도록 한다.

커널 호출은 아래처럼 전체 원소 수에서 필요한 블록 수를 올림 계산한다.

```cpp
int threads = 256;
int blocks = (n + threads - 1) / threads;
add<<<blocks, threads>>>(a, b, out, n);
```

원문 첫 두 편은 `blockIdx.x`만으로 각 블록이 한 원소를 처리하는 설명에서 시작해, 블록 내부 스레드까지 사용하고 `blockIdx.x * blockDim.x + threadIdx.x` 식으로 확장한다. 실제 대규모 배열은 단일 block에 넣으려 하지 말고 여러 블록으로 분할해야 한다. block 안의 `threadIdx.x`만 쓰면 block이 여럿일 때 각 block이 같은 인덱스를 반복 처리할 수 있다.

### 연습: 인덱스 계산

블록 크기가 128이고 현재 스레드가 `blockIdx.x = 3`, `threadIdx.x = 17`이면 전역 인덱스는 무엇인가?

**정답:** `3 * 128 + 17 = 401`이다. 이 스레드는 `idx < n`일 때 401번 데이터를 처리한다.

## 3. Warp와 점유율: 병렬성을 실제 실행으로 연결하기

CUDA의 thread는 block 안에서 관리되며, GPU는 보통 32개 스레드를 한 warp 단위로 묶어 스케줄한다. warp 안의 스레드가 같은 명령을 수행하면서 데이터만 달리 처리할 때 효율적인 실행을 기대할 수 있다. 조건문에서 warp의 스레드들이 서로 다른 경로를 타면 분기 실행이 나뉘어 효율이 떨어질 수 있다.

GPU는 한 warp가 메모리 응답을 기다리는 동안 다른 준비된 warp를 실행해 대기 시간을 감춘다. 따라서 단순히 thread 수를 무한히 늘리는 것이 아니라, 레지스터 사용량·블록 크기·공유 메모리 사용량이 동시에 허용하는 활성 warp 수를 살핀다.

**Occupancy(점유율)**은 SM에서 실제 활성 스레드/warp가 하드웨어의 가능한 최대치에 비해 어느 정도인지 나타내는 지표다. 높은 점유율은 메모리 지연을 숨기는 데 도움이 될 수 있지만, 그 자체가 빠른 커널을 보장하지 않는다. 원문은 이를 성능 분석의 한 항목으로 소개하므로, 점유율만 올리는 대신 먼저 측정된 병목과 커널의 접근 패턴을 확인한다.

## 4. Tensor Core는 행렬 계산의 하드웨어 경로다

원문은 GPU 세대별 SM 구성과 함께 Volta에서 Tensor Core가 도입된 배경을 설명한다. 딥러닝의 많은 연산은 행렬 곱과 누산으로 표현된다. 범용 연산 코어도 이를 계산할 수 있지만, Tensor Core는 해당 형태의 행렬 연산을 가속하도록 설계된 전용 실행 자원이다.

핵심은 “Tensor Core가 있으니 모든 커널이 자동으로 빨라진다”가 아니다. 데이터 형식, 연산 형태와 라이브러리/컴파일러가 그 경로를 사용할 수 있는지에 따라 실제 효과가 달라진다. 원문에는 Kepler, Maxwell, Pascal, Volta 등 과거 세대의 자원 수와 모델 사양이 나온다. 세대별 숫자는 당시 하드웨어 비교 자료로만 보고, 현재 GPU 사양이나 현재 CUDA 지원 상태를 나타내는 값으로 재사용하지 않는다.

## 5. 메모리 계층과 접근 패턴

GPU에는 thread 전용 레지스터, block 내 thread가 공유하는 shared memory, SM의 L1 및 여러 SM이 공유하는 L2, 그리고 대용량 global memory가 있다. 빠른 메모리일수록 크기가 제한되는 경향이 있으므로 자주 쓰는 값을 가까운 계층에 두고, 불필요한 global-memory 왕복을 줄이는 설계가 중요하다.

### 5.1 Coalescing

한 warp의 스레드가 연속한 배열 주소를 읽으면 하드웨어가 요청을 적은 메모리 전송으로 묶기 쉽다. 반대로 각 스레드가 서로 멀리 떨어진 주소를 읽으면 필요한 값보다 더 많은 메모리 구간을 가져오거나 여러 번 요청해야 할 수 있다.

예를 들어 `x[idx]`처럼 인접 스레드가 인접 원소를 읽는 구조는 연속 접근을 만든다. 반면 `x[idx * stride]`에서 `stride`가 큰 경우에는 주소가 흩어질 수 있다. 최적 여부는 실제 자료형의 크기, 정렬, 캐시, GPU 세대에 따라 달라지므로 Nsight로 확인한다.

### 5.2 Shared memory와 bank conflict

Shared memory는 한 block 안에서 데이터를 재사용하거나 스레드 간에 전달할 때 쓴다. 원문은 이를 32개의 bank로 나누어 설명한다. warp의 스레드들이 서로 다른 bank를 이용하면 병렬 처리가 가능하지만, 여러 스레드가 같은 bank의 서로 다른 주소를 동시에 요구하면 요청이 직렬화될 수 있다. 같은 주소에 대한 읽기는 별도 broadcast/multicast 동작이 가능하므로 “같은 bank면 무조건 충돌”이라고 단순화해서는 안 된다.

행렬 transpose에서 32×32 shared-memory 타일의 열을 읽으면 bank conflict가 발생할 수 있다. 원문 예시는 배열의 열 길이를 32에서 33으로 늘리는 padding으로 stride를 바꿔 열 접근이 여러 bank로 분산되도록 한다. 이는 특정 접근 모양에 대한 기법이지, 모든 배열을 무조건 33칸으로 만드는 규칙은 아니다.

```cpp
__shared__ float tile[32][33]; // 열 방향 bank conflict를 줄이는 padding 예
```

### 연습: 메모리 접근 비교

warp의 각 스레드가 `x[idx]`를 읽는 코드와 `x[idx * 64]`를 읽는 코드 중, 보통 더 연속적인 접근은 어느 쪽인가?

**정답:** `x[idx]`가 인접 스레드의 연속 주소 접근을 만든다. 두 번째 형태는 stride가 커서 메모리 구간을 더 많이 건드릴 수 있다. 성능 결론은 프로파일링으로 검증한다.

## 6. Unified Memory: 단순한 소유권 모델, 여전히 필요한 측정

`cudaMallocManaged`는 CPU와 GPU 코드가 같은 관리 대상 메모리 주소를 사용할 수 있게 해 이기종 메모리 프로그래밍을 단순화한다. 원문은 CUDA/아키텍처 세대에 따라 통합 메모리의 페이지 이동 방식, 초과 할당, 원자 연산 지원 등이 달랐다고 설명한다. 이 기능 설명과 세대별 제약은 오래된 내용일 수 있으므로 실제 개발 환경의 CUDA 공식 문서를 기준으로 재검증해야 한다.

통합 메모리는 복잡한 포인터가 있는 자료구조를 다루기 쉽게 할 수 있지만, 자동 이동이 비용을 없애는 것은 아니다. 페이지 fault와 이동이 빈번하면 느려질 수 있다. 원문에서 제시하는 도구는 다음과 같다.

- `cudaMemPrefetchAsync`: 사용할 위치로 데이터를 미리 가져오도록 요청한다.
- `cudaMemAdvise`: 읽기 위주인지, 어느 위치가 선호되는지 같은 접근 힌트를 전달한다.
- 명시적 복사: 크고 예측 가능한 데이터 이동에는 `cudaMemcpyAsync`와 비교해 더 나은 경로일 수 있다.

실무 선택 기준은 단순하다. 우선 관리형 메모리로 정확성을 빠르게 확인하고, 프로파일러에서 페이지 이동이 병목이면 prefetch/advise나 명시적 복사를 비교한다. 원문도 Unified Memory의 주된 이점을 개발 편의성으로 보고, 전문가가 명시적으로 관리하는 데이터 이동보다 언제나 빠르다고 말하지 않는다.

## 7. Stream과 비동기 작업 겹치기

CUDA stream은 GPU에 제출하는 작업의 순서를 묶는 큐다. 같은 stream 안의 연산은 제출 순서에 따라 수행된다. 서로 다른 stream의 작업은 의존성이 없고 하드웨어 자원이 허용하면 겹칠 수 있지만, 서로 다른 stream이라고 자동 병렬 실행이 보장되는 것은 아니다.

비동기 Host-Device 복사에는 원문처럼 page-locked(고정/페이지 잠금) Host 메모리가 필요할 수 있다. `cudaHostAlloc` 또는 `cudaMallocHost` 계열로 할당한 버퍼는 일반 pageable 메모리와 특성이 다르므로 사용량을 과도하게 늘리지 않는다.

```cpp
cudaStream_t copyStream, computeStream;
cudaStreamCreate(&copyStream);
cudaStreamCreate(&computeStream);

cudaMemcpyAsync(d_input, h_input, bytes,
                cudaMemcpyHostToDevice, copyStream);
kernel<<<grid, block, 0, computeStream>>>(d_other, n);

cudaStreamSynchronize(copyStream);
cudaStreamSynchronize(computeStream);
```

위 예제의 두 stream은 서로 다른 데이터 영역을 사용한다고 가정한다. 복사와 계산 사이에 데이터 의존성이 있다면 이벤트나 같은 stream을 이용해 순서를 보장해야 한다. 원문의 데모 코드에도 별개의 입력/출력을 써서 서로 독립적인 작업을 시연하는 방식이 나온다. 동기화 지점은 결과를 읽거나 버퍼를 재사용하기 전에 필요한 만큼만 둔다.

### 연습: 의존성 판단

같은 GPU 버퍼에 비동기 복사를 시작한 직후 다른 stream에서 그 버퍼를 읽는 커널을 실행했다. 두 작업 사이에 이벤트나 다른 순서 보장이 없다면 안전한가?

**정답:** 안전하다고 가정할 수 없다. 복사 완료 전에 커널이 읽을 수 있으므로 stream 간 이벤트/동기화 또는 한 stream 안의 순서로 의존성을 명시해야 한다.

## 8. 측정으로 병목을 좁히기

원문은 Nsight Compute에서 커널 실행 통계, 점유율과 메모리/계산 지표를 확인하고 반복 최적화하는 흐름을 소개한다.

1. 기준 구현과 입력 크기, 정확성 검사를 고정한다.
2. 대표 입력에서 프로파일을 수집한다.
3. 메모리 대역폭/캐시 활용, 계산 파이프 사용, occupancy 등으로 병목 가설을 만든다.
4. 한 번에 한 가지 변경을 적용한다.
5. 결과 정확성과 성능을 같은 조건에서 다시 측정한다.
6. 첫 병목을 줄인 뒤 새 병목이 생겼는지 다시 확인한다.

원문에 등장하는 사례는 여러 입력 벡터의 평균을 계산한 뒤 행렬-벡터 곱을 반복하는 문제다. CPU 기준 구현, 직접 옮긴 GPU 구현, 메모리 접근과 reduction을 다듬은 구현을 단계별로 비교한다. 학습 포인트는 “GPU 코드가 CPU 코드보다 빨라야 한다”가 아니라, 데이터 배치·동기화·재사용·실행 자원 가운데 측정 결과가 가리키는 원인을 좁히는 것이다.

**작은 실습:** 길이 `n` 배열의 원소별 덧셈 커널을 만들고, `n`을 여러 배로 늘려 실행 시간을 기록한다. 인덱스 계산 및 경계 검사를 확인한 다음 Nsight에서 global-memory 접근과 occupancy를 살핀다. 블록 크기를 바꾸더라도 매번 같은 GPU, 컴파일 설정, 워밍업 횟수, 반복 횟수로 비교한다.

## 복습 문제

1. 1차원 배열 커널에서 `blockIdx.x * blockDim.x + threadIdx.x`가 필요한 이유는?
2. Occupancy만 최대화하면 성능도 반드시 최대화되는가?
3. 통합 메모리를 사용해도 명시적 prefetch나 복사가 필요할 수 있는 이유는?
4. Stream 두 개를 만들면 두 작업은 항상 동시에 실행되는가?
5. 최적화 전후 무엇을 고정해야 결과를 비교할 수 있는가?

**정답:** 1) 여러 block과 block 내부 thread를 유일한 전역 원소 인덱스로 합치기 위해서다. 2) 아니다. occupancy는 지표 중 하나이며 작업의 실제 병목과 접근 패턴을 함께 봐야 한다. 3) 페이지 이동/결함 비용이 발생하거나 데이터 이동 시점과 위치를 예측할 수 있어 미리 옮기는 편이 나을 수 있다. 4) 아니다. 의존성, 하드웨어 자원, 복사 조건에 따라 실제 겹침이 달라진다. 5) 입력 크기와 정확성 조건, GPU/컴파일 설정, 워밍업과 반복 측정 조건을 고정한다.

## 용어 정리

| 용어 | 뜻 |
|---|---|
| Host / Device | CPU 측 / GPU 측 실행 환경과 메모리 |
| Kernel | GPU에서 실행되는 CUDA 함수 |
| Grid / Block / Thread | 커널 작업의 계층적 분할 단위 |
| Warp | GPU가 함께 스케줄하는 thread 묶음(이 원문에서는 32개 기준) |
| SM | 여러 CUDA thread/block을 실행하는 GPU의 다중 처리 장치 |
| Occupancy | SM에서 가능한 최대치 대비 활성 thread/warp 비율 |
| Coalescing | warp의 메모리 요청을 효율적인 전송으로 합치는 접근 패턴 |
| Bank conflict | shared-memory bank를 여러 주소가 동시에 요구해 접근이 직렬화되는 현상 |
| Unified Memory | CPU/GPU가 공유 가능한 관리형 주소 공간 모델 |
| Stream | CUDA 작업 제출 순서를 관리하는 큐 |
| Page-locked memory | OS가 페이지 아웃하지 않도록 고정한 Host 메모리 |
| Nsight Compute | GPU 커널 성능과 하드웨어 지표를 분석하는 프로파일러 |

## 원문 출처와 확인 범위

아래 원문 본문을 브라우저에서 직접 확인하고 이 장의 관련 절에 재구성했다. 하드웨어 세대별 수치와 CUDA 런타임 동작은 게시 시점 이후 달라질 수 있으므로 최신 CUDA 문서/실기기 결과와 대조해야 한다.

- [CUDA #1 — Introduction to CUDA C++ (ID 154958200)](https://lvynote.blog.csdn.net/article/details/154958200)
- [CUDA #2 — Thread | Shared Memory (ID 155002449)](https://lvynote.blog.csdn.net/article/details/155002449)
- [CUDA #3 — CUDA Optimization | TensorCore (ID 155038726)](https://lvynote.blog.csdn.net/article/details/155038726)
- [CUDA #4 — Memory Architecture | Matrix Transpose (ID 155076489)](https://lvynote.blog.csdn.net/article/details/155076489)
- [CUDA #6 — Managed Memory | Heterogeneous Programming (ID 155110977)](https://lvynote.blog.csdn.net/article/details/155110977)
- [CUDA #7 — Concurrency | Streams (ID 155139825)](https://lvynote.blog.csdn.net/article/details/155139825)
- [CUDA #8 — GPU Performance Analysis | Nsight GUI (ID 155168784)](https://lvynote.blog.csdn.net/article/details/155168784)
