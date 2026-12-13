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

GEMM은 일반 행렬 곱 누적 연산이다. 입력 `A`의 모양이 `M×K`, `B`가 `K×N`이면 결과 `C`의 모양은 `M×N`이다. 각 출력 원소는 A의 한 행과 B의 한 열의 내적이다.

예를 들어 아래 행렬은

\[
A=\begin{bmatrix}1&2&3\\4&5&6\end{bmatrix},\qquad
B=\begin{bmatrix}1&2\\3&4\\5&6\end{bmatrix}
\]

`(2×3) × (3×2)` 연산이므로 C는 `2×2`다. 첫 원소는 `1×1 + 2×3 + 3×5 = 22`이고, 전체 결과는 `[[22, 28], [49, 64]]`다. 커널을 짤 때는 이 차원 관계를 먼저 검산해야 잘못된 축이나 출력 크기를 빠르게 찾는다.

## 2. TileLang 코드는 계산을 타일로 나눈다

원문은 `@tilelang.jit`을 바깥쪽 커널 빌더에, `@T.prim_func`를 내부 저수준 함수에 붙이는 구조를 설명한다. 내부 함수의 입력은 `T.Tensor(shape, dtype)` 형태로 기술한다. `T.Kernel`은 GPU 작업의 격자와 스레드 수를 정하고, `T.alloc_shared`와 `T.alloc_fragment`는 각각 공유 메모리와 레지스터 계열의 타일 저장 공간을 나타낸다. `T.copy`, `T.clear`, `T.Parallel`, `T.gemm` 등 DSL 연산으로 타일을 옮기거나 계산한다.

아래는 원문의 구성을 단순화한 **구조 의사 코드**다. import, 세부 layout, edge tile 처리, 버전별 인자 등이 생략되어 있어 그대로 실행되는 완성 코드가 아니다.

```python
@tilelang.jit
def make_gemm(M, N, K, block_M, block_N, block_K):
    @T.prim_func
    def kernel(A: T.Tensor((M, K), "float16"),
               B: T.Tensor((K, N), "float16"),
               C: T.Tensor((M, N), "float16")):
        with T.Kernel(T.ceildiv(N, block_N),
                      T.ceildiv(M, block_M), threads=128) as (bx, by):
            # A와 B의 현재 타일을 shared memory로 복사
            # fragment에서 타일 GEMM을 계산하고 C의 해당 영역에 기록
            ...
    return kernel
```

`ceildiv(M, block_M)`은 M축 타일이 모자라는 마지막 조각까지 포함하도록 격자 크기를 올림 계산한다. 예를 들어 `M=130`, `block_M=64`이면 `ceildiv=3`이므로 세 블록이 필요하다. 마지막 블록은 유효한 행이 2개뿐이므로, 실제 커널은 경계 접근을 안전하게 처리해야 한다. 원문 예시의 구체적인 edge 처리 코드는 이 의사 코드에 포함하지 않았다.

### 확인 문제

`M=96`, `N=70`, `block_M=32`, `block_N=32`일 때 격자에는 몇 개의 타일이 필요한가?

**정답:** M 방향은 `ceildiv(96,32)=3`, N 방향은 `ceildiv(70,32)=3`이므로 총 `3×3=9`개다. N의 마지막 타일에는 유효 열 6개만 있다.

## 3. Layout과 Fragment가 메모리·스레드 배치를 잇는다

논리적인 타일 인덱스가 GPU 메모리에서 어떤 순서로 놓이고 어느 스레드가 처리하는지는 별도의 배치 문제다. 원문은 `Layout`을 논리 인덱스에서 물리 메모리 인덱스로 가는 매핑으로, `Fragment`를 레지스터에 담긴 값과 스레드별 작업 배치까지 표현하는 추상화로 설명한다. 이를 잘 정하면 협력 스레드가 값을 효율적으로 읽고 계산할 수 있다.

TileLang은 `T.alloc_shared`나 `T.alloc_fragment`를 통해 배치를 추론하는 경우가 있고, GEMM 같은 연산에 맞춰 필요한 변환도 컴파일러가 삽입할 수 있다고 원문은 설명한다. 다만 자동 추론이 모든 커널에서 최적 배치를 보장한다고 받아들이면 안 된다. 자료 이동량, 접근 패턴, 동기화, 점유율은 성능 분석과 측정으로 확인해야 한다.

**예시:** 연속된 행 원소를 여러 스레드가 나눠 읽으면 전역 메모리 접근이 합쳐질 수 있다. 반대로 스레드 배치와 주소 간격이 맞지 않으면 같은 양의 데이터를 읽어도 메모리 트래픽이 비효율적일 수 있다. 따라서 “타일 크기”와 “그 타일을 어떤 스레드가 읽는가”를 함께 생각한다.

