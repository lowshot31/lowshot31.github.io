---
title: Backstage 프런트엔드 API와 확장 트리 이해하기
description: API 계약·참조·팩토리·useApi의 의존성 연결과, 확장의 입력·출력·attachTo를 이용한 Backstage UI 조립 방식을 학습한다.
stage: backstage-frontend-api-extension-tree
order: 97
kind: 원문 기반 심화 교재
publish: true
source_ids: [153274970, 153323462]
coverage_status: authored_from_read_bodies
---

# Backstage 프런트엔드 API와 확장 트리 이해하기

이 장은 Backstage의 프런트엔드 공용 API와 확장 구조를 설명한 두 원문을 함께 읽고, 플러그인이 공통 기능을 요청하는 방식과 UI 요소가 앱에 조립되는 방식을 정리한다. 앞의 개념은 API 구현을 바꾸어도 소비 코드를 유지하도록 돕고, 뒤의 개념은 페이지·메뉴·카드가 앱의 어디에 배치되는지 명시한다. 예시 API와 확장 함수 서명은 Frontend System 버전에 따라 달라질 수 있다.

## 1. API를 계약과 구현으로 나눈다

여러 플러그인이 알림이나 오류 표시를 필요로 할 때 각자 구현을 만들면 UI와 동작이 제각각이 된다. Backstage Utility API는 필요한 기능의 계약과 실제 구현을 분리해 공통 도구를 제공한다.

- **TypeScript 인터페이스**: API가 제공할 메서드와 데이터 형태를 정한다.
- **ApiRef**: 필요한 API의 고유 식별자다.
- **ApiFactory**: 인터페이스를 구현한 객체를 생성·제공한다.
- **`useApi`**: React 컴포넌트에서 등록된 API를 참조해 사용한다.

```tsx
// 개념 예시: 실제 API 등록 방식은 프로젝트의 Backstage 버전에 맞춘다
interface ToastApi {
  show(message: string, level: 'success' | 'error'): void;
}

const toastApiRef = createApiRef<ToastApi>({ id: 'example.toast' });

function SaveButton() {
  const toast = useApi(toastApiRef);

  async function save() {
    try {
      await saveRecord();
      toast.show('저장했습니다.', 'success');
    } catch {
      toast.show('저장하지 못했습니다.', 'error');
    }
  }

  return <button onClick={save}>저장</button>;
}
```

컴포넌트는 `ToastApi` 계약을 사용하며, 토스트를 Material UI Snackbar로 보여줄지 다른 UI로 보여줄지 알 필요가 없다. 앱은 `toastApiRef`에 맞는 factory를 등록한다. 구성에서 factory 구현을 바꾸면 소비 플러그인의 코드는 같은 계약을 유지할 수 있다. 에러 통지 API는 원인을 기록하거나 보고하는 기능과 사용자에게 안내하는 기능이 다를 수 있으므로, 민감한 내부 오류를 그대로 화면에 노출하지 않는다.

## 2. 확장은 UI 조립 단위다

프런트엔드 플러그인은 여러 extension을 묶는다. Extension은 페이지 전체, 다른 페이지에 삽입되는 카드, 내비게이션 항목, Utility API 같은 기능 단위가 될 수 있다. 앱은 여러 플러그인의 extension을 계층적인 application extension tree로 구성한다.

각 extension은 다음 정보를 선언한다.

- `id`: extension의 고유 식별자
- `attachTo`: 어느 부모 extension의 어느 입력에 연결할지
- `inputs`와 `output`: 부모와 자식 사이에 주고받는 데이터의 종류
- `factory`: 입력과 설정을 사용해 출력(UI 요소나 기능)을 만드는 함수
- `config`: 구현을 다시 빌드하지 않고 조정 가능한 매개변수

```text
앱의 Root/Layout 확장
          ↓ 입력으로 자식 결과 받기
홈 페이지 확장 (main-content 입력)
          ↑ attachTo: app/homepage.main-content
인사 카드 확장 (React 요소 출력)
```

`attachTo`는 렌더 위치의 부모 ID와 부모가 제공하는 입력 이름을 지정한다. 자식은 그 입력이 기대하는 데이터 형식을 출력해야 한다. 이름만 맞춘다고 연결되는 것이 아니며, 실제 부모 ID와 `ExtensionDataRef` 타입을 확인해야 한다. `PageBlueprint`, `NavItemBlueprint`, `ApiBlueprint` 같은 blueprint는 자주 쓰는 extension 유형을 더 편하게 정의하는 도구다.

## 3. 페이지에 카드를 연결하는 흐름

원문은 홈 페이지에 인사 카드를 추가하는 사례를 보여준다. 카드를 React 컴포넌트로 만들고, `createExtension`으로 확장을 정의한다. 확장은 부모 홈 화면의 입력에 연결되고, factory는 카드 컴포넌트를 공용 React element 데이터 타입으로 반환한다. 마지막으로 플러그인을 앱의 features에 넣어야 앱이 그 확장을 발견한다.

