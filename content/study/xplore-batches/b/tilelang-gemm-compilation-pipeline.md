---
title: TileLang GEMM 커널의 생성·최적화·자동 튜닝
description: TileLang DSL에서 타일과 레이아웃, Tensor Core 경로, JIT·TIR 변환, 자동 튜닝으로 이어지는 GPU 커널 개발 흐름을 배운다.
stage: tilelang-gemm-compilation-pipeline
order: 101
kind: 원문 기반 심화 교재
publish: true
source_ids: [153323843, 153336915, 153337754, 153341911, 153342438, 153342984, 153343755]
coverage_status: authored_from_read_bodies
---

# TileLang GEMM 커널의 생성·최적화·자동 튜닝

이 장은 TileLang 원문 일곱 편에서 확인한 내용을 연결해, 행렬 곱 커널이 Python DSL에서 GPU 실행 코드로 바뀌고 튜닝되는 과정을 공부한다. 핵심 흐름은 **타일 단위 계산을 기술하고, 컴파일러가 배치와 하드웨어 명령을 정한 뒤, 후보 구성을 실제 장치에서 비교하는 것**이다. 아래 설명은 원문을 바탕으로 다시 쓴 학습 자료다. 원문의 API 이름과 예시는 특정 시점의 것이므로 설치 버전과 대상 GPU에서 확인해야 하며, 예시는 개념 설명용 의사 코드다.

## 1. 먼저 GEMM의 모양을 확인한다

