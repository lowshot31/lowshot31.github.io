---
title: "Pyro 확률 프로그래밍 기초: sample부터 PyroModule까지"
description: 무작위 변수, 학습 파라미터, plate, 분포, ParamStore, Poutine, optimizer와 PyroModule을 한 흐름으로 학습한다.
stage: pyro-probabilistic-programming
order: 43
kind: 원문 기반 확률 프로그래밍 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, pyro, probabilistic-programming, bayesian-neural-network, pytorch]
source_ids: [150419982, 150423485, 150424585, 150426586]
coverage_status: complete
sources-read: [150419982, 150423485, 150424585, 150426586]
---

# Pyro 확률 프로그래밍 기초: sample부터 PyroModule까지

Pyro는 Python/PyTorch 모델 안에 불확실한 변수를 선언하고, 그 프로그램을 추적하거나 조건화하고, 학습 알고리즘으로 파라미터를 조정하게 하는 확률 프로그래밍 도구다. 네 CSDN 원문은 기본 원시 연산, 분포와 ParamStore, Poutine/optimizer, PyroModule 순서로 다룬다. 이 장은 네 본문을 끝까지 읽고 초심자가 개념과 예제를 연결하도록 재구성했다.

**학습 선행 지식:** Python 함수, tensor shape, PyTorch 자동미분, 평균·분산과 확률분포의 기초.

> **버전 및 코드 범위:** 원문에는 간결한 설명 코드와 내부 구현 의사 코드가 섞여 있다. Pyro/PyTorch 현재 버전에서 실행하지 않았다. 일부 예제는 API 사용법, shape, model/guide site 일치가 맞지 않을 수 있으며 아래에서 문제를 명시한다. 실제 사용 전 선택한 버전의 공식 문서와 코드를 확인한다.

## 1. 확률 프로그램을 구성하는 세 가지 원시 연산

### 1.1 pyro.sample: 확률 변수를 선언한다

