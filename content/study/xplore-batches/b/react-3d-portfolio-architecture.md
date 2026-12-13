---
title: React 3D 포트폴리오의 데이터·컴포넌트·애니메이션 구조
description: 중앙 상수에서 React 컴포넌트, Three.js 캔버스, Framer Motion, 폼 상태까지 포트폴리오의 렌더 경로를 묶어 배운다.
stage: react-3d-portfolio-architecture
order: 115
kind: 원문 기반 심화 교재
publish: true
source_ids: [148877366, 148924846, 148929022]
coverage_status: authored_from_read_bodies
---

# React 3D 포트폴리오 구조

이 장은 동일한 3D 포트폴리오 설명 묶음에서 직접 읽은 세 본문을 결합한다. 중앙 집중식 설정·컴포넌트 중첩, React Three Fiber 캔버스와 Framer Motion, 섹션 HOC와 문의 폼 로직이 이어진다. 실제 프로젝트와 라이브러리 API 버전에 따라 세부 코드는 달라질 수 있다.

## 1. 콘텐츠와 화면을 분리한다

이름·소개·기술·경력·프로젝트를 `constants` 파일에 모아 두고 각 UI 컴포넌트가 필요한 데이터를 가져오면, 소개글 수정 때문에 여러 컴포넌트를 검색할 일이 줄어든다. `App`은 Navbar, Hero, About, Experience, Works, Contact 같은 큰 모듈을 배치하고, 부모가 데이터를 `props`로 전달한다. 반복 카드들은 배열을 `map`해 생성하며 안정적인 `key`를 준다.

```jsx
const ProjectCard = ({ project }) => <article>
  <h3>{project.name}</h3>
  <p>{project.summary}</p>
</article>;

function Works({ projects }) {
  return projects.map(project => <ProjectCard key={project.id} project={project} />);
}
```

## 2. 3D Canvas와 모션

원문은 `@react-three/fiber`의 `Canvas`, `@react-three/drei`의 로더·컨트롤·preload, `Suspense`와 모델 컴포넌트로 3D 장면을 구성한다. 화면 크기에 따라 모바일 모델 크기와 위치를 다르게 둘 수 있다. `frameloop="demand"`는 렌더링 요청을 줄이는 선택이지만, 장면 변화 때 무효화 호출을 하지 않으면 애니메이션이 갱신되지 않을 수 있다.

Framer Motion 변형 객체를 공통 파일에 모아 `hidden`/`show` 상태, fade·slide, stagger 시간을 재사용하면 섹션 진입 효과를 일관되게 줄 수 있다. 모션의 목적은 콘텐츠의 위계를 돕는 것이다. 줄거리 없이 모든 카드가 순차 등장하면 읽기가 느려지므로 한두 구간에만 적용하고 reduced-motion에서는 즉시 표시한다.

## 3. HOC와 문의 폼

`SectionWrapper` 같은 고차 컴포넌트는 여러 섹션에 공통 폭·패딩·스크롤 진입 애니메이션·anchor ID를 부여한다. 레이아웃 책임은 통일되지만, HOC가 데이터 흐름과 라우팅을 과도하게 숨기면 디버깅이 어려워진다.

문의 폼은 입력 상태, 제출 중 상태, 성공/오류 메시지를 구분한다. EmailJS 같은 클라이언트 SDK에서 공개 식별자가 노출될 수 있으므로 남용 방지·입력 검증·rate limit을 고려하고 비밀키를 브라우저 번들에 넣지 않는다. 원문이 제시한 프런트 폼 구조는 운영 환경의 보안·전달 보장을 증명하지 않는다.

### 연습

3D 모델이 모바일에서 잘리고, `frameloop="demand"`를 켠 뒤 애니메이션이 멈췄다. 점검할 두 영역은?

<details><summary>예시 답안</summary>

첫째, 화면 크기별 카메라·모델 scale/position·Canvas 높이와 조명 범위를 점검한다. 둘째, demand 모드에서 프레임을 다시 요청하는 invalidate 경로가 있는지 확인한다. 모션을 계속 자동 재생하려면 demand 렌더링과 업데이트 전략이 맞는지도 검토한다.

</details>

### 용어

- **중앙 설정:** 사이트 전역 콘텐츠와 상수를 한 파일/모듈에서 관리하는 방식.
- **props:** 부모에서 자식 React 컴포넌트로 전달되는 입력 데이터.
- **HOC:** 컴포넌트를 입력받아 공통 동작을 더한 컴포넌트를 반환하는 패턴.
- **stagger:** 여러 하위 요소의 애니메이션 시작 시간을 조금씩 어긋나게 하는 효과.
- **rate limit:** 짧은 시간에 허용할 요청 수를 제한하는 방어책.

<details><summary>원문 출처</summary>

- [원문 148877366 — 중앙 설정과 React 컴포넌트](https://lvynote.blog.csdn.net/article/details/148877366)
- [원문 148924846 — 3D Canvas와 Framer Motion](https://lvynote.blog.csdn.net/article/details/148924846)
- [원문 148929022 — Section HOC와 문의 폼](https://lvynote.blog.csdn.net/article/details/148929022)

</details>
