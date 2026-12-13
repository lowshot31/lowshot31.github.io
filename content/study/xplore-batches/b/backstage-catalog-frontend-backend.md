---
title: Backstage 서비스 카탈로그와 플러그인 연결하기
description: catalog-info.yaml에서 서비스 엔티티를 등록하고, 프런트엔드 페이지·네비게이션과 백엔드 서비스 의존성 주입으로 연결하는 전체 흐름을 학습한다.
stage: backstage-catalog-frontend-backend
order: 94
kind: 원문 기반 심화 교재
publish: true
source_ids: [153271583, 153271769, 153271889]
coverage_status: authored_from_read_bodies
---

# Backstage 서비스 카탈로그와 플러그인 연결하기

이 장은 Backstage 소프트웨어 카탈로그, 프런트엔드 플러그인, 백엔드 서비스 설명을 바탕으로 한 기능이 포털에 들어오는 과정을 이어서 설명한다. 핵심 흐름은 `YAML로 서비스 메타데이터 등록 → 카탈로그가 엔티티 처리·검색 → UI 플러그인이 데이터를 보여줌 → 백엔드 서비스가 설정·로그·저장을 지원`하는 구조다. 원문 예제는 Backstage API가 바뀔 수 있는 기술 버전의 간단한 예시이므로, 실제 프로젝트에서는 사용 중인 릴리스 문서를 확인해야 한다.

## 1. 소프트웨어 카탈로그는 서비스의 공용 목록이다

서비스가 많아지면 담당 팀, 코드 저장소, 문서, 제공 API, 의존 관계를 사람에게 물어 찾아야 한다. Backstage 카탈로그는 이런 정보를 엔티티(entity)로 등록해 한 곳에서 검색하고 연결하는 소프트웨어 목록이다.

서비스 저장소에 `catalog-info.yaml`을 두고 최소한의 식별 정보와 소유 관계를 기술할 수 있다.

```yaml
apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: order-processing
  title: 주문 처리 서비스
  description: 주문 접수와 처리 상태를 관리한다.
  tags: [backend, commerce]
spec:
  type: service
  lifecycle: production
  owner: group:commerce/payments
  system: commerce-platform
```

이 YAML은 단순한 UI 문구가 아니라 엔티티의 선언이다. `kind`는 엔티티 종류, `metadata.name`은 식별 이름, `owner`는 책임 주체, `spec`은 종류별 상세 스펙을 설명한다. API, Group, User, System도 별도의 엔티티가 될 수 있으며, 서비스가 제공하는 API나 속한 시스템을 관계로 표현할 수 있다. 필드 이름과 참조 문법은 실제 Backstage 버전의 descriptor 규칙을 확인해야 한다.

## 2. 등록된 YAML은 처리되어 검색 가능한 엔티티가 된다

카탈로그는 등록 위치를 읽고 YAML을 파싱·검증한 뒤, 원시 엔티티를 저장하고 프로세서(processor)로 추가 관계와 상태를 계산한다. 예를 들어 `owner` 참조가 가리키는 Group을 연결하고, 처리 중 오류 상태를 기록할 수 있다. 결과 엔티티가 카탈로그 API와 검색 인덱스에 노출되면 UI에서 이름이나 필터로 찾는다.

```text
저장소의 catalog-info.yaml
          ↓ 위치 등록
원격 파일 읽기와 형식 검증
          ↓
원시 엔티티 저장
          ↓ processor가 관계·상태 계산
완성된 엔티티와 검색 인덱스
          ↓
카탈로그 API → Backstage UI
```

이 수명주기를 알아두면 “YAML 파일을 커밋했는데 화면에 안 보인다”는 문제를 단계별로 나눌 수 있다. 파일이 등록되었는지, 원격 읽기가 성공하는지, descriptor 검증이 통과하는지, owner 참조가 존재하는지, 최종 엔티티 상태가 정상인지 차례로 점검한다. 카탈로그 API 예시는 원문이 단순화해 소개한 조회 형태이므로, 실제 endpoint와 필터 문법은 배포 버전의 API 문서를 따른다.

