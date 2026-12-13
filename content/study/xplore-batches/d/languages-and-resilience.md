---
title: "Go·Rust와 .NET 탄력성: 언어 선택보다 운영 조건"
description: "언어 특성의 트레이드오프와 Polly 실행 문맥·재시도·취소를 학습한다."
stage: languages-and-resilience
order: 63
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["148317003", "147491169", "149335526", "150557115"]
---

# Go·Rust와 .NET 탄력성: 언어 선택보다 운영 조건

## Go와 Rust 비교는 요구사항에서 시작한다

원문은 Go의 간결한 구문, goroutine·channel 기반 동시성, GC, 빠른 빌드 흐름과 Rust의 소유권 기반 메모리 안전성, 저수준 제어, 성능을 비교한다. 하지만 언어의 단일 승자를 정하는 비교는 프로젝트 제약을 놓친다. 팀 경험, 라이브러리, 배포 환경, 지연 목표, 메모리 제한, 개발 주기를 함께 본다.

Go의 goroutine은 가벼운 동시 작업을 런타임이 스케줄하고, channel은 데이터 전달과 동기화 경로가 된다. Rust의 borrow checker는 컴파일 시점에 많은 메모리 오류와 데이터 경쟁 가능성을 막지만, 소유권을 설계하는 학습 비용이 있다. 둘 다 “자동으로 안전한 시스템”을 보장하지 않는다. API 입력 검증, 장애 처리, 테스트는 계속 필요하다.

## C#/.NET 생태계

.NET은 공용 런타임과 라이브러리·도구를 포함하는 플랫폼이고 C#은 그 위에서 널리 쓰이는 언어다. 웹·데스크톱·클라우드·게임 등 여러 용도에 사용할 수 있다. 원문의 시장·채용 수요 주장은 작성 시점에 한정되므로 현재 판단에는 별도 최신 자료가 필요하다. 학습 순서는 문법과 타입 → 객체/인터페이스 → 오류·비동기 → 데이터 접근 → 실제 배포로 구성할 수 있다.

## Polly 문맥과 재시도

분산 호출은 재시도 정책만 추가한다고 탄력적이 되지 않는다. 어떤 실패를 재시도할지, 최대 횟수와 지연, 취소, 전체 시간 제한, 중복 부작용 가능성을 함께 정한다. Polly `ResilienceContext`는 실행 흐름에 추적 ID나 설정을 전달하는 타입 안전 속성 컨테이너로 활용된다. 풀에서 빌린 context는 `finally`에서 반환하고 요청 간 속성이 새어 나가지 않게 관리한다.

```csharp
var context = ResilienceContextPool.Shared.Get(cancellationToken);
try
{
    context.Properties.Set(TraceIdKey, traceId);
    await pipeline.ExecuteAsync(async ctx =>
    {
        ctx.CancellationToken.ThrowIfCancellationRequested();
        await CallDependencyAsync(ctx.CancellationToken);
    }, context);
}
finally
{
    ResilienceContextPool.Shared.Return(context);
}
```

이 예제는 흐름만 보여 준다. 실제 Polly 버전별 API 시그니처와 delegate의 cancellation token 전달 방식은 프로젝트 패키지 버전 문서에 맞춘다. 재시도 가능한 요청에도 idempotency 키나 중복 방지 전략이 필요할 수 있다.

## 실습과 답

결제 요청이 서버에 도달했으나 응답이 네트워크에서 끊겼다. 클라이언트가 같은 요청을 무조건 세 번 재시도하면 안전한가?

**답:** 아니다. 서버가 이미 결제했을 수 있다. 중복 요청을 하나의 작업으로 취급할 idempotency key, 오류 분류, 제한된 재시도와 총 시간 제한을 설계한다.

## 용어

- **GC:** 더 이상 참조되지 않는 메모리를 런타임이 회수하는 방식.
- **소유권:** 값의 생명주기와 접근 규칙을 정하는 Rust 모델.
- **resilience pipeline:** 재시도·시간 제한 등 장애 대응 전략을 조합한 실행 흐름.
- **idempotency:** 같은 요청을 반복해도 의도한 결과가 중복 적용되지 않는 성질.

## 원문 출처

- [148317003](https://lvynote.blog.csdn.net/article/details/148317003) — Rust·Go 기초와 비교.
- [147491169](https://lvynote.blog.csdn.net/article/details/147491169) — Go의 목적, 동시성·도구 체인과 설계 원칙.
- [149335526](https://lvynote.blog.csdn.net/article/details/149335526) — C#/.NET 플랫폼의 용도와 학습 순서.
- [150557115](https://lvynote.blog.csdn.net/article/details/150557115) — Polly `ResilienceContext`, 재시도 실행과 풀 관리.
