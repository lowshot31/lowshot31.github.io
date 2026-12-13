---
title: "MLflow로 실험을 배포 자산으로 잇기: Tracking·Projects·Models·CI"
description: 실험 Run/Experiment 기록에서 재현 가능한 실행환경, flavor/pyfunc 모델 포장과 CI 품질 게이트까지 ML 수명주기를 학습한다.
stage: mlflow-model-lifecycle
order: 37
kind: 원문 기반 엔지니어링 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, mlflow, experiment-tracking, model-registry, cicd, reproducibility]
source_ids: [153473941, 153530629, 153530965]
coverage_status: complete
sources-read: [153473941, 153530629, 153530965]
---

# MLflow로 실험을 배포 자산으로 잇기: Tracking·Projects·Models·CI

## 이 장의 목표

모델 실험이 많아지면 어느 코드/설정이 어떤 결과를 만들었는지 잊기 쉽다. MLflow 관련 원문 세 편은 Tracking의 Experiment/Run, Projects의 실행 환경과 entry point, MLflow Model의 framework flavor와 pyfunc, GitHub Actions CI·코드 규범을 설명한다. 이 장은 이 내용을 연구 기록에서 재현·배포 가능한 자산으로 이어지는 학습 흐름으로 정리한다.

**선행 지식:** Python 스크립트, pip/Conda, GitHub Actions의 기초, 학습/검증 지표의 의미.

> 범위 주의: 원문의 MLflow 버전 및 workflow snippet은 현재 버전으로 검증하지 않았다. 실행 결과, API 호환성, CI 설계가 최신이라고 단정하지 않는다.

## 1. Tracking은 한 번의 실행을 비교 가능한 기록으로 만든다

