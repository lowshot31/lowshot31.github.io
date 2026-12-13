---
title: "모듈러 산술과 RSA의 수학적 골격"
description: "동치류·역원·빠른 거듭제곱을 학습하고 교육용 RSA와 실제 암호 구현을 구분한다."
stage: modular-arithmetic-and-rsa
order: 87
kind: 원문 기반 개념 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["144607988"]
---

# 모듈러 산술과 RSA의 수학적 골격

RSA는 공개키 `(e,n)`으로 암호화하고 개인키 `(d,n)`으로 복호화하는 공개키 암호의 한 예다. 원문은 소수, 오일러 함수, 확장 유클리드, 모듈러 역원, 빠른 거듭제곱을 다룬다. 여기서는 학습용 수학 흐름만 설명하며, 직접 만든 RSA를 실제 암호 시스템으로 사용하지 않는다. 실제 제품은 검증된 라이브러리와 표준 패딩/프로토콜을 쓴다.

`a ≡ b (mod m)`은 두 수의 차가 `m`의 배수라는 뜻이다. `a`의 모듈러 역원 `x`는 `a*x ≡ 1 (mod m)`을 만족하며 `gcd(a,m)=1`일 때 존재한다. 확장 유클리드는 `ax+by=gcd(a,b)`를 계산해 이 역원을 찾는 데 이용한다.

두 소수 `p,q`가 서로 다르면 `n = pq`, `φ(n) = (p - 1)(q - 1)`이다. `φ(n)`와 서로소인 공개 지수 `e`를 고르고 `d = e⁻¹ mod φ(n)`를 계산한다. 메시지 대표값 `m`은 `0 ≤ m < n`을 만족해야 한다. `c = m^e mod n`으로 변환한 뒤 `c^d mod n`으로 같은 대표값을 복원한다. 이 수학 연산을 실제 메시지에 적용하는 방식은 표준이 정한 절차와 패딩을 사용한다. [RFC 8017의 RSA 기본 연산](https://www.rfc-editor.org/rfc/rfc8017#section-5.1)

## 빠른 모듈러 거듭제곱

```python
def mod_pow(base, exp, mod):
    if exp < 0 or mod <= 0:
        raise ValueError("exp >= 0 and mod > 0 are required")
    result = 1 % mod
    base %= mod
    while exp:
        if exp & 1:
            result = result * base % mod
        base = base * base % mod
        exp >>= 1
    return result

assert mod_pow(3, 4, 7) == 4
assert mod_pow(3, 0, 1) == 0
try:
    mod_pow(3, -1, 7)
except ValueError:
    pass
else:
    raise AssertionError("negative exponents are unsupported")

# 작은 정수에 대한 교육용 왕복 검산
ciphertext = mod_pow(12, 3, 55)
assert ciphertext == 23
assert mod_pow(ciphertext, 27, 55) == 12
```

양수 지수는 매 단계에서 절반으로 줄어 곱셈 횟수가 `O(log exp)`다. 지수가 0이면 바로 `1 % mod`를 반환한다. 이 함수는 음수 지수와 0 이하의 법을 거부한다.

## 실습 · 손으로 지수와 나머지 검산

모듈러 7에서 `3^4`를 계산하면 `3² ≡ 2`, `3⁴ ≡ 4`다. RSA의 수학 관계는 `p = 5`, `q = 11`인 작은 장난감 예제로 검산한다. `n = 55`, `φ(n) = 40`, `e = 3`일 때 `3 × 27 = 81 ≡ 1 (mod 40)`이므로 `d = 27`이다. `m = 12`를 넣으면 `12³ mod 55 = 23`이고, `23²⁷ mod 55 = 12`로 돌아온다.

## 연습과 답

1. `e = 4`라면 같은 `φ(n) = 40`에서 역원 `d`를 구할 수 있는가?
2. 메시지 대표값으로 `m = 55`를 허용하면 위 계산은 원래 정수 55를 되돌려 줄 수 있는가?

1번은 `gcd(4, 40) = 4`여서 역원이 없다. 2번에서 55는 법 55에 대한 나머지가 0이다. 계산에 들어가기 전에 범위를 검사해야 0과 55를 같은 대표값으로 처리하는 상황을 피할 수 있다.

## 원문 출처와 범위

- [144607988 — RSA 원리와 빠른 거듭제곱](https://lvynote.blog.csdn.net/article/details/144607988) — 본문 확인. 모듈러 역원과 거듭제곱의 관계를 참고했다. Python 검증 코드와 작은 수 예제는 새로 작성했다.
