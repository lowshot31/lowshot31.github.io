---
title: "3D 등변 신경망 기초: e3nn의 Irreps, 텐서곱, 배포"
description: 회전·반사 대칭을 보존하는 표현과 계층을 이해하고 학습·배포에서 확인할 점을 정리한다.
stage: e3nn-equivariant-networks
order: 26
kind: 원문 기반 심화 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, e3nn, equivariance, geometric-deep-learning]
source_ids: [150617935, 150641776, 150701587, 150649810, 150650502]
coverage_status: complete
sources-read: [150617935, 150641776, 150701587, 150649810, 150650502]
---

# 3D 등변 신경망 기초: e3nn의 Irreps, 텐서곱, 배포

## 읽은 원문과 학습 목표

아래 다섯 CSDN 원문 본문을 Chrome에서 확인했다. e3nn을 사용해 회전·반사 대칭성을 구조에 넣는 설명을 연결했다. 본문에는 현재 저장소에서 검증하지 않은 코드와 일부 수식/숫자 오류가 있다. 오류는 아래에서 바로잡고, API는 e3nn 버전과 대조한다.

| ID | 실제 확인한 본문 |
| --- | --- |
| 150617935 | `Irrep`/`Irreps`, 차원과 parity, e3nn quick start |
| 150641776 | 구면 조화 함수와 벡터, `FullTensorProduct`와 Clebsch–Gordan 규칙 |
| 150701587 | 등변 `o3.Linear`와 `e3nn.nn.Gate` |
| 150649810 | `BatchNorm`의 component/norm 정규화와 `normalize2mom` |
| 150650502 | e3nn JIT wrapper, script/trace/compile mode와 사용자 입력 예 |

선수 지식은 벡터·행렬, Python/PyTorch 텐서, 회전 좌표계의 기초다. 이 장을 마치면 어떤 특징이 회전 불변인지 회전 등변인지 설명하고, Irreps 조합의 차원을 계산하며, 레이어 선택과 모델 배포 전에 검토할 수 있다.

## 1. 등변성: 좌표를 바꾸면 출력도 정해진 방식으로 바뀌기

회전 불변(invariant)은 입력을 회전해도 출력이 그대로인 성질이다. 등변(equivariant)은 입력을 회전하면 출력도 그 물리량에 맞는 표현 규칙으로 회전하는 성질이다. 점의 온도는 스칼라 불변값으로 다루기 쉽고, 속도 벡터는 좌표계를 회전하면 성분도 함께 바뀌어야 한다. e3nn은 데이터 유형과 대칭을 명시해 이 관계를 네트워크 구성에 반영한다. (원문 150617935)

## 2. Irrep 표기로 특징의 변환 규칙을 선언하기

