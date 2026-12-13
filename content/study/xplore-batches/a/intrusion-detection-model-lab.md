---
title: 네트워크 침입 탐지 모델 실험실
description: 공개 원문 여덟 편을 엮어 CSV 전처리, 전통 모델, 신경망, 학습과 평가를 따라간다.
stage: intrusion-detection-model-lab
order: 23
kind: 원문 기반 심화 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, machine-learning, cybersecurity, keras]
source_ids: [151323753, 151324134, 151327415, 151331933, 151365006, 151366243, 151366910, 151369735, 151260864]
coverage_status: complete
sources-read: [151323753, 151324134, 151327415, 151331933, 151365006, 151366243, 151366910, 151369735, 151260864]
---

# 네트워크 침입 탐지 모델 실험실

## 이 장에서 실제 확인한 원문

아래 여덟 편의 본문을 Chrome에서 끝까지 읽었다. X-Plore 카탈로그의 네트워크 침입 탐지 프로젝트 연속 장을 원문 내용에 근거해 연결했다. 원문 코드와 설정은 저장소의 현재 코드에서 재실행하지 않았고, 교육용 코드는 새로 작성했다.

| ID | 본문에서 읽은 주제 |
| --- | --- |
| 151323753 | CSV에서 특징/라벨을 나누고 정규화, one-hot, 모델 입력 모양을 만드는 예 |
| 151324134 | 로지스틱 회귀, GaussianNB, KNN, 결정 트리, AdaBoost, 랜덤 포리스트, SVM과 GridSearchCV |
| 151327415 | Dense·ReLU·Dropout 기반 이진/다중 분류 DNN |
| 151331933 | Conv1D·MaxPooling·Flatten 기반 CNN |
| 151365006 | SimpleRNN·LSTM·GRU와 `return_sequences`, `(samples, 1, 41)` 예 |
| 151366243 | Conv1D/Pool 출력에 LSTM을 잇는 혼합 모델 |
| 151366910 | Keras compile·fit, epoch/batch, callbacks, 검증·체크포인트·CSVLogger |
| 151369735 | accuracy·precision·recall·F1, confusion matrix와 파일 보고 |

## 선수 지식과 목표

Python 배열, 지도 학습의 특징과 라벨, 분류 확률을 알고 있으면 좋다. 이 장을 마치면 원시 표를 학습 입력으로 바꾸고, 간단한 기준 모델과 신경망 후보를 비교하며, 테스트 성능을 과장하지 않는 평가 보고서를 만들 수 있어야 한다.

## 1. 표 데이터를 학습 예제로 준비하기

원문은 CSV의 첫 열을 라벨, 나머지 41개 열을 특징으로 읽는 KDD 예를 보여준다. 데이터 준비 과정은 행과 열을 읽고 `X`(특징)·`y`(라벨)를 분리한 뒤, 분류기가 요구하는 형식으로 변환하는 것이다. (원문 151323753)

원문은 `sklearn.preprocessing.Normalizer`를 사용한다. 이 도구는 각 행의 벡터 크기를 정규화한다. 특징 열마다 평균과 분산을 표준화하는 `StandardScaler`와는 다르다. 예제에서 train/test에 따로 `fit`을 호출해도 `Normalizer`는 각 샘플에 적용되는 변환이어서 학습 분포 통계를 따로 추정하는 방식은 아니다. 어떤 정규화가 적절한지는 데이터 의미와 모델에 맞춰 검증한다. (원문 151323753)

```python
import numpy as np
import pandas as pd
from sklearn.preprocessing import Normalizer

train = pd.read_csv("train.csv", header=None)
test = pd.read_csv("test.csv", header=None)

y_train = train.iloc[:, 0].to_numpy()
X_train = train.iloc[:, 1:42].to_numpy(dtype=np.float32)
y_test = test.iloc[:, 0].to_numpy()
X_test = test.iloc[:, 1:42].to_numpy(dtype=np.float32)

row_norm = Normalizer(norm="l2")
X_train = row_norm.transform(X_train)
X_test = row_norm.transform(X_test)
assert X_train.ndim == 2 and X_train.shape[1] == 41
```