## 4. Tensor Core 명령 선택은 연산 형태와 대상 장치에 달린다

원문은 전통적 MMA와 WGMMA 같은 GPU 행렬 연산 경로를 소개하고, 상위 DSL의 GEMM 연산이 대상 아키텍처·데이터형·크기 등에 따라 하위 명령과 레이아웃, 동기화 방식으로 낮아지는 흐름을 설명한다. TileLang 소스에서 `T.gemm`으로 표현한 연산을 컴파일러가 타깃에 맞는 구현으로 변환한다는 뜻이다.

이를 “항상 특정 명령을 자동으로 사용한다”거나 “최신 GPU에서 무조건 빠르다”는 보장으로 이해하지 않는다. 원문의 Tensor Core 세대별 예시는 작성 당시의 기술 설명이며, 실제 선택은 설치한 TileLang/TVM 버전과 GPU 지원 범위에 달려 있다. 생성된 코드나 프로파일 결과를 확인하고, 동일한 입력·정확성 조건에서 비교해야 한다.

## 5. JIT 호출에서 TIR Pass까지

원문에서 `@tilelang.jit`으로 만든 함수는 커널 빌더이자 컴파일 결과를 다루는 JITKernel 객체를 반환하는 구조로 설명된다. 호출 인자에 따라 커널을 낮추고 컴파일하며, 프레임워크 텐서와 연결하고, 생성 결과나 프로파일 정보를 얻는 역할이 포함된다. 원문은 컴파일 산출물 캐시와 특수화된 인자에 따른 재사용도 다룬다. 이 세부 동작은 버전에 따라 달라질 수 있으므로 사용 중인 버전의 공개 인터페이스를 기준으로 확인한다.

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

**작은 검색 공간 예:** `block_M ∈ {64,128}`, `block_N ∈ {64}`, `thread_num ∈ {128,256}`이면 조합은 `2×1×2=4`개다. 이를 측정해 최고값을 고르더라도 결과는 그 네 후보 중의 승자다. 검색 공간에 더 나은 구성이 빠져 있으면 전체 최적해라고 말할 수 없다.

측정 비교에서는 입력 크기, 데이터형, GPU, 소프트웨어 버전, 워밍업/반복 횟수와 정확성 기준을 함께 기록한다. 캐시는 같은 조건의 재실행 비용을 줄이는 데 유용하지만, 장치나 컴파일 설정이 달라졌을 때 이전 결과가 여전히 적절한지는 따로 확인해야 한다. 숫자 하나만 남기기보다 후보 설정과 측정 조건을 남기면 나중에 결과를 재현하고 해석하기 쉽다.

### 연습: 후보 수와 결과 해석

`block_M` 3개, `block_N` 2개, `thread_num` 2개 후보를 전부 조합하면 몇 개를 측정해야 하는가? 최고 성능 설정 하나를 찾았다면 그것을 모든 GPU에 최적이라고 말해도 되는가?

**정답:** `3×2×2=12`개다. 모든 조합을 측정했다 해도 그 입력·장치·버전·측정 조건에서 검색한 후보 중 가장 빠르다는 뜻이다. 다른 GPU나 행렬 모양까지 최적이라고 일반화하지 않는다.

## 7. 공부·디버깅 순서

1. `A(M×K)`, `B(K×N)`, `C(M×N)` 모양과 데이터형을 손으로 검산한다.
2. 타일 크기와 격자 수, 경계 타일을 계산해 본다.
3. 공유 메모리와 fragment의 역할, 각 타일에 대한 스레드 배치를 설명한다.
4. 커널을 실행해 참조 계산과 결과를 비교한다.
5. JIT 컴파일과 TIR 변환 단계에서 생성 구조를 관찰한다.
6. 정확성을 통과한 소수 후보를 같은 장치에서 반복 측정하고, 결과와 조건을 기록한다.

## 핵심 용어

- **GEMM:** 행렬 곱을 누적하는 연산. `M×K`와 `K×N`을 곱해 `M×N`을 만든다.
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
<summary>중국어 원문 제목과 출처 정보</summary>

- `[tile-lang] docs | 基准测试 | GEMM示例` — [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153323843)
- `[tile-lang] 语言接口 | T.prim_func & @tilelang.jit | 底层原理` — [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153336915)
- `[tile-lang] 张量核心 | 传统MMA-＞WGMMA | 底层自动选择优化` — [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153337754)
- `[tile-lang] 布局与分块管理 | Layout | Fragment` — [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153341911)
- `[tile-lang] JITKernel | 编译程序的智能封装` — [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153342438)
- `[tile-lang] JITKernel内部 | Pass流水线链式转换TIR(中间表示)` — [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153342984)
- `[tile-lang] 自动调优器 | 遍历-编译-测试 | 记忆最优解 | @autotune装饰器` — [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153343755)

</details>