3차원 직교군 O(3)는 회전과 반사를 포함한다. 차수 `l`은 회전 성분의 변환 규칙을 정하고 차원은 `2l+1`이다. parity `e/o`는 공간 반전 `x → −x`에서 각각 양과 음의 부호를 뜻한다. 한 평면에 대한 반사는 공간 반전과 회전의 합성이므로 일반 벡터의 모든 성분에 같은 부호를 곱하면 그 반사가 되지는 않는다. 원문은 `0e`를 스칼라, `1o`를 극성 벡터로 소개한다. `2e`는 다섯 차원의 2차 무흔적 대칭 텐서 성분과 연결된다. [e3nn 공식 Irreps 문서](https://docs.e3nn.org/en/stable/api/o3/o3_irreps.html)

여러 타입을 묶은 `Irreps`는 직합 표기다. 예를 들어 `2x0e + 1x1o + 1x2e`는 스칼라 2개, 벡터 1개, 2e 성분 하나를 포함한다. 차원은 각 multiplicity와 `(2l+1)`의 곱을 더한다.

```python
def irreps_dimension(terms):
    # terms: [(multiplicity, l), ...]
    return sum(multiplicity * (2 * l + 1) for multiplicity, l in terms)

assert irreps_dimension([(2, 0), (1, 1), (1, 2)]) == 10
```

**원문 수치 오류 교정:** 150617935 본문은 같은 구성의 차원을 한 곳에서 9라고 출력한 뒤 2+3+5=10이라고 계산한다. 합산값 10이 맞다. 입력·출력 feature의 텐서 마지막 차원을 정할 때 이처럼 예제 숫자를 다시 계산한다.

## 3. 구면 조화 함수로 방향을 표현하기

구면 조화 함수는 구 표면의 방향 신호를 각 차수 `l`의 기저 성분으로 분해한다. 한 차수에 `2l+1`개 성분이 있고, 원문은 각 차수의 parity가 `(-1)^l`인 구면 조화의 예를 든다. `l=0`은 상수 성분(`0e`), `l=1`은 벡터형(`1o`), `l=2`는 `2e`와 짝을 이룬다. 이는 좌표에서 얻은 방향 정보를 대칭 규칙에 맞는 Irreps로 구성하는 방법이다. (원문 150641776)

`o3.spherical_harmonics`에 방향을 주면 선택한 차수의 기저함수를 그 방향에서 평가한다. 한 방향에서 나온 값과 구면 전체에 정의된 신호를 기저로 전개한 계수는 서로 다른 양이다. 입력 정규화와 기저 정규화 옵션에 따라 평가값의 크기는 달라질 수 있다. [e3nn 공식 구면 조화 함수 문서](https://docs.e3nn.org/en/stable/api/o3/o3_sh.html)

## 4. 텐서곱으로 대칭 유형을 지키며 특징 결합하기

두 Irrep을 결합할 때 허용되는 출력 각운동량은 `|l1-l2|`부터 `l1+l2`까지 정수 단계다. parity는 `p_out = p1 * p2`다. 이 규칙을 Clebsch–Gordan decomposition이라 부른다. (원문 150641776)

| 입력 조합 | 가능한 출력 | 직관적 예 |
| --- | --- | --- |
| `0e × 1o` | `1o` | 스칼라 크기로 벡터를 조절 |
| `1o × 1o` | `0e + 1e + 2e` | 내적 스칼라, 외적형 pseudovector, 무흔적 2차 텐서 |

`o3.FullTensorProduct`는 이런 경로를 계산한다. 학습 가능한 가중치 없이 정해진 대칭 결합을 수행하는 예를 원문이 보인다. (원문 150641776)

## 5. 등변 선형층과 비선형 Gate

`o3.Linear`는 입력/출력 Irreps를 지정하고, 같은 `l`과 parity를 가진 성분 사이의 multiplicity를 학습 가중치로 섞는다. 서로 다른 유형을 단순 선형층으로 바꾸지 않는 제약이 equivariance를 보존한다. (원문 150701587)

일반 ReLU를 벡터 성분 각각에 직접 적용하면 회전과 활성화 연산 순서가 서로 교환되지 않아 등변성을 깨뜨릴 수 있다. 원문은 `e3nn.nn.Gate`에서 스칼라 활성화를 만든 뒤 그 스칼라로 벡터/고차 Irrep을 곱해 크기를 조절하는 구조를 소개한다. 방향 자체를 성분별 비선형으로 찌그러뜨리지 않는 것이 핵심이다. (원문 150701587)

## 6. 정규화는 Irreps의 형태를 고려해야 한다

원문은 e3nn BatchNorm이 스칼라와 비스칼라 Irrep의 통계 차이를 반영한다고 설명한다. 짝수 스칼라 `0e`의 평균은 중심 이동에 쓸 수 있다. 회전하는 벡터를 좌표별로 다른 비율로 정규화하면 회전 등변성이 깨질 수 있다. `component`는 하나의 Irrep 안에서 차원 수로 나눈 제곱 노름을 쓰고, `norm`은 제곱 노름 전체를 쓴다. 두 방식 모두 한 벡터에 스케일 하나를 공유한다. [e3nn 공식 BatchNorm 문서](https://docs.e3nn.org/en/stable/api/nn/nn_bn.html)

```python
import torch

x = torch.randn(4096, 3)  # 회전 성분을 가진 vector batch라는 가정
component_mean_square = x.square().mean()
norm_square = x.square().sum(dim=-1).mean()
print(component_mean_square, norm_square)
```

이 코드는 두 통계량의 차이를 보이는 수학 예다. 실제 e3nn BatchNorm은 Irreps grouping, batch dimensions, training/eval 상태와 running statistics를 관리하므로 이 코드를 직접 BatchNorm 대체 구현으로 사용하지 않는다.

## 7. TorchScript 컴파일과 배포 검증

JIT 원문은 정적 계산 그래프에 맞는 tracing과 입력값에 따라 실행 경로가 달라지는 scripting을 구분하고, e3nn `util.jit` 도구가 `compile_mode`를 참고해 자식 모듈을 재귀적으로 처리하는 개요를 설명한다. 실제 배포에서는 컴파일 전후 출력을 검증하고, trace로 기록한 예시와 다른 입력 모양·분기를 포함해 평가한다. (원문 150650502)

원문은 컴파일 전후 값이 일치하는지 assert하는 예도 든다. 현재 PyTorch/e3nn 버전의 API·성능은 별도로 검증해야 하며, 이 설명만으로 TorchScript가 최신 권장 배포 선택지라고 주장하지 않는다. (원문 150650502)

**원문 범위 주의:** 배포 글 중간의 generic `@compile_mode`/Cython 설명은 e3nn JIT 사용법과 다른 예시가 섞여 있다. Cython `@cython.compile` 예제와 “10–100배” 성능 주장은 이 교재의 e3nn 배포 가이드로 채택하지 않는다. e3nn에서 직접 확인한 중심 내용은 `e3nn.util.jit`의 compile modes와 예제 흐름이다. (원문 150650502)

## 실습과 답안

1. `3x0e + 2x1o + 1x2e`의 feature dimension을 계산하라.
2. 두 `1o` 벡터를 곱했을 때 허용되는 `l`과 parity를 구하라.
3. 벡터에 ReLU를 각 좌표별로 바로 적용하는 것이 위험한 이유는?

**답안:** 1) `3×1 + 2×3 + 1×5 = 14`다. 2) `l=0,1,2`, parity `(-1)×(-1)=+1`이므로 `0e + 1e + 2e`다. 3) 좌표축에 따라 다른 비선형 결과를 만들어, 회전 후 활성화한 값과 활성화 후 회전한 값이 달라질 수 있다.