이 코드는 행별 L2 정규화를 사용한다. categorical feature가 원시 문자열이면 별도 인코딩해야 한다. 원문 설명은 이미 숫자로 바뀐 특징을 전제로 한다. 신경망의 categorical cross-entropy 예제는 one-hot 라벨을 쓰지만, scikit-learn 분류기는 정수 라벨을 직접 처리하는 예를 보인다. (원문 151323753, 151324134)

## 2. 가장 단순한 기준선부터 비교하기

원문은 전통 모델을 `fit(X_train, y_train)`·`predict(X_test)` 공통 패턴으로 소개하고, 로지스틱 회귀·Gaussian Naive Bayes·KNN·결정 트리·AdaBoost·Random Forest·SVM을 다룬다. 단순 모델은 빠른 기준선으로 유용하지만 실제 우열은 데이터와 튜닝 설정에서 측정한다. (원문 151324134)

| 모델 | 핵심 아이디어 | 처음 비교할 항목 |
| --- | --- | --- |
| 로지스틱 회귀 | 선형 점수에서 클래스 확률을 추정 | 정규화 강도, 클래스 가중치 |
| GaussianNB | 특징별 조건부 가우스 분포를 가정 | 분포 가정과 특징 상관 |
| KNN | 가까운 k개 학습 사례의 다수결 | k, 거리 척도, 특징 스케일 |
| 결정 트리 | if/else 분할을 쌓음 | 최대 깊이, 최소 leaf 수 |
| AdaBoost | 이전 오분류에 더 집중하는 약한 모델 묶음 | 추정기 수, 학습률 |
| Random Forest | 무작위 표본/특징을 쓰는 트리 투표 | 트리 수, 깊이, 클래스 가중치 |
| SVM | 클래스 경계를 최대 마진으로 찾음 | kernel, C, gamma |

```python
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report
from sklearn.model_selection import train_test_split

X_fit, X_val, y_fit, y_val = train_test_split(
    X_train, y_train, test_size=0.2, stratify=y_train, random_state=42,
)
baseline = LogisticRegression(max_iter=1000, class_weight="balanced")
baseline.fit(X_fit, y_fit)
val_pred = baseline.predict(X_val)
print(classification_report(y_val, val_pred, zero_division=0))
```

이 분할 예시는 각 클래스에 충분한 표본이 있고 행을 독립적으로 볼 수 있을 때 쓴다. 시간 순서가 있거나 같은 세션에서 만든 행이 반복되면 시간 또는 세션 경계를 기준으로 나눈다. 원문은 SVM의 `C`·`gamma`와 GridSearchCV를 예로 든다. 교차검증은 훈련 구간 안에서 수행하고, 마지막 테스트 세트는 최종 평가까지 보관한다. (원문 151324134)

## 3. DNN: 특징을 여러 Dense 층에서 조합하기

원문 DNN 예제는 41개 입력 특징을 Dense 층과 ReLU 활성화로 변환하고 Dropout을 끼운 뒤 분류한다. 이진 분류는 sigmoid 출력과 binary cross-entropy, 다중 분류는 클래스 수만큼 출력과 softmax 및 categorical cross-entropy 조합을 설명한다. (원문 151327415)

```python
from keras import Sequential
from keras.layers import Dense, Dropout

dnn = Sequential([
    Dense(128, input_shape=(41,), activation="relu"),
    Dropout(0.2),
    Dense(1, activation="sigmoid"),
])
dnn.compile(optimizer="adam", loss="binary_crossentropy", metrics=["accuracy"])
```

숫자 128과 0.2는 학습용 예시 설정이지 최적값이 아니다. 모델 크기와 Dropout은 검증 집합에서 선택한다. 훈련 정확도만으로 일반화 성능을 판단하지 않는다.