```tsx
// 개념 예시: 홈 확장의 ID·입력명·데이터 참조는 프로젝트 구현과 맞춰야 함
const greetingCardExtension = createExtension({
  id: 'team-welcome/greeting-card',
  attachTo: { id: 'app/homepage', input: 'main-content' },
  output: [coreExtensionData.reactElement],
  factory() {
    return [coreExtensionData.reactElement(<GreetingCard />)];
  },
});

export const greetingPlugin = createFrontendPlugin({
  pluginId: 'team-welcome',
  extensions: [greetingCardExtension],
});
```

이 예시의 홈 ID와 `main-content` 입력은 설명용이다. 해당 입력이 존재하지 않거나 출력 타입이 맞지 않으면 연결되지 않는다. 기능을 바꾼 뒤에는 앱이 플러그인을 로드하는지, extension ID가 중복되지 않는지, attach point가 유효한지, 해당 확장이 설정에서 비활성화되지 않았는지 확인한다.

## 4. API와 확장은 서로 다른 질문에 답한다

Utility API는 “이 컴포넌트가 공통 동작을 어떻게 요청하는가?”에 답한다. Extension tree는 “이 컴포넌트나 기능이 앱의 어디에 붙고 무엇을 제공하는가?”에 답한다. 예를 들어 비용 카드 extension은 홈 화면에 연결되며, 내부에서 API를 소비해 비용 데이터를 읽거나 알림을 표시할 수 있다.

```text
Extension: 비용 카드가 홈 화면의 어느 입력에 연결될까?
          ↓ factory가 React 컴포넌트 생성
React 컴포넌트: 비용 조회 API는 어디서 받을까?
          ↓ useApi(apiRef)
API Factory: 이 API 참조의 실제 구현은 무엇일까?
```

이 분리를 활용하면 UI 배치를 조정하면서 서비스 구현을 교체하거나, 공통 API를 앱 설정에 따라 바꿀 수 있다. API 계약과 extension 입력·출력 계약을 각각 타입으로 검사하고, 플러그인 등록 구성도 검토한다.

## 연습 문제

1. `ApiRef`와 `ApiFactory`의 역할을 구분하라.
2. `useApi`로 참조한 API를 쓰는 컴포넌트가 실제 구현 세부를 알 필요가 없는 이유는 무엇인가?
3. extension의 `attachTo`가 가리키는 두 가지 정보를 쓰고, 부모 입력이 기대하는 출력과 다른 타입을 반환하면 어떤 문제가 생길지 설명하라.
4. 확장된 페이지에서 공통 알림을 표시하려 한다. 이 기능의 배치와 실제 알림 동작을 각각 어떤 구성으로 다루는가?

### 정답 및 해설

1. `ApiRef`는 API 계약을 찾는 고유 참조이고, `ApiFactory`는 계약을 구현하는 실제 객체를 제공한다.
2. 컴포넌트는 TypeScript 계약에 선언된 메서드만 사용하고, 앱 구성은 그 계약에 맞는 factory 구현을 제공하기 때문이다.
3. 부모 extension ID와 부모의 입력 이름을 가리킨다. 타입이 다르면 확장 트리 구성이나 factory 결과 처리에서 검증 오류가 나거나 기대한 렌더링이 되지 않는다.
4. 확장(extension)의 attach point로 페이지 내 위치를 정하고, 알림 동작은 Utility API 참조와 그 구현 factory로 처리한다.

## 용어 정리

- **Utility API**: 프런트엔드 플러그인이 공유하는 기능의 계약과 구현 연결 방식.
- **ApiRef**: 프런트엔드 API를 식별하고 요청하는 참조.
- **ApiFactory**: ApiRef가 가리키는 실제 기능 객체를 생성하는 factory.
- **`useApi`**: React 컴포넌트에서 API 인스턴스를 받는 훅.
- **Extension**: 페이지·카드·API 등 플러그인이 제공하는 구성 단위.
- **Extension tree**: 여러 extension의 부모·자식 연결을 나타내는 앱 구조.
- **`attachTo`**: extension을 부모 extension의 특정 입력에 연결하는 설정.
- **ExtensionDataRef**: extension 입력·출력의 데이터 형식을 식별하는 참조.
- **Blueprint**: 흔한 확장 형태를 쉽게 만들도록 제공하는 고수준 구성 보조 도구.
- **Factory**: 등록된 계약이나 extension을 실제 객체·UI 요소로 생성하는 함수.

## 원문 자료

- [Backstage 프런트엔드 API, useApi와 createApiFactory](https://lvynote.blog.csdn.net/article/details/153274970) (ID: `153274970`)
- [Backstage 프런트엔드 확장 트리와 attachTo](https://lvynote.blog.csdn.net/article/details/153323462) (ID: `153323462`)
