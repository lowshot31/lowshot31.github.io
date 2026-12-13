---
title: ".NET Starter Kit으로 배우는 목록 UI, CQRS와 감사 데이터"
description: "재사용 표, Identity/JWT 권한, MediatR 분리, 도메인 엔티티의 변경 이력을 연결한다."
stage: dotnet-cqrs-and-auditing
order: 58
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["152944844", "152945526", "152946190", "152946658"]
---

# .NET Starter Kit으로 배우는 목록 UI, CQRS와 감사 데이터

## EntityTable은 설정을 받는 재사용 UI다

브랜드·제품·사용자 목록은 조회, 검색, 페이지 이동, 생성, 수정, 삭제 등 비슷한 기능을 반복한다. Blazor의 EntityTable은 열 정의와 데이터 함수를 `Context`로 받아 공통 UI를 재사용한다.

작은 목록은 데이터를 모두 내려받아 브라우저에서 검색하는 클라이언트 방식이 가능하다. 큰 목록은 페이지·필터 요청을 서버로 보내는 서버 방식이 적합하다. 표의 권한·열·API 함수는 별도 설정으로 제공한다.

## 인증과 권한은 질문이 다르다

- **인증:** 사용자가 누구인지 확인한다. ASP.NET Core Identity는 계정과 역할 같은 사용자 관리를 돕는다.
- **인가:** 확인된 사용자가 특정 리소스에서 무엇을 할 수 있는지 판정한다.

JWT는 서명된 claim을 요청과 함께 보내는 토큰 형식이다. 서명이 있더라도 payload가 자동으로 비밀이 되는 것은 아니므로 민감 정보를 넣지 않는다. 권한을 토큰에 실었다면 만료, 회수, 갱신, 권한 변경 후의 반영 정책을 정한다. 토큰 문자열을 로그에 남기지 않는다.

## CQRS와 MediatR

명령은 시스템 상태를 바꾸고, 질의는 데이터를 읽는다. 이를 분리하면 변경 경로와 조회 경로의 책임을 좁힐 수 있다. MediatR는 request 객체와 해당 handler를 연결하는 중재자다.

```csharp
public sealed record CreateBrand(string Name) : IRequest<Guid>;

public sealed class CreateBrandHandler(IRepository<Brand> repo)
    : IRequestHandler<CreateBrand, Guid>
{
    public async Task<Guid> Handle(CreateBrand request, CancellationToken ct)
    {
        var brand = Brand.Create(request.Name);
        await repo.AddAsync(brand, ct);
        return brand.Id;
    }
}
```

명령 이름은 동작을 드러내고, handler는 그 동작을 수행한다. 조회는 가능하면 `GetBrands` 같은 query로 분명하게 이름 붙인다. 원문 코드의 `SearchBrandsCommand`처럼 기존 이름이 command여도 실제로 데이터 변경이 없다면 의미상 query다.

## 도메인 엔티티와 감사 추적

엔티티는 고유 ID와 업무 속성·행동을 가진다. `AuditableEntity` 기초 클래스는 생성 시각/사용자, 마지막 수정 시각/사용자, 삭제 시각/사용자처럼 공통 변경 이력을 표현한다. 저장 직전 interceptor가 변경 추적기를 보고 값을 채우면 각 handler에서 반복 코드를 줄일 수 있다.

소프트 삭제는 행을 물리적으로 제거하지 않고 삭제 시각과 사용자로 표시한다. 복구와 감사에는 유리하지만 일반 조회에서 삭제 데이터를 필터링해야 하고, 보존·개인정보 삭제 정책과 충돌하지 않는지 검토해야 한다. `IAggregateRoot`는 DDD에서 일관성 경계의 루트를 표시하는 표식으로 이해한다.

## 연습과 답

새 브랜드 등록 시 필요한 흐름을 나열하고, 요청자 인증과 브랜드 생성 권한 확인은 어디에 해당하는지 구분해 보자.

**답:** UI 요청 → 인증으로 사용자 식별 → 인가 정책으로 `Brands.Create` 확인 → command 전달 → handler가 입력 검증·엔티티 생성 → repository 저장 → 감사 interceptor가 사용자/시각 기록 → ID 응답. 인증은 “누구”, 인가는 “무엇을 할 수 있나”다.

## 용어

- **CQRS:** command와 query의 책임을 분리하는 설계 패턴.
- **Handler:** 특정 request를 처리하는 구성 요소.
- **Audit field:** 누가 언제 생성·수정·삭제했는지를 기록하는 필드.
- **Soft delete:** 삭제 상태를 표시해 행을 보존하는 방식.
- **Interceptor:** 프레임워크 작업의 특정 지점에 끼어 공통 동작을 수행하는 구성 요소.

## 원문 출처

- [152944844](https://lvynote.blog.csdn.net/article/details/152944844) — Blazor EntityTable, 서버·클라이언트 목록 구성.
- [152945526](https://lvynote.blog.csdn.net/article/details/152945526) — ASP.NET Identity, JWT, 권한 정책.
- [152946190](https://lvynote.blog.csdn.net/article/details/152946190) — CQRS command/query와 MediatR handler.
- [152946658](https://lvynote.blog.csdn.net/article/details/152946658) — AuditableEntity, interceptor, soft delete, aggregate root.