## 4. CNN·RNN·CNN-LSTM: 입력의 순서를 해석할 때 주의하기

### CNN

원문은 `(41, 1)`을 1차원 시퀀스로 보고 Conv1D가 인접 특징의 국소 패턴을 감지하며, MaxPooling이 길이를 줄이고, Flatten/Dense가 최종 분류한다고 설명한다. (원문 151331933)

```python
from keras import Sequential
from keras.layers import Conv1D, MaxPooling1D, Flatten, Dense, Dropout

cnn = Sequential([
    Conv1D(32, kernel_size=3, padding="same", activation="relu", input_shape=(41, 1)),
    MaxPooling1D(pool_size=2),
    Flatten(),
    Dense(64, activation="relu"),
    Dropout(0.3),
    Dense(1, activation="sigmoid"),
])
```

**중요한 검토:** 표의 열 순서는 자동으로 시간 순서가 되지 않는다. 특징 벡터의 인접 열에 의미 있는 국소 구조가 없다면 Conv1D가 학습하는 “이웃 패턴”이 임의의 열 순서에 의존할 수 있다. 열 순서 변경 실험과 DNN 기준선을 비교해 가설을 확인한다. 이는 원문 모델 구성을 읽고 도출한 검토 항목이다.

### RNN 계열

원문은 SimpleRNN, LSTM, GRU의 게이트/상태 개념과 층을 쌓을 때 앞 층의 `return_sequences=True`가 필요하다고 설명한다. 그러나 같은 글의 실제 데이터 변환은 한 연결의 41개 특징을 `(samples, 1, 41)`로 만든다. 즉 각 샘플은 time step이 하나뿐이다. 이 설정에서는 여러 네트워크 이벤트의 실제 시간적 순서를 모델이 읽지 않는다. “LSTM 기억력이 있으니 공격의 시간 흐름을 포착한다”는 원문의 비유를 이 설정에 그대로 적용하면 안 된다. (원문 151365006)

시간적 공격 행위를 학습하려면 이벤트 여러 개를 시간 순서로 묶어 `(samples, time_steps, features)`로 구성하고, 샘플 경계를 넘지 않게 분할해야 한다. 데이터 구성의 이 조건이 충족될 때 RNN의 순서 처리 가설을 평가할 수 있다.

### CNN-LSTM

원문 혼합 모델은 Conv1D/Pooling의 3차원 출력 시퀀스를 LSTM에 직접 연결하고, Flatten을 넣지 않아 순서 차원을 유지한다. (원문 151366243)

```text
(samples, 41, 1) → Conv1D → MaxPooling1D → (짧아진 시퀀스) → LSTM → 분류기
```

원문 프로젝트 예제 역시 한 연결의 41개 특징을 시퀀스 축으로 바꾼다. 이것은 열 순서 안의 패턴 학습이지, 시간에 걸쳐 여러 연결을 모델링한다는 증거는 아니다. 다른 연구의 시계열 트래픽 데이터나 원본 이벤트 시간축을 사용해야 실제 temporal dependency를 주장할 수 있다. (원문 151366243)

## 5. 훈련, 검증, 체크포인트

Keras의 `compile`은 loss와 optimizer를 정하고, `fit`은 epoch와 batch 단위로 학습한다. 원문은 ModelCheckpoint로 관찰 지표가 좋아졌을 때 가중치를 저장하고, CSVLogger로 학습 기록을 남기는 흐름을 설명한다. (원문 151366910)

```python
from keras.callbacks import CSVLogger, EarlyStopping, ModelCheckpoint

callbacks = [
    ModelCheckpoint("best.keras", monitor="val_loss", save_best_only=True),
    EarlyStopping(monitor="val_loss", patience=5, restore_best_weights=True),
    CSVLogger("training.csv"),
]
# fit에는 훈련 데이터와 별도로 마련한 validation_data를 전달한다.
```