원문은 `Experiment`를 관련 Run을 묶는 단위, `Run`을 학습/분석 한 번의 실행 기록으로 소개한다. Run에는 parameter, metric, artifact와 metadata를 남길 수 있다. `set_experiment`, `start_run`, `log_param`, `log_metric`, `log_artifacts` 예로 실험을 만들고 UI에서 비교하는 흐름을 보여준다. [153473941](https://lvynote.blog.csdn.net/article/details/153473941)

```python
import mlflow

mlflow.set_experiment("baseline-classifier")
with mlflow.start_run():
    mlflow.log_param("model", "SVC")
    mlflow.log_param("C", 1.0)
    mlflow.log_metric("validation_accuracy", 0.91)
    mlflow.log_artifact("confusion-matrix.png")
```

이 코드는 기록 API를 보여주는 새 교육 예시다. 결과 숫자는 예시일 뿐이고, “높은 accuracy”만으로 모델을 선택하면 class imbalance, 데이터 누수 또는 다른 평가 목표를 놓칠 수 있다. 어떤 split과 metric인지 함께 기록한다.

원문이 제시한 random parameter/metric 생성 예는 UI에 값이 표시되는 데모로 이해한다. 모델을 실제 학습하거나 의미 있는 성능을 평가한 실험은 아니다. [153473941](https://lvynote.blog.csdn.net/article/details/153473941)

## 2. Projects는 실행 명령과 의존성을 선언한다

다른 시스템에서 `모듈을 찾을 수 없음`, Python version mismatch가 생기는 문제를 줄이려고 MLflow Projects가 환경 정의와 entry point/parameter를 함께 선언한다는 설명이 나온다. 원문은 `MLproject`, `conda.yaml`, training script와 `mlflow run` 형태의 흐름을 예로 든다. [153530629](https://lvynote.blog.csdn.net/article/details/153530629)

```text
MLproject          # project entry point와 parameter 선언
conda.yaml         # Python/dependency 환경 설명
train.py           # 작업 코드
requirements.txt   # 선택적 package list
```

```yaml
# 개념 예시: 현재 MLflow schema/프로젝트 실행 backend 확인
name: text-classifier
entry_points:
  train:
    parameters:
      seed: {type: int, default: 42}
    command: "python train.py --seed {seed}"
```

원문은 Conda/pip/Docker 등 환경 방법을 소개하며, 설치 환경을 격리해 실행하는 방식이 재현성에 도움을 줄 수 있다고 설명한다. 하지만 dependency file만으로 실행이 결정적으로 재현된다는 보장은 없다. OS/library/CUDA 버전, 데이터 버전, random seed, hardware kernel, remote artifact와 외부 API 변동도 기록·관리한다. [153530629](https://lvynote.blog.csdn.net/article/details/153530629)

## 3. MLflow Models의 flavor와 pyfunc는 서로 다른 추상화 층이다

원문은 scikit-learn, TensorFlow, PyTorch 등 framework별 flavor가 해당 프레임워크에 맞는 저장/로드 로직을 제공하고, pyfunc는 여러 모델을 공통 `load_model`/`predict` 형태로 사용하는 인터페이스라고 설명한다. `MLmodel`, dependency file과 framework artifact로 구성한 폴더 예도 나온다. [153530629](https://lvynote.blog.csdn.net/article/details/153530629)

```python
# 추론 consumer가 framework를 몰라도 공통 pyfunc interface를 사용하는 개념
model = mlflow.pyfunc.load_model(model_uri)
predictions = model.predict(input_dataframe)
```

framework flavor는 해당 라이브러리 고유 API를 살릴 수 있고, pyfunc는 통합 소비 인터페이스를 제공한다. 이 포장만으로 모든 입력 스키마/환경/의존성을 자동 호환시키는 것은 아니다. model signature, input shape/type, dependency lock, serialization compatibility와 custom code trust를 배포 전에 검증한다. [153530629](https://lvynote.blog.csdn.net/article/details/153530629)

### pickle과 artifact 신뢰

원문 예는 sklearn model을 pickle 계열로 저장하는 구조를 보여준다. pickle 기반 모델 artifact는 신뢰할 수 있는 source에서만 load해야 한다. 모델 파일은 단순 데이터 파일이 아니라 Python 객체를 복원하며 코드 실행 위험이 있을 수 있다. artifact를 내려받는 경로와 권한/서명을 확인한다. (보안 관점의 학습 보충)

## 4. CI는 저장소 상태를 검증하는 품질 게이트다

원문은 GitHub Actions workflow로 push/pull request에서 테스트를 실행하고, Python version/OS matrix, formatting·lint, dependency cache, concurrency 같은 구성을 설명한다. 개발 규범 쪽은 Ruff/Clint, pre-commit, docstring와 API 호환성 검사 예를 든다. [153530965](https://lvynote.blog.csdn.net/article/details/153530965)

```yaml
# 최소 CI 개념 예시. action/version/permission은 실제 환경에서 확인.
on: [push, pull_request]
jobs:
  checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.11"
      - run: python -m pip install -r requirements-dev.txt
      - run: ruff check .
      - run: pytest
```

핵심은 자동화 단계가 성공/실패를 명확히 반환하도록 하고, 동일한 품질 기준을 로컬과 CI에서 공유하는 것이다. 원문 CI 예시의 package/action versions는 최신 상태로 검증하지 않았다. 실제 프로젝트의 lockfile과 tool configuration에 맞춘다.

## 5. 원문에서 그대로 적용하지 않을 CI 예제

원문은 PR에서 `black --check`가 실패하면 workflow가 파일을 자동 수정하고 `git push`하는 예를 든다. 일반적인 자동화 방향으로 권장하지 않는다. 특히 외부 fork PR의 코드/토큰 권한 경계, checkout된 commit, branch protection, push 권한 문제가 있다. formatting은 로컬 pre-commit이나 권한 없는 CI check로 실패를 보고하고, contributor가 수정해 PR에 새 commit을 올리는 방식이 안전하고 투명하다. [153530965](https://lvynote.blog.csdn.net/article/details/153530965)

또 원문은 CI/CD로 버그 수리 비용 90% 감소나 배포 시간을 분 단위로 단축한다고 수치화한다. 근거와 분모/프로젝트 맥락이 제시되지 않으므로 보편적인 측정치로 인용하지 않는다. [153530965](https://lvynote.blog.csdn.net/article/details/153530965)

## 6. 개발 표준은 팀의 실제 인터페이스와 함께 둔다

원문은 naming/docstring, experimental API marker, REST API 호환성, lint rule과 pre-commit을 개발 표준 예로 설명한다. [153530965](https://lvynote.blog.csdn.net/article/details/153530965)

규칙을 효과적으로 만들려면 무엇을 막는지 명확히 한다.

- formatter는 스타일 차이를 자동 정리한다.
- linter/type checker는 일정한 정적 결함을 찾아낸다.
- unit/integration test는 실행 결과를 검증한다.
- compatibility test는 public API/schema 변경을 검사한다.
- model evaluation은 데이터/성능/공정성 요구를 검사한다.
- artifact review는 배포할 모델/환경/metadata를 검토한다.

이 층들을 “lint가 통과했으니 ML 시스템이 정확하다”처럼 하나로 합치지 않는다. 각 기준은 다른 실패 유형을 다룬다.

## 7. 모델 수명주기 예제

| 단계 | 기록/검증 | 산출물 |
| --- | --- | --- |
| 실험 | 코드 revision, 데이터, parameters, metrics, artifacts | Run 기록 |
| 재실행 | 의존성, entry point, seed, input version | 재현 실행 로그 |
| 모델 저장 | flavor, signature, dependency, artifact origin | versioned model directory |
| CI | lint/type/test/API compatibility | 검증 결과 |
| release | model/eval report/configuration approval | 배포 candidate |

이는 MLflow 개념들을 연결한 새로운 학습 표이며 원문 프로젝트에 정확히 이런 release workflow가 구현되어 있다고 뜻하지 않는다. 모델을 등록/승격하기 전에 training data, evaluation result, dependency와 approval 기록을 함께 확인한다.

### 확인 문제와 답안

1. Experiment와 Run의 차이는?
   - Experiment가 관련된 여러 실행을 묶고 Run은 parameter/metric/artifact를 기록한 한 번의 실행이다. [153473941]
2. MLflow Projects를 사용하면 완벽한 재현이 보장되는가?
   - 아니다. 환경/entry point를 선언할 수 있지만 데이터, 외부 서비스, hardware, seed와 dependency drift는 별도로 다룬다. [153530629]
3. Flavor와 pyfunc의 구분은?
   - Flavor는 framework-specific loader/serializer이고 pyfunc는 공통 prediction interface를 제공하는 층이다. [153530629]
4. PR workflow가 자동 수정한 뒤 push하게 하면 어떤 문제가 생길 수 있는가?
   - fork PR 권한/secret 노출, branch 보호, 수정 commit의 출처와 재현성 문제가 생긴다. [153530965]
5. Ruff가 통과하면 모델 성능도 검증된 것인가?
   - 아니다. lint는 정적 코드 품질 일부를 검사할 뿐, 데이터 누수나 지표 정확도는 별도 test/evaluation으로 확인한다. [153530965]

## 용어집

| 용어 | 뜻 |
| --- | --- |
| Experiment | 목적별 ML 실행을 묶는 tracking 단위 |
| Run | 한 번의 실행에서 parameter, metric, artifact 등을 저장한 기록 |
| Artifact | 모델/이미지/보고서 등 실행이 생성한 파일 |
| MLflow Project | 실행 entry point/parameter/환경을 선언해 작업 실행을 표준화하는 구성 |
| Flavor | framework별 모델 저장/로드 지원 층 |
| pyfunc | 여러 모델을 공통 Python predict interface로 제공하는 MLflow flavor |
| CI | 코드 변경마다 검증을 자동 실행하는 지속적 통합 |
| pre-commit | commit 전 정적 검사/formatter 실행을 자동화하는 hook 체계 |
| model signature | 모델 입력·출력의 schema/shape/type 설명 |

## 원문 출처와 저작권

세 CSDN 본문을 Chrome 렌더링 화면에서 전체 읽고 한국어 교재로 재구성했다. MLflow 명령/API, workflow 예제를 현재 dependency와 실행해 검증한 것은 아니다.

| ID | 읽은 범위 | URL |
| --- | --- | --- |
| 153473941 | Experiment/Run, parameter·metric·artifact tracking | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153473941) |
| 153530629 | Projects 환경/entry point와 Models flavor/pyfunc | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153530629) |
| 153530965 | GitHub Actions CI/CD 및 development standards/Ruff/Clint | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153530965) |

세 원문은 **CC BY-SA 4.0**을 표시한다. 저자·출처·라이선스와 변경 사실을 표시하고 동일조건변경허락 조건을 확인한다. 이 노트는 원문 구절을 길게 복제하지 않고 한국어 재구성·비평·새 실습 체크리스트를 추가했다.