전치가 없는 일반 GEMM은 `C ← αAB + βC`를 계산한다. `A`가 `M×K`, `B`가 `K×N`이면 `C`는 `M×N`이다. 이 장에서는 `α=1`, `β=0`으로 두므로 출력 원소는 A의 한 행과 B의 한 열의 내적이다. [BLAS GEMM 명세](https://www.netlib.org/lapack/explore-html/d7/d2b/dgemm_8f_source.html)

두 행렬을 곱하는 예를 보자.

```text
A = [[1, 2, 3],
     [4, 5, 6]]

B = [[1, 2],
     [3, 4],
     [5, 6]]
```

`(2×3) × (3×2)` 연산이므로 C는 `2×2`다. 첫 원소는 `1×1 + 2×3 + 3×5 = 22`이고, 전체 결과는 `[[22, 28], [49, 64]]`다. 커널을 짤 때는 이 차원 관계를 먼저 검산해야 잘못된 축이나 출력 크기를 빠르게 찾는다.

## 2. TileLang 코드는 계산을 타일로 나눈다

원문은 `@tilelang.jit`을 바깥쪽 커널 빌더에, `@T.prim_func`를 내부 저수준 함수에 붙이는 구조를 설명한다. 내부 함수의 입력은 `T.Tensor(shape, dtype)` 형태로 기술한다. `T.Kernel`은 GPU 작업의 격자와 스레드 수를 정하고, `T.alloc_shared`와 `T.alloc_fragment`는 각각 공유 메모리와 레지스터 계열의 타일 저장 공간을 나타낸다. `T.copy`, `T.clear`, `T.Parallel`, `T.gemm` 등 DSL 연산으로 타일을 옮기거나 계산한다.

아래 **구조 의사 코드**는 출력 타일을 구하는 순서를 보여준다. 각 GPU 블록은 하나의 출력 타일을 맡고, K축 구간마다 계산한 부분합을 모두 더한 다음 결과를 기록한다. 예시에는 import, 타일 배치, 경계 처리 구현이 생략되어 있다. [TileLang 행렬 곱 가이드](https://tilelang.tile-ai.cn/deeplearning_operators/matmul.html)

```python
@tilelang.jit
def make_gemm(M, N, K, block_M, block_N, block_K):
    @T.prim_func
    def kernel(A: T.Tensor((M, K), "float16"),
               B: T.Tensor((K, N), "float16"),
               C: T.Tensor((M, N), "float16")):
        with T.Kernel(T.ceildiv(N, block_N),
                      T.ceildiv(M, block_M), threads=128) as (bx, by):
            # (by, bx)가 맡은 출력 타일의 fragment 누산기를 한 번 0으로 초기화한다.
            for k_tile in T.serial(T.ceildiv(K, block_K)):
                # A의 (by, k_tile) 타일과 B의 (k_tile, bx) 타일을 공유 메모리에 복사한다.
                # 두 타일의 곱을 출력 타일의 누산기에 더한다.
                ...
            # K축 반복이 끝나면 누산기를 C의 (by, bx) 타일에 한 번 기록한다.
    return kernel
```

`ceildiv(M, block_M)`은 M축 타일이 모자라는 마지막 조각까지 포함하도록 격자 크기를 올림 계산한다. 예를 들어 `M=130`, `block_M=64`이면 M축에 블록 3개가 필요하며 마지막 타일 행에는 유효한 행이 2개뿐이다. 공유 메모리로 옮길 때는 A의 M·K축과 B의 K·N축 범위를 검사하고, 범위 밖의 입력은 메모리에서 읽지 않고 타일의 해당 칸을 0으로 채운다. C를 기록할 때는 유효한 행과 열에만 쓴다.

### 자체 실습 · 출력 타일과 K축 반복 횟수

`M=70`, `N=95`, `K=100`이고 `block_M=32`, `block_N=64`, `block_K=32`다. 출력 타일은 몇 개이며, 각 출력 타일은 K축을 몇 번 순회하는가?

**정답** M 방향은 `ceildiv(70, 32) = 3`, N 방향은 `ceildiv(95, 64) = 2`이므로 출력 타일은 `3×2 = 6`개다. 각 타일은 K축에서 `ceildiv(100, 32) = 4`번 곱을 누적한다. 마지막 K축 구간의 유효 길이는 `100 − 3×32 = 4`다.

## 3. Layout과 Fragment가 메모리·스레드 배치를 잇는다

논리적인 타일 인덱스가 GPU 메모리에서 어떤 순서로 놓이고 어느 스레드가 처리하는지는 별도의 배치 문제다. 원문은 `Layout`을 논리 인덱스에서 물리 메모리 인덱스로 가는 매핑으로, `Fragment`를 레지스터에 담긴 값과 스레드별 작업 배치까지 표현하는 추상화로 설명한다. 이를 잘 정하면 협력 스레드가 값을 효율적으로 읽고 계산할 수 있다.

TileLang은 `T.alloc_shared`나 `T.alloc_fragment`를 통해 배치를 추론하는 경우가 있고, GEMM 같은 연산에 맞춰 필요한 변환도 컴파일러가 삽입할 수 있다고 원문은 설명한다. 다만 자동 추론이 모든 커널에서 최적 배치를 보장한다고 받아들이면 안 된다. 자료 이동량, 접근 패턴, 동기화, 점유율은 성능 분석과 측정으로 확인해야 한다.

**예시:** 연속된 행 원소를 여러 스레드가 나눠 읽으면 전역 메모리 접근이 합쳐질 수 있다. 반대로 스레드 배치와 주소 간격이 맞지 않으면 같은 양의 데이터를 읽어도 메모리 트래픽이 비효율적일 수 있다. 따라서 “타일 크기”와 “그 타일을 어떤 스레드가 읽는가”를 함께 생각한다.

## 4. Tensor Core 명령 선택은 연산 형태와 대상 장치에 달린다

원문은 전통적 MMA와 WGMMA 같은 GPU 행렬 연산 경로를 소개하고, 상위 DSL의 GEMM 연산이 대상 아키텍처·데이터형·크기 등에 따라 하위 명령과 레이아웃, 동기화 방식으로 낮아지는 흐름을 설명한다. TileLang 소스에서 `T.gemm`으로 표현한 연산을 컴파일러가 타깃에 맞는 구현으로 변환한다는 뜻이다.

이를 “항상 특정 명령을 자동으로 사용한다”거나 “최신 GPU에서 무조건 빠르다”는 보장으로 이해하지 않는다. 원문의 Tensor Core 세대별 예시는 작성 당시의 기술 설명이며, 실제 선택은 설치한 TileLang/TVM 버전과 GPU 지원 범위에 달려 있다. 생성된 코드나 프로파일 결과를 확인하고, 동일한 입력·정확성 조건에서 비교해야 한다.

## 5. JIT 호출에서 TIR Pass까지

2절의 지연 컴파일 방식에서 빌더 본문의 `return kernel`은 `@T.prim_func`로 만든 `PrimFunc`를 JIT 래퍼에 넘긴다. 호출자가 데코레이터가 적용된 `make_gemm(...)`에 행렬의 차원과 타일 크기를 전달하면 JIT 래퍼가 그 설정에 맞는 `JITKernel` 객체를 반환한다. 실제 텐서는 커널을 실행할 때 전달한다. 이 객체로 생성 코드와 프로파일 정보도 확인할 수 있다. 원문은 특수화 인자가 같을 때 컴파일 산출물을 재사용하는 캐시도 다룬다. [TileLang JIT API 문서](https://tilelang.tile-ai.cn/autoapi/tilelang/jit/index.html)

내부 표현인 TIR(Tensor Intermediate Representation)은 고수준 DSL과 기계별 코드 생성 사이에서 컴파일러가 변환·최적화하는 중간 표현이다. 원문은 여러 Pass가 차례로 TIR을 다듬는 과정을 설명하며, 예시로 단순화, 레이아웃 추론, Tile 연산 낮추기, fence proxy 삽입, 공유 메모리 할당 병합, 타깃별 최적화를 언급한다. 각 Pass는 앞선 변환 결과를 입력으로 받으므로 **순서가 의미를 가진다**. 예컨대 고수준 타일 연산을 하드웨어 수준으로 낮춘 다음에는 더 구체적인 메모리·동기화 최적화를 수행할 수 있다.

```text
TileLang DSL / T.prim_func
        ↓ lower
TIR 변환 Pass들 (정규화·레이아웃·타깃별 최적화 등)
        ↓ 코드 생성
대상 GPU 실행 커널
```

Pass 이름은 원문에서 든 사례이지 모든 버전에 공통인 고정 파이프라인 목록은 아니다. 문제가 생기면 “DSL 식이 잘못됐는지”, “낮아진 TIR에서 배치·동기화가 기대와 다른지”, “대상별 코드 생성에서 병목인지”를 단계별로 구분하면 조사 범위를 좁히기 쉽다.

## 6. 자동 튜닝은 후보 탐색을 실측으로 바꾼다

타일 크기(`block_M`, `block_N`, `block_K`), 파이프라인 단계 수(`num_stages`), 스레드 수(`thread_num`) 등은 커널 성능에 영향을 준다. 하나의 설정이 모든 행렬 크기와 장치에서 가장 빠르다고 가정하기 어렵다. 원문의 자동 튜너 흐름은 다음과 같다.

1. 커널을 매개변수화하고 탐색할 설정 목록을 만든다.
2. 각 설정에 맞춰 커널을 컴파일한다.
3. 실제 장치에서 워밍업과 반복 측정을 수행한다.
4. 선택적으로 참조 프로그램과 비교해 정확성을 확인한다.
5. 측정 결과 중 빠른 설정과 컴파일된 커널을 반환하고, 재탐색을 줄이기 위해 결과를 캐시한다.

원문 예시는 `@tilelang.autotune(configs=..., warmup=3, rep=20, ref_prog=...)`와 JIT 커널을 결합한다. 이는 원문에 나온 사용 형태이며 실제 인자명과 지원 여부는 버전 문서에서 확인해야 한다. 검색 공간이 커질수록 컴파일·측정 시간이 증가한다. 그러므로 먼저 타일 크기와 스레드 수처럼 영향이 큰 변수를 소수 후보로 좁힌 뒤, 정확성 검사를 통과한 후보끼리 비교하는 것이 합리적이다.

`block_M ∈ {64,128}`, `block_N ∈ {64}`, `thread_num ∈ {128,256}`이면 조합은 `2×1×2=4`개다. 같은 조건에서 실행 시간을 밀리초로 측정하고, 정확성 검사를 통과한 후보 중 실행 시간이 가장 짧은 설정을 고른다. 이 결과는 시험한 네 가지 조합에 한정된다. [TileLang 자동 튜닝 가이드](https://tilelang.tile-ai.cn/programming_guides/autotuning.html)

측정 비교에서는 입력 크기, 데이터형, GPU, 소프트웨어 버전, 워밍업/반복 횟수와 정확성 기준을 함께 기록한다. 캐시는 같은 조건의 재실행 비용을 줄이는 데 유용하지만, 장치나 컴파일 설정이 달라졌을 때 이전 결과가 여전히 적절한지는 따로 확인해야 한다. 숫자 하나만 남기기보다 후보 설정과 측정 조건을 남기면 나중에 결과를 재현하고 해석하기 쉽다.

### 자체 실습 · 후보 수와 결과 해석

`block_M` 값 3개, `block_N` 값 2개, `thread_num` 값 3개를 전부 조합하면 후보는 몇 개인가? 같은 장치에서 정확성 검사를 통과한 두 설정의 실행 시간이 각각 `0.42 ms`, `0.36 ms`라면 어느 쪽을 고르는가?

**정답** 조합은 `3×2×3 = 18`개이며, 두 후보 중에서는 `0.36 ms` 설정을 고른다. 측정 결과의 적용 범위는 사용한 입력, 장치, 소프트웨어 버전과 반복 측정 조건이다.

## 7. 공부·디버깅 순서

1. `A(M×K)`, `B(K×N)`, `C(M×N)` 모양과 데이터형을 손으로 검산한다.
2. 타일 크기와 격자 수, 경계 타일을 계산해 본다.
3. 공유 메모리와 fragment의 역할, 각 타일에 대한 스레드 배치를 설명한다.
4. 커널을 실행해 참조 계산과 결과를 비교한다.
5. JIT 컴파일과 TIR 변환 단계에서 생성 구조를 관찰한다.
6. 정확성을 통과한 소수 후보를 같은 장치에서 반복 측정하고, 결과와 조건을 기록한다.

## 핵심 용어

- **GEMM:** 행렬 곱에 스칼라를 곱해 기존 출력에 누적하는 연산. 전치 없이 계산할 때는 `C ← αAB + βC`다.
- **Tile(타일):** 큰 행렬을 나눠 처리하는 작은 블록.
- **Layout:** 논리 인덱스를 메모리 배치에 대응시키는 규칙.
- **Fragment:** 스레드별 레지스터 작업과 연산 배치를 나타내는 타일 조각.
- **Tensor Core / MMA:** GPU의 행렬 연산 경로와 그 연산 형태를 가리키는 용어. 사용 가능성과 선택은 장치·버전 조건을 따른다.
- **JIT:** 실행 요청에 따라 커널을 컴파일하거나 특수화하는 방식.
- **TIR:** TileLang/TVM 계열 컴파일 과정에서 변환되는 텐서 중간 표현.
- **Pass:** 중간 표현에 한 가지 변환이나 최적화를 적용하는 컴파일 단계.
- **Auto-tuning:** 후보 설정을 반복 컴파일·측정해 조건에 맞는 빠른 구성을 찾는 과정.
- **Warmup / 반복 측정:** 초기 실행 영향을 줄이고 여러 번 측정해 비교를 안정시키는 절차.
- **검색 공간:** 자동 튜너가 시도할 파라미터 값과 조합의 집합.

## 원문 출처

아래 글의 본문을 읽고 개념을 재구성했다. 원문은 중국어이며, 각 링크는 출처 확인용이다.

- [ID 153323843 — TileLang 문서·GEMM 예제](https://lvynote.blog.csdn.net/article/details/153323843)
- [ID 153336915 — TileLang 언어 인터페이스와 JIT](https://lvynote.blog.csdn.net/article/details/153336915)
- [ID 153337754 — Tensor Core와 MMA/WGMMA 소개](https://lvynote.blog.csdn.net/article/details/153337754)
- [ID 153341911 — Layout과 Fragment](https://lvynote.blog.csdn.net/article/details/153341911)
- [ID 153342438 — JITKernel 내부](https://lvynote.blog.csdn.net/article/details/153342438)
- [ID 153342984 — TIR Pass 변환 파이프라인](https://lvynote.blog.csdn.net/article/details/153342984)
- [ID 153343755 — 자동 튜닝기](https://lvynote.blog.csdn.net/article/details/153343755)

<details>
<summary>원문 제목의 한국어 번역과 출처</summary>

- [TileLang 문서, 벤치마크와 GEMM 예제](https://lvynote.blog.csdn.net/article/details/153323843)
- [TileLang의 언어 인터페이스와 `T.prim_func`, `@tilelang.jit`의 내부 동작](https://lvynote.blog.csdn.net/article/details/153336915)
- [텐서 코어의 MMA와 WGMMA, 연산 경로 자동 선택](https://lvynote.blog.csdn.net/article/details/153337754)
- [TileLang의 레이아웃과 타일 관리, `Layout`과 `Fragment`](https://lvynote.blog.csdn.net/article/details/153341911)
- [`JITKernel`이 감싸는 컴파일 절차](https://lvynote.blog.csdn.net/article/details/153342438)
- [`JITKernel` 내부에서 컴파일 패스를 거치며 TIR(중간 표현) 변환하기](https://lvynote.blog.csdn.net/article/details/153342984)
- [자동 튜너의 후보 탐색·컴파일·테스트, 최적 설정의 재사용과 `@autotune` 데코레이터](https://lvynote.blog.csdn.net/article/details/153343755)

</details>