## 3. 프런트엔드 플러그인은 페이지와 이동 경로를 제공한다

프런트엔드 플러그인은 React UI를 Backstage 애플리케이션에 추가하는 단위다. 플러그인이 제공하는 확장(extension)은 전체 페이지, 메뉴 항목, 카드 같은 UI 구성 요소가 될 수 있다. 원문은 “클라우드 비용” 페이지 예제로 세 가지 관계를 설명한다.

1. `routeRef`는 페이지를 참조하는 안정적인 라우트 식별자다.
2. `PageBlueprint`는 해당 라우트에서 렌더링할 페이지를 정의한다.
3. `NavItemBlueprint`는 같은 라우트를 여는 내비게이션 항목을 정의한다.

```tsx
// 학습용 축약 예시: 실제 Blueprint API는 설치한 Backstage 버전에서 확인
const cloudCostsRoute = createRouteRef({ id: 'cloud-costs' });

const cloudCostsPage = PageBlueprint.make({
  params: {
    routeRef: cloudCostsRoute,
    path: '/cloud-costs',
    loader: () => import('./CloudCostsPage').then((m) => <m.default />),
  },
});

const cloudCostsNav = NavItemBlueprint.make({
  params: {
    routeRef: cloudCostsRoute,
    title: '클라우드 비용',
    icon: CloudIcon,
  },
});

export const cloudCostsPlugin = createFrontendPlugin({
  pluginId: 'cloud-costs',
  extensions: [cloudCostsPage, cloudCostsNav],
  routes: { root: cloudCostsRoute },
});
```

이 코드는 라우트, 페이지, 메뉴 항목을 한 참조로 묶는 개념을 보여준다. 기능 페이지에서 카탈로그 데이터를 조회하려면 카탈로그 API나 공식 frontend API 패턴을 사용하고, UI에서 임의로 저장소 YAML을 직접 파싱하지 않는다. 확장이 앱 구성에 등록되어야 실제로 표시되며, 원문은 페이지 컴포넌트를 필요할 때 로드하는 흐름도 설명한다.

## 4. 백엔드 서비스는 플러그인의 공통 의존성을 주입한다

백엔드 플러그인은 로깅, 설정 읽기, 데이터베이스, HTTP 라우터 등 반복되는 기능을 직접 매번 만들기보다 백엔드 서비스로 요청한다. `ServiceRef`는 서비스의 기능을 나타내는 계약이고, 서비스 팩토리는 그 계약에 맞는 실제 구현을 만든다. 플러그인은 초기화 의존성 목록을 선언하고, 백엔드 시스템은 초기화 시 준비한 인스턴스를 전달한다.

```ts
// 구조를 보여주는 의사 코드. 실제 함수와 서비스 이름은 버전 문서 확인
registerInit({
  deps: {
    logger: coreServices.logger,
    config: coreServices.rootConfig,
    database: coreServices.database,
  },
  async init({ logger, config, database }) {
    const greeting =
      config.getOptionalString('cloudCosts.greeting') ?? '비용 대시보드 준비 완료';
    logger.info(greeting);

    const client = await database.getClient();
    await initializeCostSchema(client);
  },
});
```

플러그인은 서비스를 *무엇에* 쓸지만 알고, 구체적인 구현과 연결 설정은 서비스 제공자가 맡는다. `plugin` 범위 서비스는 플러그인마다 별도 인스턴스가 필요할 때, `root` 범위 서비스는 여러 플러그인이 공유할 전역 기능에 쓰는 식으로 구분할 수 있다. 범위와 실제 초기화 동작은 각 서비스의 계약을 따라야 한다.

## 5. 한 기능의 종단 간 연결을 그려 보기

“서비스별 클라우드 비용 페이지”를 만든다고 하자. 먼저 서비스 팀이 카탈로그 엔티티에 owner와 시스템 정보를 등록한다. 카탈로그가 엔티티를 처리해 API에서 노출한다. UI 플러그인은 메뉴와 페이지를 제공하고, 선택된 엔티티를 기준으로 비용 정보를 표시한다. 비용 데이터를 캐시하거나 저장하는 백엔드 기능은 설정·로그·데이터베이스 서비스에 의존한다.