원문 예시 중 일부는 `X_test, y_test`를 학습 중 검증 데이터로도 쓴다. 그러면 반복적인 모델 선택이 테스트 결과를 보고 이루어지므로 독립 테스트의 의미가 약해진다. 데이터를 train/validation/test로 먼저 나누고, 모델과 임계값 선택에는 validation만 쓰며, test는 마지막에 한 번 보고한다. 원문은 구버전 Keras의 `nb_epoch`, `val_acc`, `.hdf5` 예를 포함한다. 현재 Keras에서는 버전에 맞는 `epochs`, `val_accuracy` 또는 `val_loss`, `.keras` 저장 형식 등을 확인한다. (원문 151366910)

## 6. 놓친 공격과 오경보를 따로 측정하기

원문은 accuracy 외 precision·recall·F1과 혼동 행렬을 소개한다. 침입 탐지는 정상 데이터가 훨씬 많을 수 있어 accuracy만 높아도 공격을 놓칠 수 있다. 모델 선택 기준은 오탐 처리 비용과 미탐의 보안 위험에 맞춰 정한다. (원문 151369735)

공격을 positive로 두면:

| 지표 | 정의 | 질문 |
| --- | --- | --- |
| Precision | TP / (TP + FP) | 공격이라고 울린 것 중 실제 공격은 몇 개인가? |
| Recall/TPR | TP / (TP + FN) | 실제 공격 중 탐지한 비율은? |
| FPR | FP / (FP + TN) | 실제 정상 중 공격 경보를 낸 비율은? |
| F1 | precision과 recall의 조화 평균 | 두 비율을 함께 요약하면 어떤가? |

원문 뒤쪽의 프로젝트 예시에서 정상/공격 라벨 순서를 `[0, 1]`로 둔 혼동 행렬에 대해 `cm[0][0]/sum(cm[0])`을 TPR, `cm[1][1]/sum(cm[1])`을 FPR로 적은 부분이 있다. 이 두 식은 표준 정의와 맞지 않는다. 첫 식은 정상 클래스의 recall(positive가 공격이면 specificity), 둘째 식은 공격 클래스의 recall이다. TPR은 `TP/(TP+FN)`, FPR은 `FP/(FP+TN)`으로 계산해야 한다. 원문을 그대로 따라 쓰지 않도록 주의한다. (원문 151369735)

```python
from sklearn.metrics import confusion_matrix

# 2절에서 학습한 기준선의 설정과 판정 규칙을 확정한 뒤 실행한다.
test_pred = baseline.predict(X_test)
tn, fp, fn, tp = confusion_matrix(y_test, test_pred, labels=[0, 1]).ravel()
tpr = tp / (tp + fn) if tp + fn else None
fpr = fp / (fp + tn) if fp + tn else None
print({"tpr": tpr, "fpr": fpr, "fn_missed_attacks": int(fn), "fp_false_alarms": int(fp)})
```

이 계산은 0이 정상, 1이 공격이라는 전제다. 정상 또는 공격 표본이 하나도 없어 분모가 0이면 해당 지표는 계산할 수 없다. 이진 sigmoid 신경망을 평가할 경우 `dnn.predict(X_test).reshape(-1)`로 받은 점수를 검증 세트에서 확정한 임계값과 비교해 0과 1의 라벨로 변환한 뒤 혼동 행렬에 전달한다. 다중 분류에서는 클래스별 precision·recall·F1과 혼동 행렬을 확인한다. 보고서에는 모델·전처리·임계값·분할 ID·지표 정의를 함께 기록한다. (원문 151369735)

## 실습과 정답

1. 같은 CSV에서 DNN과 CNN 기준선을 비교할 때 무엇을 고정해야 할까?
2. 공격 100건 중 80건을 찾았고 정상 트래픽 900건 중 45건을 공격이라 오판했다. TPR과 FPR은?
3. 특성 열 41개를 `(samples, 1, 41)`로 reshape한 RNN 결과가 좋아졌다. 이것만으로 시간적 공격 패턴을 배웠다고 말할 수 있을까?

