---
title: "Polly 탄력성 파이프라인: Outcome·Predicate·Context"
description: "재시도 판단을 결과 모델로 표현하고 요청별 취소·추적 데이터를 전략 사이에 전달한다."
stage: polly-outcome-predicates-context
order: 39
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["150532019", "150532153", "150554954"]
---

# Polly 탄력성 파이프라인: Outcome·Predicate·Context

탄력성 전략은 HTTP 호출이 성공했는지뿐 아니라 왜 실패했는지를 보고 재시도·대체 동작을 결정한다. 결과 값과 예외를 각기 다른 방식으로 처리하면 전략 구현이 복잡해진다. Polly의 Outcome<TResult>는 성공 결과 또는 예외를 한 표현으로 감싸 전략이 같은 경로에서 판단하게 한다.

## ShouldHandle을 명시적으로 설계하기

PredicateBuilder는 어떤 예외와 결과가 재시도 대상인지 읽기 쉽게 조합한다. 예를 들어 네트워크 예외나 HTTP 503만 재시도하고, 잘못된 요청 400은 재시도하지 않을 수 있다. 모든 실패를 무조건 재시도하면 부하를 키우고 영구적 오류의 회복을 늦출 수 있다.

ResilienceContext는 한 번의 실행에 붙어 다니는 작업 공간이다. 실행별 ID, 취소 토큰, 사용자 정의 속성을 보관해 retry callback, timeout, 뒤쪽 전략과 호출 코드 사이에 추적 정보를 전달한다. 각 실행의 데이터가 서로 섞이지 않도록 컨텍스트 수명과 재사용 규칙을 지킨다.

## worked example: 재시도 기준을 나누기

    ShouldHandle = args => args.Outcome switch
    {
        { Exception: HttpRequestException } => PredicateResult.True(),
        { Result: HttpResponseMessage response }
            when response.StatusCode == HttpStatusCode.ServiceUnavailable
                => PredicateResult.True(),
        _ => PredicateResult.False(),
    };

이 예시는 개념 표현이다. 실제 API 타입과 패키지 버전에 맞춰 작성한다. 취소 예외를 일반 장애로 취급해 재시도하지 말고, 요청의 멱등성·재시도 횟수·지연 간격을 함께 설정해야 한다.

## 연습과 답

서버가 주문을 생성했으나 응답이 네트워크에서 사라졌다. 같은 요청을 다시 보내도 되는가? 결과를 알 수 없으므로 멱등 키나 중복 요청 보호가 필요하다. 탄력성 정책은 업무상 중복 효과를 자동으로 해결하지 않는다.

## 용어

- **Outcome**: 작업의 성공 값 또는 예외를 함께 표현하는 결과 컨테이너.
- **Predicate**: 결과가 정책을 적용할 조건인지 판정하는 함수.
- **ResilienceContext**: 실행별 추적·취소·사용자 속성을 보관하는 작업 공간.
- **멱등성**: 같은 요청을 여러 번 적용해도 효과가 한 번 적용된 것과 같은 성질.
