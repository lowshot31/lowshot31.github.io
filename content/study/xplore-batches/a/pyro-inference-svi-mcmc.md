---
title: "Pyro 추론 기초: SVI, ELBO, NUTS와 사후분포"
description: Pyro inference 원문을 읽고 변분추론과 MCMC를 비교하며, 동전 예제의 해석 오류와 수렴 진단 조건을 바로잡는다.
stage: pyro-inference
order: 70
kind: 원문 비판적 학습서
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, pyro, probabilistic-programming, svi, mcmc, bayesian-inference]
source_ids: [150425702]
coverage_status: complete
sources-read: [150425702]
---

# Pyro 추론 기초: SVI, ELBO, NUTS와 사후분포

Pyro probabilistic program은 관측값을 설명하는 generative model과 latent variable을 포함한다. Inference는 데이터가 주어졌을 때 latent/parameter의 posterior를 계산·근사하는 과정이다. 원문은 두 접근인 SVI와 MCMC를 소개하며 Beta–Bernoulli 동전 예제를 보여 준다. [150425702]

**선행 지식:** 확률분포, likelihood/prior/posterior, gradient descent 기초.

## 1. Bayesian 동전 모델

동전의 앞면 확률 `p`에 uniform prior `Beta(1,1)`를 두고, 10회 관측 중 앞면 8회·뒷면 2회를 기록한다. conjugate Beta–Bernoulli 계산은 다음과 같다.

~~~text
prior:      p ~ Beta(1, 1)
data:       8 heads, 2 tails
posterior:  p | data ~ Beta(1+8, 1+2) = Beta(9, 3)
posterior mean = 9 / (9+3) = 0.75
~~~

여기서 최대우도 추정량은 8/10 = 0.8이고, posterior mean은 uniform prior를 반영해 0.75다. 이 둘은 다르다. 원문 예제의 “guide alpha/beta가 0.8에 가까워진다”는 기대 설명은 Beta guide parameter와 posterior mean을 혼동할 수 있다. [150425702]

## 2. SVI: 근사 분포의 parameter를 최적화

Stochastic Variational Inference는 guide `q(z)`를 선택하고 evidence lower bound(ELBO)를 최적화해 posterior 근사를 맞춘다. Pyro에서 model은 prior/likelihood, guide는 latent sample site와 근사 posterior parameter를 선언하고, `SVI(model, guide, optimizer, loss)`를 구성한 뒤 `step(data)`를 반복한다. 원문은 Beta guide parameter `guide_alpha`, `guide_beta`, Adam optimizer, `Trace_ELBO`를 동전 사례에 사용한다. [150425702]

이 예제처럼 conjugate posterior와 같은 Beta family를 guide로 사용하면 표현 가능한 참 posterior가 Beta(9,3)다. 하지만 1000번 반복은 자동으로 정확 수렴 보증이 아니다. 초기값, learning rate, seed, loss scale, parameter constraint, Pyro version을 기록하고 guide parameter와 loss를 점검해야 한다. ELBO loss는 noisy estimate일 수 있으며, 학습 도중 값이 단조 감소하지 않을 수 있다.

~~~python
# 원문 예제를 학습용으로 축약: Pyro API/version에서 실행 검증은 별도 필요
# model: p ~ Beta(1,1); observations ~ Bernoulli(p)
# guide: p ~ Beta(alpha, beta), alpha,beta > 0
svi = SVI(model, guide, Adam({"lr": 0.01}), Trace_ELBO())
for step in range(steps):
    loss = svi.step(observations)
~~~

## 3. MCMC/NUTS: posterior에서 표본을 얻기

MCMC는 posterior density에서 표본을 생성해 기대값·불확실성 등을 추정한다. NUTS는 Hamiltonian Monte Carlo 계열의 자동 trajectory 길이 선택 sampler다. 원문은 `warmup_steps=500`, `num_samples=1000`을 설정하는 예를 든다. [150425702]

“정확한 posterior를 준다”는 식의 단정은 피한다. 유한한 MCMC 실행은 근사 표본이고, chain mixing 및 convergence가 중요하다. 여러 chain, effective sample size(ESS), R-hat, trace plot, divergent transitions, warmup sensitivity를 확인해야 한다. 500 warmup/1000 samples는 예시이지 수렴 규칙이 아니다.

## 4. SVI와 MCMC 비교

| 항목 | SVI | MCMC/NUTS |
|---|---|---|
| 산출물 | 선택한 guide family의 근사 posterior parameter | finite Markov chain posterior samples |
| 강점 | 큰 data/minibatch 및 gradient model과 결합 용이 | 변분 family의 근사 편향을 피할 수 있음 |
| 주요 한계 | guide family/ELBO 최적화에 좌우 | 계산량, mixing·convergence 진단 필요 |
| 확인 항목 | loss trend, guide uncertainty, initialization | chain diagnostics, ESS/R-hat, divergences |

MCMC를 언제나 “정확”, SVI를 언제나 “빠르지만 부정확”으로 구분하기보다 model dimension, posterior geometry, data size, compute budget과 진단 결과로 선택한다. 원문의 SVI/MCMC comparison table은 방향을 소개하지만 보편적인 성능 보장표가 아니다. [150425702]

## 5. 직접 계산과 코드 출력 맞추기

동전 사례의 수학적 posterior `Beta(9,3)`는 평균 .75, 분산 `9*3 / ((12^2)*(13)) ≈ 0.01442`, 표준편차 약 .1201이다. SVI의 guide mean `alpha/(alpha+beta)` 또는 MCMC sample mean이 이 값과 얼마나 가까운지 보고, 차이가 있으면 sample 수와 optimizer·sampler 진단을 확인한다. 0.8은 관측 비율이지 posterior mean이 아니다.

## 연습과 답

**Q1. SVI에 guide가 필요한 이유는?**  
최적화할 근사 posterior family를 정하기 때문이다. model의 posterior를 직접 쓰기 어려울 때 guide가 그 분포를 parameterize한다. [150425702]

**Q2. NUTS에서 warmup이 끝났다는 로그가 나오면 chain 수렴이 보장되는가?**  
아니다. warmup은 adaptation에 쓰이며 별도 convergence diagnostics가 필요하다. [150425702]

**Q3. 8/10과 posterior mean이 다른 이유는?**  
8/10은 likelihood의 empirical proportion이고, Beta(1,1) prior를 반영한 posterior는 Beta(9,3)이며 평균이 0.75다.

## 용어

- **Prior:** 관측 전 parameter에 대한 분포.
- **Likelihood:** parameter 조건에서 관측 자료가 나올 확률.
- **Posterior:** prior와 likelihood를 결합한 자료 후 분포.
- **Guide:** SVI에서 posterior를 근사하는 variational distribution.
- **ELBO:** log evidence를 아래에서 근사하며 variational objective로 최적화하는 값.
- **Warmup:** MCMC sampler의 step size/mass matrix 등의 조정 구간.

## 출처 및 범위

- [150425702 — Pyro Inference, SVI와 MCMC](https://lvynote.blog.csdn.net/article/details/150425702): `SVI`, `Trace_ELBO`, `NUTS`, 동전 예제 및 비교표.

원문 코드는 현재 Pyro version에서 실행하지 않았다. 원문의 수렴·정확성 설명 가운데 posterior 평균과 MLE 혼동, “MCMC exact” 단정은 위에서 바로잡았다. 원문 라이선스를 본문에서 판독하지 못해 긴 코드를 복제하지 않고 새 예제 설명을 작성했다.