pyro.sample(name, distribution)은 “이 지점에 이 분포를 따르는 확률 변수가 있다”는 이름 있는 site를 만든다. 공정한 동전은 Bernoulli 확률 0.5, 여섯 면 주사위는 여섯 범주에 같은 확률을 주는 Categorical 분포로 표현할 수 있다. 일반 실행에서는 분포에서 값을 뽑고, Pyro handler나 inference는 실행을 가로채 추적·관측·추론을 수행한다. [150419982](https://lvynote.blog.csdn.net/article/details/150419982)

~~~python
import pyro
import pyro.distributions as dist

def coin_model():
    return pyro.sample("flip", dist.Bernoulli(probs=0.5))
~~~

반환 값은 보통 tensor다. 한 번의 sample 호출이 반드시 데이터 한 건만 뜻하는 것은 아니다. distribution의 batch shape나 plate로 여러 독립 항목을 벡터화할 수 있다. [150419982](https://lvynote.blog.csdn.net/article/details/150419982)

### 1.2 pyro.param: 학습할 값을 등록한다

pyro.param(name, init_value)는 최적화로 학습할 파라미터를 이름과 함께 ParamStore에 등록·조회한다. 첫 호출의 초기값이 쓰이고, 같은 이름의 후속 호출은 저장된 값을 이어 쓴다. 초기화 값이 매 호출 때 기존 파라미터를 덮어쓰지는 않는다. 확률로 쓸 값을 실수 공간에서 학습하고 싶다면 sigmoid 같은 변환이나 constraint를 사용한다. [150419982](https://lvynote.blog.csdn.net/article/details/150419982) [150423485](https://lvynote.blog.csdn.net/article/details/150423485)

~~~python
import torch
import pyro
import pyro.distributions as dist

def learnable_coin_model():
    logit = pyro.param("coin_logit", torch.tensor(0.0))
    probability = torch.sigmoid(logit)
    return pyro.sample("flip", dist.Bernoulli(probability))
~~~

pyro.param은 파라미터를 선언하고 읽을 뿐, 모델을 한 번 호출한다고 데이터에서 학습되는 것은 아니다. loss, gradient, optimizer, inference loop가 필요하다. [150419982](https://lvynote.blog.csdn.net/article/details/150419982) [150424585](https://lvynote.blog.csdn.net/article/details/150424585)

### 1.3 pyro.plate: 독립성 구조를 알린다

plate는 반복 관측이 조건부 독립이라는 모델 구조를 Pyro에 알려 벡터화와 minibatch subsampling을 지원한다. [150419982](https://lvynote.blog.csdn.net/article/details/150419982)

~~~python
def observed_coin_model(observations):
    logit = pyro.param("coin_logit", torch.tensor(0.0))
    probability = torch.sigmoid(logit)
    with pyro.plate("observations", len(observations)):
        pyro.sample("flip", dist.Bernoulli(probability), obs=observations)
~~~

plate가 관측 데이터 배열을 자동으로 읽어오는 것은 아니다. 데이터 tensor를 모델에 전달해야 한다. minibatch에서는 plate가 주는 index로 데이터를 선택하고, 전체 데이터 크기와 batch size의 관계를 inference에 올바르게 반영한다. 원문은 expand(...).to_independent(1) 예를 들지만, 현재 API와 shape 계약을 확인하지 않고 복사하지 않는다. plate의 batch dimension과 to_event의 event dimension은 같은 개념이 아니다. [150419982](https://lvynote.blog.csdn.net/article/details/150419982)

## 2. 분포: 값의 생성 규칙과 가능도

분포는 가능한 값이 어떻게 나오는지 설명한다. 원문은 Bernoulli(두 결과), Categorical(여러 범주), Normal(연속값), Uniform(구간), Poisson(개수)을 소개한다. 분포 객체는 sample()로 값을 뽑고 log_prob(value)로 관측값의 log probability 또는 연속 분포의 log density를 계산한다. [150423485](https://lvynote.blog.csdn.net/article/details/150423485)

| 분포 | 상황 | 주요 인자 예 |
| --- | --- | --- |
| Bernoulli | 성공/실패, 0/1 | probs 또는 logits |
| Categorical | 여러 범주 중 하나 | 각 범주 확률/로짓 |
| Normal | 실수 값 | loc, 양수 scale |
| Uniform | 유한 구간 | low, high |
| Poisson | 사건 횟수 | 양수 rate |

~~~python
import pyro.distributions as dist
import torch

d = dist.Normal(loc=torch.tensor(10.0), scale=torch.tensor(2.0))
x = d.sample()
log_density = d.log_prob(torch.tensor(10.0))
~~~

연속 분포의 log_prob는 한 점의 확률 질량이 아니다. 연속 변수에서 한 정확한 값의 확률은 0이고 분포 density의 log를 계산한다. batch/event shape도 확인한다. 행렬 weight를 Normal(...).expand([out_features, in_features]).to_event(2)로 만들면 여러 원소를 하나의 다변량 event처럼 다루는 의미가 된다. 차원을 batch로 볼지 event로 볼지는 log probability 합산에 영향을 준다. [150423485](https://lvynote.blog.csdn.net/article/details/150423485) [150426586](https://lvynote.blog.csdn.net/article/details/150426586)

## 3. ParamStore: 이름을 가진 파라미터 상태

ParamStore는 pyro.param으로 등록된 값을 중앙 관리한다. 동일 이름의 파라미터는 후속 호출에서 기존 값을 이어 쓰고, 저장·로드로 학습 상태를 복구할 수 있다. clear_param_store()는 서로 독립된 실험을 시작할 때 쓸 수 있다. [150423485](https://lvynote.blog.csdn.net/article/details/150423485)

~~~python
import pyro
import torch

pyro.clear_param_store()  # 새 독립 실험을 시작할 때만
value = pyro.param("weight_scale", torch.tensor(0.2))
~~~

노트북에서 이전 실행의 값이 남아 있으면 새 초기값이 반영되지 않는 것처럼 보인다. 반대로 학습 중 무심코 clear하면 학습한 값이 사라진다. 원문은 constraint를 가진 값을 unconstrained 표현으로 관리하고 사용 시 constrained 형태를 돌려주는 개념도 설명하지만, 페이지의 ParamStore 의사 코드를 현행 내부 구현으로 보지 않는다. checkpoint 저장 위치·버전·신뢰 출처도 정한다. [150423485](https://lvynote.blog.csdn.net/article/details/150423485)

## 4. Poutine: 실행 효과를 가로채기

Poutine은 pyro.sample 같은 확률 원시 연산이 실행되는 동안 호출을 관찰하거나 조작하는 handler 계층이다. 원문은 trace(실행 site 기록), condition(관측값 대입), replay(과거 실행 trace의 값을 재사용)를 설명한다. [150424585](https://lvynote.blog.csdn.net/article/details/150424585)

~~~python
import pyro
import pyro.distributions as dist
import pyro.poutine as poutine
import torch

def coin():
    return pyro.sample("flip", dist.Bernoulli(0.5))

trace = poutine.trace(coin).get_trace()
print(trace.nodes["flip"]["value"])

fixed_coin = poutine.condition(coin, data={"flip": torch.tensor(1.0)})
assert fixed_coin().item() == 1.0
~~~

trace는 실행된 site의 이름·분포·값을 수집하고, condition은 이름이 맞는 sample site에 관측값을 공급한다. data에 없는 site는 계속 sample된다. [150424585](https://lvynote.blog.csdn.net/article/details/150424585)

replay는 이전 trace에서 같은 이름으로 기록된 잠재 샘플값을 다시 사용한다. 함수 래퍼와 컨텍스트 매니저로 적용할 수 있다. 잠재 사이트를 재생할 때는 이전 trace의 해당 사이트도 관측되지 않은 샘플이어야 한다. [Pyro 공식 Poutine 문서](https://docs.pyro.ai/en/stable/poutine.html), [ReplayMessenger 구현](https://docs.pyro.ai/en/stable/_modules/pyro/poutine/replay_messenger.html)

~~~python
first_trace = poutine.trace(coin).get_trace()
replayed_coin = poutine.replay(coin, trace=first_trace)
same_site_again = replayed_coin()
assert torch.equal(same_site_again, first_trace.nodes["flip"]["value"])
~~~

effect handler를 중첩하면 안쪽에서 값을 고정하고 바깥 trace가 그 결과를 기록하는 등 조합할 수 있다. 처리기 결합 순서와 site 이름을 알아야 결과를 해석할 수 있다. [150424585](https://lvynote.blog.csdn.net/article/details/150424585)

## 5. Optim과 gradient update

원문은 Pyro optimizer wrapper가 실행 중 확인되는 파라미터를 다루고, Adam 같은 PyTorch optimizer를 사용하며, ClippedAdam으로 gradient clipping을 할 수 있다고 설명한다. 일반적인 학습은 모델/guide 실행 → log probability → ELBO/loss → gradient → optimizer update 순서다. [150424585](https://lvynote.blog.csdn.net/article/details/150424585)

원문 optimizer 예는 parameter의 .grad에 임의 값을 직접 쓰는 demo다. 실제 학습에서 optimizer wrapper를 직접 부르는 코드가 SVI 전체를 대체하지 않는다. SVI.step 같은 inference 객체가 loss와 gradient를 계산하고 optimizer가 update한다. 정확한 API는 선택 버전 문서에서 확인한다. [150424585](https://lvynote.blog.csdn.net/article/details/150424585) [150426586](https://lvynote.blog.csdn.net/article/details/150426586)

Gradient clipping에는 서로 다른 의미가 있다. **Value clipping**은 각 gradient 원소를 범위 안에 자르고, **norm clipping**은 gradient vector의 전체 norm이 최대값을 넘지 않도록 비례 축소한다. 원문은 clip_norm이라 부르면서 grad.clamp_(-limit, limit) 의사 코드를 제시하는데, 이는 원소별 value clipping이지 norm clipping이 아니다. 설정 이름과 동작을 일치시킨다. 원문의 “파라미터마다 optimizer instance” 내부 설명도 간략화된 의사 코드로 다루고 공개 API 계약과 구분한다. [150424585](https://lvynote.blog.csdn.net/article/details/150424585)

## 6. PyroModule: PyTorch 신경망에 확률 site 넣기

PyroModule은 torch.nn.Module의 구성 방식과 Pyro parameter/sample site를 연결한다. 원문은 PyroParam을 ParamStore의 학습 값에, PyroSample을 분포에서 값을 뽑는 random site에 대응시키고 PyroModule[nn.Linear]로 기존 layer를 감싸는 예를 든다. [150426586](https://lvynote.blog.csdn.net/article/details/150426586)

~~~python
import pyro.nn as pynn
import pyro.distributions as dist
import torch.nn as nn

class BayesianLinear(pynn.PyroModule):
    def __init__(self, input_dim, output_dim):
        super().__init__()
        self.linear = pynn.PyroModule[nn.Linear](input_dim, output_dim)
        self.linear.weight = pynn.PyroSample(
            dist.Normal(0, 1)
                .expand([output_dim, input_dim])
                .to_event(2)
        )

    def forward(self, x):
        return self.linear(x)
~~~

이 코드는 **교재가 새로 만든 구조 예제**이며 현재 버전에서 실행 검증하지 않았다. bias, output likelihood, posterior guide는 별도 모델링 선택이다. nn.Sequential container를 PyroModule로 감쌌다고 모든 child layer가 자동으로 probabilistic module이 되지는 않으므로 각 자식 module과 parameter 타입을 확인한다. [150426586](https://lvynote.blog.csdn.net/article/details/150426586)

### 원문 SVI 예제의 일관성 문제

원문은 BayesianLinearModel 내부에서 linear_weight를 PyroSample으로 선언하고 guide에서 "linear_weight"라는 이름으로 sample하는 예를 든다. 그러나 PyroModule이 만드는 전체 site name과 guide 이름이 실제로 일치하는지 설명만으로 단정할 수 없다. 모델과 guide는 같은 latent variable의 동일 site name, 호환 shape/event dimension을 사용해야 한다. [150426586](https://lvynote.blog.csdn.net/article/details/150426586)

또한 모델 forward(x)가 외부 변수 y_data를 직접 읽는데 SVI에는 X_data만 전달한다. 실제 코드에서는 y를 model 입력에 명시하고 관측 site에 연결하며, batch index도 일관되게 전달해야 한다. 원문의 코드는 구조를 설명하는 자료로만 참고한다. [150426586](https://lvynote.blog.csdn.net/article/details/150426586)

원문은 PyroModule이 __getattr__/__setattr__을 재정의해 PyroParam/ PyroSample을 다루는 원리도 의사 코드로 설명한다. 이는 이해에는 유용하지만 내부 이름과 context 동작을 공개 API 계약으로 보지 않는다. PyroSample은 확률 분포 속성이며 실제 접근 동작은 active Pyro context와 handler에 영향을 받는다. plain execution과 trace 실행을 따로 테스트한다. [150426586](https://lvynote.blog.csdn.net/article/details/150426586)

## 7. 구성요소 연결표

| 역할 | 요소 | 답하려는 질문 |
| --- | --- | --- |
| 불확실한 값 | pyro.sample + distribution | 어떤 값이 어떤 분포를 따르는가? |
| 학습할 수치 | pyro.param / PyroParam | 데이터로 어떤 값이나 분포 parameter를 조정할까? |
| 반복 구조 | pyro.plate | 어떤 관측이 조건부 독립인가? |
| 실행 조작 | Poutine | sample을 추적·조건화·재생하려면? |
| 최적화 | Pyro optimizer / SVI | objective의 gradient로 값을 어떻게 갱신할까? |
| 신경망 통합 | PyroModule / PyroSample | 어느 network parameter를 random variable로 볼까? |

클릭 여부를 Bernoulli로 모델링한다면 likelihood는 분포가, plate는 사용자 관측의 독립 batch가, parameter/prior/guide는 학습값과 불확실성이, trace/condition은 실행·관측 연결이, SVI/optimizer는 objective 최적화가 맡는다. 한 함수가 이 모든 일을 대신하지 않는다. [150419982](https://lvynote.blog.csdn.net/article/details/150419982) [150423485](https://lvynote.blog.csdn.net/article/details/150423485) [150424585](https://lvynote.blog.csdn.net/article/details/150424585) [150426586](https://lvynote.blog.csdn.net/article/details/150426586)

## 8. 정확성 리뷰: 공액(conjugate) 설명은 따르지 않기

분포·ParamStore 글에는 “공액 계산” 아래 복소수 켤레 a+bi → a-bi를 설명하고 이를 Pyro distribution mixin의 최적화/gradient 기능에 연결하는 문단이 있다. 이 설명은 확률분포의 공액 사전분포(conjugate prior)와 복소수 켤레를 혼동한 것으로 보이며, “역전파가 복소수 켤레를 쓴다”는 주장을 해당 본문은 뒷받침하지 않는다. 이 부분은 Pyro 기능 설명으로 가져오지 않았다. [150423485](https://lvynote.blog.csdn.net/article/details/150423485)

ParamStore의 “전역 singleton” 표현도 실험·프로세스·thread 사이의 상태가 언제나 하나라는 뜻으로 일반화하면 안 된다. 실험 초기화와 checkpoint 경계를 명시한다. [150423485](https://lvynote.blog.csdn.net/article/details/150423485)

## 연습 문제

1. pyro.sample(..., obs=y)는 inference에 무엇을 알리는가?
2. pyro.param에 같은 이름으로 다른 초기값을 두 번 넣으면 값이 바뀌는가?
3. plate와 to_event(1)의 역할은 같은가?
4. 연속 Normal의 log_prob(10)을 “10일 확률”이라고 하면 왜 부정확한가?
5. 잠재 사이트 `flip`의 값을 replay로 재사용하려면 이전 trace에서 무엇을 확인하는가?
6. clip_norm 이름과 달리 구현이 grad.clamp_(-1,1)이면 어떤 clipping인가?
7. model/guide의 latent sample site 이름이 불일치하면 어떤 문제가 생기는가?
8. PyroModule로 Sequential만 감싸면 모든 child weight가 PyroSample이 되는가?

### 답안

1. y가 latent sample이 아니라 관측값이라는 것을 알린다. site name/shape도 맞아야 한다. [150419982](https://lvynote.blog.csdn.net/article/details/150419982)
2. 아니다. 같은 이름이 이미 등록되어 있으면 기존 값을 이어 쓴다. reset은 명시적으로 한다. [150423485](https://lvynote.blog.csdn.net/article/details/150423485)
3. 아니다. plate는 독립 반복/batch 구조를 선언하고, to_event는 distribution 차원을 하나의 event로 묶는다. [150419982](https://lvynote.blog.csdn.net/article/details/150419982) [150426586](https://lvynote.blog.csdn.net/article/details/150426586)
4. continuous density의 log 값이다. 점의 probability mass가 아니다. [150423485](https://lvynote.blog.csdn.net/article/details/150423485)
5. 같은 이름의 `flip`이 잠재 샘플로 기록됐는지 확인한다. `condition`으로 관측값을 고정한 trace는 이 예제의 잠재 사이트에 재생할 수 없다. [ReplayMessenger 구현](https://docs.pyro.ai/en/stable/_modules/pyro/poutine/replay_messenger.html)
6. 원소별 value clipping이다. norm clipping은 전체 벡터 norm에 대한 별도 연산이다. [150424585](https://lvynote.blog.csdn.net/article/details/150424585)
7. inference가 같은 latent 변수를 연결하지 못해 site mismatch나 잘못된 추론을 일으킬 수 있다. name과 shape/event dimension을 맞춘다. [150426586](https://lvynote.blog.csdn.net/article/details/150426586)
8. 아니다. container와 child module의 probabilistic parameter 설정은 별개다. [150426586](https://lvynote.blog.csdn.net/article/details/150426586)

## 용어집

| 용어 | 뜻 |
| --- | --- |
| 확률 프로그램 | 확률분포에서 값이 생성되고 관측/추론되는 실행 코드 |
| sample site | 이름을 가진 pyro.sample 변수 위치 |
| prior | 관측 전 latent variable에 대한 분포 가정 |
| guide | SVI에서 posterior를 근사하는 분포 프로그램 |
| ParamStore | pyro.param 이름과 학습 tensor 상태를 관리하는 저장소 |
| Poutine | 실행 중 Pyro effect를 처리하는 추적·조건화·재생 계층 |
| plate | 조건부 독립 반복과 minibatch 구조를 표현하는 context |
| batch shape | 여러 독립 distribution instance가 계산되는 차원 |
| event shape | 하나의 확률 사건 결과 내부의 차원 |
| log density | 연속 확률변수에서 density의 자연로그 |
| gradient clipping | gradient 크기를 제한해 update를 조절하는 방법 |
| PyroModule | nn.Module과 Pyro parameter/random site를 연결하는 모듈 구성 방식 |
| 공액 사전분포 | likelihood와 결합해 posterior가 같은 분포족이 되는 prior 관계. 복소수 켤레와 다른 뜻 |

## 원문 출처, 저작권 및 검토 범위

아래 네 CSDN 본문 전체를 Chrome에서 렌더링해 확인했다. 한국어 설명, 새 예제와 정확성 리뷰를 더해 재구성했다. 원문 페이지의 라이선스 표시는 본문 확인 범위에서 판독하지 못했다. 재배포 전에 해당 페이지의 저작권 조건을 따로 확인한다. 긴 원문 문장을 복사하지 않았다.

- [CSDN 원문 150419982 — Pyro 기초 원시 연산](https://lvynote.blog.csdn.net/article/details/150419982)
- [CSDN 원문 150423485 — 분포와 ParamStore](https://lvynote.blog.csdn.net/article/details/150423485)
- [CSDN 원문 150424585 — Poutine과 Optim](https://lvynote.blog.csdn.net/article/details/150424585)
- [CSDN 원문 150426586 — PyroModule](https://lvynote.blog.csdn.net/article/details/150426586)