**정답:** 1) 데이터 분할, 라벨 정의, 전처리, 평가 임계값, 비교 지표를 고정한다. 모델 구조만 비교 대상에 둔다. 2) TP=80, FN=20이므로 TPR=0.8이다. FP=45, TN=855이므로 FPR=45/900=0.05다. 3) 아니다. time_steps가 1이므로 이벤트 간 시간 순서를 학습하지 않는다. 실제 순서가 있는 여러 관측을 샘플 안에 묶어야 한다.

## 용어

| 용어 | 뜻 |
| --- | --- |
| 특징(feature) | 모델에 입력하는 관측값 |
| 라벨(label) | 예측해야 할 정답 클래스 |
| 정규화(Normalizer) | 각 샘플 벡터의 크기를 지정한 norm으로 맞추는 변환 |
| epoch | 학습 데이터 전체를 한 번 처리한 횟수 |
| batch | 한 번의 parameter update에 사용하는 샘플 묶음 |
| dropout | 학습 중 일부 연결/활성화를 무작위로 꺼 과적합을 완화하는 기법 |
| confusion matrix | 실제 클래스와 예측 클래스의 조합별 건수를 나타내는 표 |
| threshold | 확률을 분류 라벨로 바꾸는 경계값 |
| 데이터 누수 | 학습/선택 과정에서 평가 정보가 흘러들어 최종 점수를 부풀리는 문제 |

## 출처와 확인 범위

추가로 읽은 프로젝트 문서는 첫 설계 결정을 이진 분류(정상/공격)와 다중 분류(정상·DoS·Probe·R2L·U2R)로 나누고, Keras 출력층·손실 함수와 라벨 인코딩을 연결한다. 이진 문제의 예는 단일 sigmoid와 binary cross-entropy, 다중 클래스의 예는 클래스 수만큼 출력과 softmax, categorical cross-entropy, one-hot 라벨을 사용한다. 실제 프로젝트의 라벨 순서·데이터 불균형·평가 기준에 맞게 구성해야 하며, 정확도만으로 침입 탐지 품질을 판단하지 않는다. [151260864](https://lvynote.blog.csdn.net/article/details/151260864)

예: 클래스 0=정상, 1=DoS, 2=Probe를 정했다면 라벨 2를 `[0, 0, 1]`로 인코딩한다. 학습 코드와 평가 코드에서 같은 클래스-to-index 매핑을 공유하지 않으면 확률 열의 의미가 어긋난다.

- [151323753: CSV 로딩과 전처리](https://lvynote.blog.csdn.net/article/details/151323753)
- [151324134: 네트워크 침입 탐지의 전통 분류기](https://lvynote.blog.csdn.net/article/details/151324134)
- [151327415: DNN 모델](https://lvynote.blog.csdn.net/article/details/151327415)
- [151331933: 1차원 CNN 모델](https://lvynote.blog.csdn.net/article/details/151331933)
- [151365006: SimpleRNN·LSTM·GRU](https://lvynote.blog.csdn.net/article/details/151365006)
- [151366243: CNN-LSTM 혼합 모델](https://lvynote.blog.csdn.net/article/details/151366243)
- [151366910: Keras 훈련 수명주기](https://lvynote.blog.csdn.net/article/details/151366910)
- [151369735: 성능 지표와 보고](https://lvynote.blog.csdn.net/article/details/151369735)
- [151260864: 이진·다중 분류 설정](https://lvynote.blog.csdn.net/article/details/151260864)

이 장의 실행 가능한 문법은 개념 설명을 위한 새 예다. 출처에 있는 구버전 API와 수치 예제를 최신 프로젝트 실행 결과로 표현하지 않는다.

원문 출처: CSDN 블로그 lvy-. 확인한 원문 페이지의 저작권 표시는 CC BY-SA 4.0을 요구하며 원문 URL·표시를 함께 남기도록 한다. 이 한국어 해설은 원문을 재구성한 2차 학습 자료이며 동일한 저작자 표시와 동일조건변경허락을 유지한다.
