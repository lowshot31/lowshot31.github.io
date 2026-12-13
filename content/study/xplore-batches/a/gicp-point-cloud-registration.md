---
title: "점군 정합 실전: 전처리·GICP·결과 진단·Traits"
description: 점군을 정합하기 위한 downsampling과 이웃 검색, ICP/GICP 오차, RegistrationResult, PCL 어댑터와 C++ traits를 원문 기반으로 공부한다.
stage: gicp-registration
order: 29
kind: 원문 기반 심화 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, point-cloud, gicp, icp, pcl, kd-tree, cpp]
source_ids: [149223283, 149232614, 149233095]
coverage_status: complete
sources-read: [149223283, 149232614, 149233095]
---

# 점군 정합 실전: 전처리·GICP·결과 진단·Traits

## 학습 목표와 준비물

이 장에서는 두 3차원 점군을 맞추는 작업을 입력 준비부터 결과 해석까지 따라간다. 점군을 줄이고 이웃을 찾는 이유, ICP·point-to-plane·GICP가 오차를 정의하는 방식, 변환 행렬과 수렴 통계를 읽는 법, 서로 다른 C++ 자료형을 traits로 통합하는 아이디어를 익힌다. 세 편의 CSDN 글을 실제 본문으로 읽고 교재 형태로 다시 구성했다. 원문에 나온 수치 표와 API 예시는 실제 저장소의 현재 버전에서 재현한 결과가 아니다.

**선행 지식:** 3차원 좌표와 행렬 곱셈, Python 배열 또는 C++ 템플릿의 기초. SLAM 경험은 필요하지 않다.

### 이 장의 흐름

```mermaid
flowchart LR
  A[원본 source / target 점군] --> B[필요 시 voxel downsampling]
  B --> C[법선·공분산 추정]
  C --> D[검색 인덱스: KD-tree 등]
  D --> E[대응점과 오차 계산]
  E --> F[회전·이동 최적화]
  F --> G[RegistrationResult 진단]
  G --> H[후속 SLAM/지도 갱신]
```

## 1. 정합이 찾는 것: source를 target 좌표계에 놓는 변환

점군 정합은 source 점군의 점 `p_s`를 변환 `T`로 이동시켜 target 점군에 가능한 한 맞추는 문제다. 강체 변환은 회전 `R`과 이동 `t`로 쓰며, 동차 좌표를 사용하면 `T` 하나로 합성할 수 있다.

```text
p_target_est = R · p_source + t
```