## 용어

| 용어 | 뜻 |
| --- | --- |
| invariant | 대칭 변환 뒤에도 값이 유지되는 성질 |
| equivariant | 입력 변환에 따라 출력도 정해진 표현 규칙으로 변환되는 성질 |
| irreducible representation | 대칭 변환 법칙의 기본 블록을 설명하는 표현 |
| multiplicity | 같은 Irrep 유형을 몇 개 포함하는지 |
| parity | 공간 반전에서 같은 부호를 유지하는지 뒤집는지를 나타내는 짝/홀 표시 |
| spherical harmonics | 방향 함수의 기저로 쓰이는 구면 함수 |
| Clebsch–Gordan | 두 Irrep을 결합할 때 허용되는 출력 표현의 분해 규칙 |
| trace | 예시 입력에서 실행된 연산을 기록해 그래프로 만드는 컴파일 방식 |
| script | 지원하는 Python 제어 흐름을 분석해 TorchScript로 변환하는 방식 |

## 출처와 라이선스

- [150617935: e3nn 개요와 Irreps](https://lvynote.blog.csdn.net/article/details/150617935)
- [150641776: 구면 조화 함수와 텐서곱](https://lvynote.blog.csdn.net/article/details/150641776)
- [150701587: 등변 선형층과 Gate](https://lvynote.blog.csdn.net/article/details/150701587)
- [150649810: e3nn 정규화](https://lvynote.blog.csdn.net/article/details/150649810)
- [150650502: TorchScript JIT와 e3nn](https://lvynote.blog.csdn.net/article/details/150650502)

원문 저작자는 CSDN 블로그 lvy-이며, 확인한 페이지의 저작권 표시는 CC BY-SA 4.0과 원문 출처 표시를 요구한다. 이 해설은 원문 출처 URL·저작자 표시를 보존하고 동일조건변경허락을 유지한다. 코드와 최신 API·속도는 해당 페이지/라이브러리 버전에서 따로 검증해야 한다.