```text
서비스 저장소
  └─ catalog-info.yaml ──→ 카탈로그 엔티티와 관계
                               ↓ 조회 API
클라우드 비용 UI 플러그인 ───→ 페이지/메뉴 확장
                               ↓ HTTP 요청
비용 백엔드 플러그인 ────────→ 설정·로그·DB 서비스 주입
```

이 구조의 장점은 각 책임이 나뉘는 점이다. 엔티티는 서비스에 대한 발견 가능한 메타데이터를 제공하고, UI 확장은 사용자가 보는 흐름을 맡으며, 백엔드는 권한·데이터 처리와 영속성을 맡는다. 카탈로그 메타데이터에 비밀 키나 사용자별 민감 데이터를 기록하면 안 된다. 접근 통제와 비밀 값은 적절한 설정·보안 저장 경로에서 처리한다.

## 연습 문제

1. `catalog-info.yaml`을 만들었는데 서비스가 검색되지 않는다. 확인할 단계를 순서대로 세 가지 이상 적어라.
2. `routeRef`를 페이지와 내비게이션 항목 양쪽에서 참조하는 이유는 무엇인가?
3. 백엔드 플러그인이 `logger` 구현체를 직접 생성하는 대신 서비스를 요청하면 어떤 이점이 있는가?
4. 서비스 엔티티의 `owner` 관계와 비용 데이터베이스의 실제 비용 레코드는 같은 종류의 정보인가? 이유를 설명하라.

### 정답 및 해설

1. 카탈로그 위치 등록 → 원격 YAML 읽기 → YAML/descriptor 검증 → owner나 system 참조 확인 → 엔티티 상태와 API 응답 확인 순으로 점검한다.
2. 페이지와 메뉴가 같은 목적지에 연결되도록 공통 식별자를 사용하고, 라우트의 실제 URL 경로와 연결 관계를 앱이 구성하게 하기 위해서다.
3. 로깅 구현을 일관되게 제공하고, 테스트·환경별 교체·플러그인별 문맥 추가를 플러그인 코드 변경 없이 할 수 있다.
4. 아니다. owner는 서비스 엔티티의 책임 관계를 나타내는 카탈로그 메타데이터이고, 비용 레코드는 운영 데이터다. 접근 범위와 보존 정책도 다르게 다뤄야 한다.

## 용어 정리

- **소프트웨어 카탈로그**: 조직의 서비스·API·팀 등 소프트웨어 자산을 검색하고 연결하는 목록.
- **엔티티(Entity)**: Component, API, Group, System 등 카탈로그가 처리하는 대상.
- **Processor**: 원시 엔티티를 검증하고 관계와 상태를 계산하는 처리 구성요소.
- **Extension**: 프런트엔드 플러그인이 앱에 제공하는 페이지·메뉴·카드 등의 기능 단위.
- **RouteRef**: 페이지 목적지를 식별하는 라우트 참조.
- **ServiceRef**: 백엔드 서비스 계약과 의존성을 식별하는 참조.
- **ServiceFactory**: ServiceRef에 해당하는 구체 서비스 인스턴스를 만드는 생성자 역할.
- **의존성 주입(DI)**: 필요한 구현을 사용하는 쪽이 직접 만들지 않고 외부 구성자가 제공하는 방식.
- **플러그인 범위**: 서비스 인스턴스를 요청 플러그인별로 구분하는 범위.
- **루트 범위**: 서비스 인스턴스를 백엔드 전체에서 공유하는 범위.

## 원문 자료

- [Backstage 소프트웨어 카탈로그와 엔티티 수명주기](https://lvynote.blog.csdn.net/article/details/153271583) (ID: `153271583`)
- [Backstage 프런트엔드 플러그인과 수명주기](https://lvynote.blog.csdn.net/article/details/153271769) (ID: `153271769`)
- [Backstage 백엔드 서비스와 의존성 주입](https://lvynote.blog.csdn.net/article/details/153271889) (ID: `153271889`)