변환 방향을 꼭 확인하자. `T_target_source`라는 이름은 source 좌표의 점을 target 좌표로 보내는 변환이라는 뜻으로 읽는다. 여러 프레임의 변환을 연결할 때 방향을 뒤집거나 곱 순서를 바꾸면 궤적이 잘못된다. 결과 구조와 변환 적용 예는 원문 149223283에 제시되어 있다. [149223283](https://lvynote.blog.csdn.net/article/details/149223283)

### 작은 계산 예시 (직접 만든 예)

source의 점이 `(1, 0, 0)`이고 z축으로 90도 회전한 뒤 `(2, 0, 0)`만큼 이동한다고 하자. 회전 결과는 `(0, 1, 0)`이고, 이동까지 적용하면 `(2, 1, 0)`이다. 이 단순한 예로 다음 두 질문을 검사할 수 있다.

1. `T`를 점의 왼쪽에 곱할 때 좌표가 어느 프레임으로 바뀌는가?
2. 프레임 `A→B`와 `B→C`를 합치면 `T_CA = T_CB · T_BA`인가, 반대 순서인가?

행렬의 좌/우 곱 convention은 라이브러리와 벡터 표기에 따라 다를 수 있으므로 코드에서 실제 convention을 확인한다.

## 2. 먼저 입력을 준비한다: voxel, 법선과 공분산

### Voxel downsampling

밀집한 점을 전부 정합에 쓰면 반복 대응 탐색과 오차 계산 비용이 커진다. voxel downsampling은 공간을 작은 3차원 격자로 나누고 각 칸에서 대표점을 남겨 계산량을 낮춘다. voxel 크기를 키우면 점 수는 줄지만 얇은 구조나 작은 물체가 뭉개질 수 있다. 원문은 `voxelgrid_sampling(points, resolution)` 형태의 예를 보여준다. [149232614](https://lvynote.blog.csdn.net/article/details/149232614)

```python
# 개념 설명용 의사 코드. voxel_downsample는 특정 라이브러리 함수가 아니다.
coarse = voxel_downsample(source_points, voxel_size=0.25)
```

### 법선과 공분산

법선은 한 점 주변 표면의 방향을 나타낸다. 주변 이웃점의 분포로 구할 수 있다. 공분산은 그 점 주변이 어느 방향으로 넓게 퍼져 있는지 나타내므로, 평평한 면과 모서리처럼 다른 기하 구조를 구분하는 데 도움을 준다. 원문은 `estimate_normals_covariances()`와 `preprocess_points()` 형태로 계산 과정을 설명한다. 이 함수명, 기본값과 리턴 타입은 버전에 따라 달라질 수 있다. [149232614](https://lvynote.blog.csdn.net/article/details/149232614)

### 이웃 검색 인덱스

최근접점을 매번 모든 점과 비교하면 점 수가 커질수록 비싸진다. KD-tree는 공간을 계층적으로 나눠 후보를 빠르게 찾는 자료 구조다. voxel/grid 계열은 공간 셀에 점이나 통계를 모아 검색 후보를 좁힌다. 원문은 KD-tree, Gaussian voxel map, 병렬 KD-tree와 KNN 검색 예를 설명한다. [149232614](https://lvynote.blog.csdn.net/article/details/149232614)

복잡도 표는 자료 구조·구현·분포·질의 유형에 따라 달라진다. 원문의 “항상 `O(1)` voxel 조회”, “KD-tree는 `O(log n)`”, 특정 빌드 시간이 보편적으로 성립한다고 받아들이지 않는다. 정확 최근접 검색과 근사 최근접 검색도 구분해야 한다. 큰 점군에서는 **실측 데이터와 실제 라이브러리 API**로 빌드 시간, query 지연, 메모리, recall을 따로 측정한다. [149232614](https://lvynote.blog.csdn.net/article/details/149232614)

## 3. 대응점의 오차를 정한다: ICP, point-to-plane, GICP

정합 반복의 핵심은 대응점을 정하고, 현재 변환에서 그 대응 오차를 계산한 뒤, 오차를 줄이는 방향으로 `R,t`를 갱신하는 것이다. 세 가지 방식은 오차 모델의 차이로 이해하면 편하다. [149233095](https://lvynote.blog.csdn.net/article/details/149233095)

| 모델 | 직관 | 필요한 정보 | 주의점 |
| --- | --- | --- | --- |
| point-to-point ICP | 대응점 두 좌표의 거리 줄이기 | 점 좌표 | 초기 위치와 대응점 품질에 민감 |
| point-to-plane | target 표면의 법선 방향 오차 줄이기 | target 법선 | 평면에서는 잘 맞지만 기하 구조에 따라 특정 방향 이동이 모호할 수 있음 |
| GICP | 양쪽 점 주변 분포의 공분산을 반영 | source·target 공분산 | 공분산 추정과 수치 조건, 대응점 품질에 영향받음 |

점 대 점 오차의 한 예는 잔차 `r = p_t - (R p_s + t)`에 대해 `rᵀr`를 줄이는 것이다. point-to-plane의 제곱 오차는 대상 표면의 단위 법선 `n_t`를 써서 `(n_tᵀr)²`로 계산한다. GICP는 잔차를 공분산으로 정규화해 방향별 불확실성을 반영한다.

```text
Σ = C_t + R C_s Rᵀ
E_GICP = rᵀ Σ⁻¹ r
```

여기서 공분산은 3차원 공간 회전으로 변환해야 한다. 원문 수식이 `T`를 써 축약되어 있어도, 동차 4×4 행렬을 공분산에 그대로 더하거나 곱한다는 뜻으로 읽지 않는다. 실제 구현은 차원에 맞는 회전/잔차 표현을 사용한다. [149233095](https://lvynote.blog.csdn.net/article/details/149233095)

### 견고한 오차와 이상치

잘못 짝지어진 대응점은 최적화를 크게 흔들 수 있다. Huber나 Cauchy 같은 robust loss는 큰 잔차의 영향력을 완만하게 줄이는 접근이다. 원문은 이 커널들을 소개하지만, 특정 임계값이나 반복 횟수 표는 데이터셋별로 검증된 보편 권장값으로 취급하지 않는다. 시작값·outlier 비율·노이즈·센서 특성에 맞춰 평가 세트에서 고른다. [149233095](https://lvynote.blog.csdn.net/article/details/149233095)

## 4. `RegistrationResult`를 성공/실패 판정이 아닌 진단 자료로 읽는다

원문은 결과 객체에 변환 행렬, `converged`, 반복 횟수, 내점 수, Hessian `H`, gradient `b`, 최종 error 등이 들어간다고 설명한다. 실제 이름·필드·바인딩 타입은 설치된 라이브러리 버전과 다를 수 있다. [149223283](https://lvynote.blog.csdn.net/article/details/149223283)

| 결과 값 | 읽는 방법 | 단독 해석의 함정 |
| --- | --- | --- |
| 최종 변환 | source를 target에 옮기는 후보 | 방향/좌표 프레임 불일치 |
| `converged` | 구현의 정지 조건을 만족했는지 | 수렴해도 틀린 local minimum일 수 있음 |
| 반복 횟수 | 얼마나 갱신했는지 | 적다고 항상 좋은 것이 아님 |
| inlier 수 | 유효 대응점의 규모 | 전체 점 수/가시성에 따라 의미가 달라짐 |
| error | 구현별 목적 함수 값 | 다른 비용 함수/전처리 간 직접 비교 불가 |
| `H`, `b` | 최적화의 국소 곡률/기울기 관련 값 | 좌표 convention·스케일·특이성·구현 의미 확인 필요 |

원문은 `inv(H)`를 공분산처럼 사용해 불확실성을 추정하는 예를 든다. 이는 근사 가정과 좌표 convention, 잔차 분산 스케일, gauge freedom, Hessian의 condition이 맞을 때만 의미가 있다. 특이하거나 ill-conditioned한 `H`를 무조건 역행렬로 바꾸면 잘못된 불확실성을 얻을 수 있다. [149223283](https://lvynote.blog.csdn.net/article/details/149223283)

또 원문은 수렴 판정의 특정 epsilon이나 진단 사례 숫자를 제시하지만, 저장소·데이터셋에서 검증된 기준값으로 일반화하지 않는다. 거리 단위(m), 회전 단위(rad), 오차 정의를 먼저 확인한다. 좋은 진단은 변환의 물리적 타당성, 대응점 수, 최종 오차, 다른 프레임 간 연속성, 시각화를 함께 본다. [149223283](https://lvynote.blog.csdn.net/article/details/149223283)

## 5. PCL 어댑터와 C++ traits: 인터페이스를 재사용한다

원문은 `RegistrationPCL`을 PCL의 표준 호출 방식과 small_gicp 정합 엔진을 연결하는 어댑터로 설명하고, `setInputSource`, `setInputTarget`, `align()`과 최종 변환 조회 예시를 든다. 어댑터는 기존 PCL 파이프라인을 유지하면서 내부 구현을 바꿀 때 편리한 경계가 된다. 다만 원문의 “무복사”, “항상 성능 향상” 문구와 표는 현재 버전의 실제 메모리 흐름/벤치마크로 확인한 것이 아니다. 라이브러리 코드와 본인 데이터에서 검증한다. [149223283](https://lvynote.blog.csdn.net/article/details/149223283)

여러 점군 컨테이너에서 공통 알고리즘을 쓰려면 매 알고리즘이 특정 자료형에 묶이지 않게 할 수 있다. C++ traits는 타입마다 `size`, `point`, `normal`, `cov` 등 공통 접근 방법을 특수화로 제공하는 패턴이다. 알고리즘은 그 인터페이스에만 의존하고 PCL/자체 컨테이너별 세부 표현은 traits 구현에 둔다. 원문은 이 구조와 템플릿 특수화 예를 소개한다. [149233095](https://lvynote.blog.csdn.net/article/details/149233095)

```cpp
// 개념 설명용 최소 예시 (실제 small_gicp API가 아님)
template <class Cloud>
struct CloudAccess;

template <>
struct CloudAccess<MyPointCloud> {
  static std::size_t size(const MyPointCloud& cloud) {
    return cloud.points.size();
  }
  static Vec3 point(const MyPointCloud& cloud, std::size_t i) {
    return cloud.points.at(i);
  }
};

template <class Cloud>
void inspect(const Cloud& cloud) {
  for (std::size_t i = 0; i < CloudAccess<Cloud>::size(cloud); ++i) {
    auto p = CloudAccess<Cloud>::point(cloud, i);
    // 자료형 세부를 몰라도 공통 처리를 이어갈 수 있다.
  }
}
```

이 예시는 traits가 주는 컴파일 타임 다형성과 어댑터의 목적을 보여주기 위해 새로 작성했다. 원문의 코드 서명, Eigen 차원, 임의 컨테이너 특수화는 실제 타입 요구사항과 맞지 않을 수 있으므로 그대로 복사하지 않는다. `inline`은 반드시 함수 호출을 제거하라고 컴파일러에 강제하는 명령도 아니다. 최적화 권한은 컴파일러에 있으며, 성능은 측정해야 한다. [149233095](https://lvynote.blog.csdn.net/article/details/149233095)

## 6. 손으로 해보는 정합 리뷰

### 실습 A: 오차 함수 계산

target 점은 `(2, 1, 0)`, 변환된 source 점은 `(2, 0.8, 0)`이라고 하자. 잔차는 `(0, 0.2, 0)`이다.

- 점 대 점 squared error는 `0.2² = 0.04`이다.
- target 법선이 `(0, 1, 0)`이면 point-to-plane squared error도 `0.04`이다.
- 법선이 `(1, 0, 0)`이면 point-to-plane 오차는 `0`이다. 이 방향에서는 `0.2`만큼 떨어져도 법선 방향 잔차가 없기 때문이다.

이는 point-to-plane만 낮은 값이라고 정합 전체가 정확한 것은 아님을 보여준다. 다른 구조와 대응점, 다른 방향의 제약이 필요하다. (교육용 예시)

### 실습 B: 한 번의 결과로 결론 내리지 않기

다음 체크리스트를 직접 결과 리포트에 채운다.

1. source/target 좌표계와 `T` 방향을 적는다.
2. 입력 점 수, downsampling 크기, 이웃 수와 거리 임계값을 기록한다.
3. 최종 변환을 원본 데이터에 적용한 전/후 점군을 시각화한다.
4. 수렴 플래그, inlier 비율, 오차 함수 정의와 반복 수를 함께 본다.
5. 다른 초기 변환, voxel 크기, 장면을 바꿔 재현성을 본다.
6. 동일 조건의 기준 알고리즘/ground truth가 있다면 별도 지표로 비교한다.

### 확인 문제와 해설

1. voxel 크기를 키웠을 때 기대 이점과 위험은?
   - 점 수·계산량이 줄 수 있지만 작은 구조가 소실되고 기하 특징이 뭉개질 수 있다. [149232614]
2. point-to-plane 오차가 0이어도 두 점이 일치한다고 할 수 없는 이유는?
   - 법선에 수직인 접선 방향 차이는 법선 투영 잔차에 나타나지 않을 수 있다. [149233095]
3. `converged=True`가 실제 정답을 보장하지 않는 까닭은?
   - 정지 기준을 만족했다는 뜻일 수 있지만, 잘못된 대응점이나 local minimum, 좌표계 오류가 남을 수 있다. [149223283]
4. 큰 Hessian의 역행렬을 바로 불확실성이라고 해석하면 위험한 이유는?
   - Hessian의 조건수·특이성·오차 스케일·파라미터 convention과 가정이 맞아야 근사 공분산 해석이 성립한다. [149223283]
5. traits의 핵심 이점은 무엇인가?
   - 자료형별 데이터 접근 로직을 타입별 특수화로 감싸 알고리즘의 공통 처리와 컨테이너 세부를 분리한다. [149233095]

## 원문에서 검증 대상으로 표시한 주장

원문 149232614·149233095에는 복잡도, 성능 향상 배수, 특정 CPU 명령어, 추천 파라미터와 벤치마크 숫자가 표로 제시된다. 이 노트는 해당 값을 독립 검증하지 않았다. 점 개수·분포·컴파일 옵션·CPU/GPU·검색 정확도·코드 버전이 다르면 결과가 크게 바뀔 수 있으므로 그대로 제품 요구사항이나 구매 판단 근거로 쓰지 않는다. [149232614](https://lvynote.blog.csdn.net/article/details/149232614), [149233095](https://lvynote.blog.csdn.net/article/details/149233095)

특히 GICP의 오차 평가 비용은 3×3 행렬 역산 하나의 비용만으로 전체 반복 복잡도를 설명할 수 없다. 이웃 탐색, 대응점 갱신, 점 수, 반복 횟수와 병렬화 비용을 함께 봐야 한다. 원문 표의 `O(n³)` 같은 일반화된 행은 방법 간 비교 기준으로 사용하지 않는다. [149233095](https://lvynote.blog.csdn.net/article/details/149233095)

149223283의 메모리 뷰 공유 설명, 자동 타입 변환과 성능 표도 구현에서 직접 확인하지 않은 서술이다. 특히 “서로 다른 프로세스/스레드가 같은 물리 메모리를 읽는다”는 식의 주장은 언어 바인딩·수명·동기화 설정이 없으면 성립하지 않으므로 사실로 전제하지 않는다. [149223283](https://lvynote.blog.csdn.net/article/details/149223283)

## 용어집

| 용어 | 뜻 |
| --- | --- |
| 점군 | 3차원 좌표들의 집합 |
| source / target | 변환할 점군 / 기준으로 맞출 점군 |
| 강체 변환 | 회전과 이동으로 구성된 거리·각도를 보존하는 변환 |
| voxel | 3차원 격자의 한 셀 |
| KD-tree | 공간을 계층 분할해 가까운 점을 찾기 쉽게 하는 인덱스 |
| correspondence | source 점과 짝지은 target 점 또는 표면 정보 |
| 법선(normal) | 표면에 수직인 방향 벡터 |
| 공분산(covariance) | 점 주변 기하 분포의 방향별 퍼짐을 표현하는 행렬 |
| Hessian | 목적 함수의 국소 곡률을 나타내는 2차 미분 행렬 |
| traits | 타입별 공통 접근 규칙을 제공해 제네릭 알고리즘을 지원하는 C++ 패턴 |
| robust loss | 큰 잔차/이상치의 영향력을 줄이는 손실 함수 |

## 원문 출처와 저작권

세 CSDN 본문을 Chrome에서 렌더링한 페이지로 실제 읽고 이 학습 노트에 재구성했다. 계산 예와 코드, 점검표, 해설은 새로 만든 교육 자료다. 원문 snippet의 실행 결과나 숫자를 재현했다는 뜻은 아니다.

| ID | 읽은 범위 | URL |
| --- | --- | --- |
| 149223283 | RegistrationResult, 결과 진단, PCL 어댑터와 통합 예 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/149223283) |
| 149232614 | 점군 downsampling·속성 추정·전처리·KD-tree/voxel ANN | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/149232614) |
| 149233095 | ICP/point-to-plane/GICP 잔차, robust loss, traits/inline 설명 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/149233095) |

원문 페이지의 저작권 표기는 **CC BY-SA 4.0**이다. 재사용 시 저자와 출처, 라이선스를 표시하고 변경 사실을 알리며, 동일조건변경허락 요건을 확인해야 한다. 이 노트는 원문 문장을 길게 복제하지 않고 한국어 설명·비판·별도 예제를 덧붙였다.
