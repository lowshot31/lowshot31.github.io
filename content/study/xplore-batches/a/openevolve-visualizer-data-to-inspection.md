---
title: "OpenEvolve 시각화 도구: 데이터 로딩부터 프로그램 상세 조사까지"
description: 체크포인트 JSON을 노드와 엣지로 구성하고, 프런트엔드 상태와 D3 그래프·성능 차트·선택 강조·사이드바를 연결하는 흐름을 공부한다.
stage: openevolve-visualizer
order: 40
kind: 원문 기반 구현 읽기 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, openevolve, d3, visualization, state-management]
source_ids: [151865647, 151865993, 151866538, 151866789, 151903169, 151903290, 151903368]
coverage_status: complete
sources-read: [151865647, 151865993, 151866538, 151866789, 151903169, 151903290, 151903368]
---

# OpenEvolve 시각화 도구: 데이터 로딩부터 프로그램 상세 조사까지

OpenEvolve의 시각화 도구는 프로그램을 많이 그리는 데서 끝나지 않는다. 체크포인트 파일을 브라우저가 다룰 구조로 바꾸고, 차트·목록·상세 패널이 같은 선택 상태를 표현하도록 연결해야 한다. 이 장은 실제로 읽은 여섯 CSDN 본문이 설명하는 데이터 로딩, 브라우저 상태, D3/SVG 그래프, 성능 산점도, 선택·강조, 사이드바 흐름을 하나의 학습 경로로 재구성한다.

**선행 지식:** JSON과 HTTP API, JavaScript 모듈 및 DOM 이벤트, SVG 좌표계, 산점도와 기본 통계량을 알고 있으면 좋다. D3의 force simulation과 selection/join을 처음 접해도 각 절의 작은 예를 따라갈 수 있다.

> **범위:** 아래의 구현 구조와 API 명칭은 인용한 CSDN 글이 소개한 설명/축약 코드에 근거한다. 이 글들만으로 현재 OpenEvolve 저장소의 실제 코드가 모두 일치한다고 보장할 수 없다. 최신 checkout에서 파일·함수·실행 결과를 대조하지 않았으며, 원문 코드 예제는 완전한 제품 구현이 아니라 설명용 축약본으로 다룬다.

## 1. 전체 흐름: 파일에서 탐색 가능한 화면까지

원문은 실험 결과가 체크포인트 디렉터리에 저장되고, `metadata.json`과 `programs/*.json`에서 각 프로그램 및 부모 관계를 읽어 `nodes`, `edges`, `archive` 구조를 만든 다음 Flask `/api/data` 응답으로 브라우저에 전달하는 예를 설명한다. 브라우저 측에서는 이 데이터를 상태로 보유하고 분기 그래프, 성능 그래프, 목록, 사이드바가 나누어 사용한다. [151865647](https://lvynote.blog.csdn.net/article/details/151865647) [151865993](https://lvynote.blog.csdn.net/article/details/151865993)

```mermaid
flowchart LR
  CKPT[체크포인트 디렉터리] --> PY[Python 로더]
  PY --> API[/api/data JSON]
  API --> STATE[브라우저 상태]
  STATE --> FG[D3 분기 그래프]
  STATE --> PG[D3 성능 산점도]
  STATE --> LIST[프로그램 목록]
  FG --> PICK[프로그램 선택]
  PG --> PICK
  LIST --> PICK
  PICK --> STATE
  PICK --> SIDE[상세 사이드바]
```

다이어그램의 핵심은 모든 UI를 하나의 거대한 컴포넌트로 만들지 않는 것이다. 공통 데이터를 전달하고, 사용자의 선택은 공통 상태로 기록한 뒤 각 뷰가 자신의 표현을 갱신한다는 설계 의도를 읽을 수 있다. 다만 “상태 변수 하나를 바꾸면 모든 화면이 저절로 반응한다”는 뜻은 아니다. 실제 JavaScript에서는 명시적 렌더 호출, 이벤트 구독, 또는 반응형 프레임워크 같은 갱신 장치가 필요하다. [151865993](https://lvynote.blog.csdn.net/article/details/151865993)

## 2. 체크포인트를 노드와 엣지로 변환하기

### 2.1 입력 모델

원문에서 체크포인트의 `metadata.json`은 실험 수준의 정보와 archive를 담고, `programs/`의 JSON 파일 하나가 진화 프로그램의 데이터와 지표를 담는다. 각 프로그램의 `parent_id`를 통해 부모에서 자식으로 향하는 간선을 만들며, 프로그램은 노드, 부모·자식 연결은 엣지에 대응한다. [151865647](https://lvynote.blog.csdn.net/article/details/151865647)

```json
{
  "program-02": {
    "generation": 2,
    "parent_id": "program-01",
    "metrics": { "combined_score": 0.73 }
  }
}
```

이 예제는 **교재용으로 새로 만든 데이터**다. 원문은 프로그램 JSON 파일을 읽고 파일 이름에서 ID를 부여하는 구조를 설명하지만, 위 값은 실제 OpenEvolve 실행 결과가 아니다. [151865647](https://lvynote.blog.csdn.net/article/details/151865647)

```python
# 개념 예시: 오류 처리와 실제 schema 검증은 생략했다.
def build_graph(programs):
    by_id = {p["id"]: p for p in programs}
    edges = []
    for child in programs:
        parent_id = child.get("parent_id")
        if parent_id in by_id:
            edges.append({"source": parent_id, "target": child["id"]})
    return {"nodes": programs, "edges": edges}
```

### 2.2 로더에서 확인할 경계 조건

원문 축약 예제는 최신 체크포인트를 수정 시간으로 고르고, `parent_id`가 현재 로드한 프로그램 ID 집합에 있을 때만 edge를 추가한다. 이 접근은 작동하는 최소 흐름을 보여주지만 운영 코드에서 검증해야 할 점이 남는다. [151865647](https://lvynote.blog.csdn.net/article/details/151865647)

- 수정 시간이 가장 늦은 디렉터리가 반드시 실험의 논리적 최신 세대라는 보장은 없다. 완료 표식, checkpoint 번호, manifest 등 도메인 규칙이 있다면 이를 기준으로 선택하는 편이 낫다.
- 일부 파일이 손상되거나 읽는 도중 쓰이고 있을 때의 동작을 정해야 한다. 파일 하나의 JSON 파싱 실패가 전체 API를 중단시키는지, 오류를 보고하고 건너뛰는지 정책이 필요하다.
- 부모 파일이 누락된 edge를 조용히 버리면 그래프가 끊긴다. 누락 수와 원인을 로그/진단 정보로 제공해야 한다.
- 노드와 edge가 커질 때 전체 디렉터리 재탐색·파싱을 매 요청 반복하면 비용이 커진다. 캐시 무효화 기준과 응답 크기를 측정한다.
- 원문의 Flask 예제는 전역 `checkpoint_dir`를 사용한다. 여러 요청과 갱신이 겹치는 서버에서는 요청별 지역 변수 또는 안전한 캐시 객체로 범위를 분리하는 편이 이해하기 쉽다.

이 항목들은 원문이 보장하는 동작이 아니라 **교재의 코드 리뷰 관찰과 권장 점검 목록**이다. [151865647](https://lvynote.blog.csdn.net/article/details/151865647)

## 3. 브라우저 상태: 데이터와 선택을 따로 생각하기

원문은 `allNodeData`, `selectedProgramId`, metric 범위, archive ID, 브라우저 크기, 마지막 응답 문자열 등을 중심 상태의 예로 든다. 로드 함수가 nodes와 archive를 저장하고, 지표 범위를 계산한 뒤 그래프와 목록 렌더 함수를 호출한다. 지표 선택은 `localStorage`에 기록하고 시각 요소를 다시 그리는 예도 제시한다. [151865993](https://lvynote.blog.csdn.net/article/details/151865993)

여기서 구분할 것은 **원본 상태**와 **파생 상태**다.

| 분류 | 예 | 저장·갱신 원칙 |
| --- | --- | --- |
| 원본 상태 | 노드, edge, 선택 ID, metric 선택, archive ID | API 응답·사용자 입력·환경 변화에 따라 갱신 |
| 파생 상태 | metric의 min/max, top-N 집합, 선택 노드 상세 | 원본 상태로 계산하며 stale cache를 피한다 |
| 표시 상태 | hover 임시 상세, sidebar 고정 여부, zoom transform | 화면 상호작용과 뷰 컴포넌트가 관리 |

### 선택 변경은 렌더링 통지가 아니다

원문에는 `setSelectedProgramId(id)`가 변수를 바꾸고, 다른 모듈이 그 변화를 읽는다고 설명하는 부분이 있다. 그러나 일반 ES module의 `export let` live binding은 값의 최신성을 전달할 뿐 구독자에게 자동으로 UI 업데이트를 통지하지 않는다. 따라서 이 함수가 단순 대입만 한다면 각 뷰가 다시 그려지지 않을 수 있다. 명시적으로 `renderSelection(id)`를 호출하거나, 이벤트 emitter/store subscribe, React/Vue 등의 상태 업데이트를 사용해야 한다. [151865993](https://lvynote.blog.csdn.net/article/details/151865993)

```js
// 프레임워크 없는 작은 예: 상태 변경과 갱신 통지를 함께 수행한다.
let selectedProgramId = null;
const listeners = new Set();

export function subscribeSelection(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setSelectedProgramId(id) {
  selectedProgramId = id;
  for (const listener of listeners) listener(selectedProgramId);
}
```

이 구독 예는 **교재가 새로 구성한 예시**로, 원문에 그대로 있는 코드는 아니다. 실제 프로젝트에서 선택 이벤트가 어느 경로를 통해 그래프·목록·사이드바에 전달되는지 호출부까지 따라가며 확인한다. [151865993](https://lvynote.blog.csdn.net/article/details/151865993)

또한 원문 예제의 metric min/max 계산은 한 지표 값이 모두 같을 때 범위를 `[0, 1]`로 바꿔 0 나눗셈을 피하는 접근을 보여준다. 실제 표시에서는 metric의 방향(높을수록 좋은지 낮을수록 좋은지), `null`/`NaN`/무한대, 빈 데이터, 모든 값이 같은 데이터에 대한 명시적 정책이 필요하다. [151865993](https://lvynote.blog.csdn.net/article/details/151865993)

## 4. D3와 SVG로 진화 분기 그래프 그리기

### 4.1 SVG의 두 계층

원문은 `#graph` 안에 SVG를 만들고, 그 안의 `<g>` 그룹에 그래프 요소를 배치한다. 이 그룹에 zoom transform을 적용하면 노드와 edge 전체가 함께 이동·확대된다. 분기 그래프는 D3의 force simulation으로 노드 간 반발력, edge의 당김, 중심력을 설정하고 tick마다 SVG 원과 선의 좌표를 갱신하는 예를 보여준다. [151866538](https://lvynote.blog.csdn.net/article/details/151866538)

```js
const simulation = d3.forceSimulation(nodes)
  .force("link", d3.forceLink(edges).id(d => d.id).distance(80))
  .force("charge", d3.forceManyBody().strength(-200))
  .force("center", d3.forceCenter(width / 2, height / 2));

simulation.on("tick", () => {
  link
    .attr("x1", d => d.source.x).attr("y1", d => d.source.y)
    .attr("x2", d => d.target.x).attr("y2", d => d.target.y);
  node.attr("cx", d => d.x).attr("cy", d => d.y);
});
```

코드는 **원문에 나온 D3 흐름을 축약한 학습 예**다. D3 forceLink는 실행 중 edge의 `source`/`target` 값을 문자열 ID에서 node 객체로 바꿀 수 있으므로, 동일 edge 데이터를 재사용하는 갱신 경로가 있는지 확인한다. 노드가 수천 개로 늘면 매 tick 모든 SVG 요소 속성을 바꾸는 비용, 라벨·edge 밀도, 시뮬레이션 종료와 재시작 정책을 측정해야 한다. [151866538](https://lvynote.blog.csdn.net/article/details/151866538)

### 4.2 zoom과 drag

원문은 `d3.zoom()`을 SVG에 연결하고, 이벤트 transform을 그래프 `<g>`에 적용하는 방식, 드래그 중 노드의 `fx`/`fy`를 마우스 좌표에 맞춰 고정한 뒤 종료 시 해제하는 방식을 설명한다. 이것으로 큰 그래프를 확대·이동하거나 관심 노드의 위치를 임시 조절할 수 있다. [151866538](https://lvynote.blog.csdn.net/article/details/151866538)

입력 장치와 사용성을 확인할 때는 zoom gesture와 node drag가 충돌하지 않는지, 키보드만으로 노드를 선택할 수 있는지, 움직임 감소 설정을 존중하는지, 확대 상태에서 선택한 노드를 화면 밖으로 잃지 않는지 함께 살핀다. 이 점검 항목은 원문에 적힌 기능 설명을 바탕으로 덧붙인 접근성·사용성 리뷰다. [151866538](https://lvynote.blog.csdn.net/article/details/151866538)

## 5. 성능 차트: 세대와 지표를 산점도에 매핑하기

원문은 performance view에서 선택된 metric을 X축에, generation을 Y축에 놓고 프로그램을 원으로 표시하는 산점도 구성을 설명한다. 표시 옵션에 따라 island별 영역을 나누고, 유효한 metric이 없는 노드는 별도 NaN 구역에 표시하며, 부모·자식 관계를 선으로 잇는 예를 포함한다. D3 scale, axis, data join, 전환 애니메이션과 zoom이 주요 요소다. [151866789](https://lvynote.blog.csdn.net/article/details/151866789)

산점도의 각 점 하나가 프로그램 한 개라면 질문은 구체적이다. “세대가 진행되며 선택 지표가 개선되는가?”, “island 간에 좋은 결과의 분포가 다른가?”, “최고 성능 프로그램의 부모 경로는 어떤가?”를 볼 수 있다. 그래프가 답을 자동으로 증명하는 것은 아니므로 metric 정의·최적화 방향·누락 데이터의 비율을 함께 확인한다. [151866789](https://lvynote.blog.csdn.net/article/details/151866789)

### 원문 축약 코드에서 재검토해야 할 점

- 설명은 오래된 generation이 아래, 새 generation이 위라고 말하지만, 제시된 D3 y-scale의 domain/range 예시는 값이 증가할수록 화면 아래쪽으로 좌표가 커지는 설정이다. 실제로 위아래 어느 방향인지 axis와 점 좌표를 함께 대조해야 한다.
- `d3.extent(validNodes, ...)` 결과가 빈 배열이거나 지표가 한 값으로만 구성된 경우 domain이 의도대로 나오지 않을 수 있다. 유효 값이 0개·1개·상수인 경우를 별도로 처리한다.
- 원문은 지표 점수의 “더 큰 값이 더 좋은 값”인 것으로 예를 든다. 오류율·비용처럼 낮은 값이 더 나은 metric에서는 X축의 방향이나 top filter 의미가 바뀐다.
- NaN 노드의 `_nanX` 배치와 서로 다른 island의 y-scale key가 모두 준비되는지 확인한다. 누락된 island 값이나 부모 좌표가 없을 때 SVG 속성으로 `null`/`NaN`이 전달되지 않도록 한다.
- 점의 전환을 적용하는 것과 부모 edge의 좌표를 업데이트하는 것은 별도다. 점 위치가 변한 후 edge도 같은 좌표를 반영하는지 검증한다.

이 항목들은 원문 구현이라고 단정하지 않고, 원문 설명과 제시 코드 사이에서 발견되는 확인 포인트로 기록했다. [151866789](https://lvynote.blog.csdn.net/article/details/151866789)

## 6. 선택과 강조: 하나의 ID, 모든 뷰의 일관성

원문은 단일 프로그램의 **선택**과 조건을 만족하는 여러 프로그램의 **하이라이트**를 구분한다. 선택은 클릭한 ID를 중심으로 보통 빨간 테두리로 표현하고, 하이라이트는 `top`, `archive` 등의 필터 결과를 여러 뷰에서 파란 강조로 표현한다. 그래프 원뿐 아니라 연결 edge, 성능 그래프 점, 목록 행도 같은 프로그램 상태를 나타내는 것이 목표다. [151903290](https://lvynote.blog.csdn.net/article/details/151903290)

원문의 `getHighlightNodes` 예는 현재 metric의 최대값과 같은 노드를 모두 모으고, archive ID에 속한 노드를 찾는 흐름을 보여준다. 단순 top-one이라면 동점 처리가 필요하고, top-N·threshold·실패 필터는 별도의 정의가 있어야 한다. `archiveProgramIds.includes()`를 매 노드마다 검사하는 것은 큰 목록에서 비효율적일 수 있어 Set 변환도 고려한다. [151903290](https://lvynote.blog.csdn.net/article/details/151903290)

선택 ID를 바꿀 때는 모든 뷰에 갱신 신호를 전달해야 한다. 선택과 하이라이트가 동시에 적용된다면 우선순위와 시각 표현이 명확해야 한다. 원문은 선택 빨강과 하이라이트 파랑을 함께 표현하려는 CSS 예를 보여주지만, SVG의 `box-shadow`는 HTML 요소와 동일하게 동작하지 않을 수 있다. 실제 SVG에서는 `filter`나 별도의 ring element로 확인하고, 색상만으로 상태를 구분하지 않도록 형태·라벨·ARIA 상태도 고려한다. [151903290](https://lvynote.blog.csdn.net/article/details/151903290)

## 7. 사이드바: 빠른 훑어보기와 고정된 조사 모드

원문은 `showSidebar`/`hideSidebar`가 `transform`과 `pointerEvents`로 패널을 표시·숨김 처리하고, `showSidebarContent`가 ID·generation·metric을 보여주며 코드, prompt, 자식, 부모와의 diff 같은 탭을 구성하는 예를 설명한다. hover에서는 임시로 세부를 보여주고, 명시적인 클릭에서는 sidebar를 고정하는 흐름도 소개한다. 너비 조절은 pointer event로 폭을 바꾸고 `localStorage`에 기억하는 형태다. [151903368](https://lvynote.blog.csdn.net/article/details/151903368)

이 인터랙션은 둘로 나누면 학습하기 쉽다.

1. **둘러보기:** hover로 잠깐 세부 내용을 보여주고 포인터가 떠나면 감춘다.
2. **조사하기:** 클릭으로 선택하고 고정한 뒤 코드·prompt·자식·diff를 살펴본다.

### 신뢰성과 안전성 리뷰

원문의 예제는 프로그램 ID를 `innerHTML` 템플릿에 넣고, 자식 링크의 `data-child`에도 직접 삽입하는 모습을 보인다. ID가 서버에서 생성됐더라도 외부 파일에서 온 문자열이라면 신뢰 경계를 확인해야 한다. HTML 문자열을 만들기보다 `textContent`, `createElement`, `dataset`을 사용하거나 모든 값에 문맥 맞는 escaping을 적용한다. 코드 탭은 `escapeHtml(d.code)` 예를 보여주지만 ID·metric·prompt·자식 ID까지 안전하다는 보장은 아니다. [151903368](https://lvynote.blog.csdn.net/article/details/151903368)

또한 원문은 diff를 “LCS 알고리즘”이라고 소개하지만 이어지는 단순 코드는 같은 줄 번호의 두 값을 비교한다. 이것은 실제 LCS diff가 아니며, 삽입/삭제가 있으면 이후 모든 줄이 바뀐 것처럼 보일 수 있다. 정확한 비교가 필요하면 검증된 diff 라이브러리를 쓰고, 코드가 HTML로 주입될 때 escaping을 유지한다. [151903368](https://lvynote.blog.csdn.net/article/details/151903368)

너비 조절 코드에는 최소/최대 폭, viewport 경계, pointer capture, 취소/포커스 이탈, 키보드 조작과 좁은 화면 대응이 생략돼 있다. `localStorage` 읽기/쓰기 실패, 잘못된 저장 폭, sidebar 닫힘과 크기 변경의 상호작용도 제품 수준에서는 점검한다. 본문의 코드는 작동 원리를 학습하기 위한 축약본이지 접근성·보안·모바일을 모두 해결한 구현으로 해석하면 안 된다. [151903368](https://lvynote.blog.csdn.net/article/details/151903368)

## 8. 프로그램 목록: 정확한 값과 전체 탐색

목록 뷰 글은 프로그램을 행 단위로 나열하고 ID 검색, ID/generation/island/metric 정렬, 전체 실험 통계, 클릭 선택을 제공한다. 클릭하면 selectedProgramId를 갱신하고 sidebar, branch graph, performance graph를 같이 선택하는 것이 목적이다. 그래프가 계보와 추세를 찾게 해준다면 목록은 정확한 ID·metric을 비교하고 모든 프로그램을 훑게 한다. [151903169](https://lvynote.blog.csdn.net/article/details/151903169)

원문은 선택된 metric의 최소/최대/평균/최고값을 구해 summary bar를 표시한다. 통계는 현재 검색 결과가 아니라 전체 nodes로 계산해 overview를 유지한다. 제품에서는 유효 값이 없거나 Infinity인 상태, metric 방향, 동점, 비어 있는 generation/island를 명시적으로 처리한다. [151903169](https://lvynote.blog.csdn.net/article/details/151903169)

### 정렬은 공유 상태를 바꾸지 않도록

원문 코드의 filtered는 nodes 배열을 그대로 가리킨 뒤 filtered.sort(...)를 호출한다. JavaScript sort는 배열을 제자리 변경하므로 nodes가 공유 상태 allNodeData와 같은 배열이면 목록 정렬이 다른 view가 쓰는 원본 순서도 바꾼다. 정렬 전 복사본을 만들고 비교 함수가 항상 같은 기준을 사용하게 한다. [151903169](https://lvynote.blog.csdn.net/article/details/151903169)

점수 정렬 예는 누락 metric을 -Infinity로 두고 높은 값이 우선이라고 가정한다. 오류율·비용처럼 낮을수록 좋은 metric, null/non-numeric 값, 동점에서는 기대와 달라질 수 있다. metric별 방향을 정의하고 유효하지 않은 값은 안정적으로 맨 아래에 둔다. [151903169](https://lvynote.blog.csdn.net/article/details/151903169)

### DOM 안전성과 접근성

목록 예제는 node.id, parent_id, metric 이름/값을 innerHTML template에 삽입한다. JSON 입력을 trusted라고 가정하지 않고 textContent/createElement를 사용하거나 안전하게 escape한다. 상세 페이지 링크에 ID를 넣을 때 URL encoding과 권한도 확인한다. [151903169](https://lvynote.blog.csdn.net/article/details/151903169)

클릭 가능한 div만 있으면 키보드 사용자에게 선택이 어렵다. button/semantic row, tabindex, Enter/Space 처리, aria-selected, visible focus, 검색 empty state를 추가한다. 입력할 때마다 전체 list DOM을 다시 만드는 대신 virtualization/debounce나 keyed update를 검토한다. 이 항목들은 원문 기능 설명에 대한 교재의 보안·접근성 리뷰다. [151903169](https://lvynote.blog.csdn.net/article/details/151903169)

## 9. 작은 통합 연습: 선택 갱신 계약 만들기

아래 예는 **교재가 새로 작성한 의사 코드**다. 네 뷰 모두 `selectedProgramId`를 같은 의미로 사용하고, 화면별 갱신을 하나의 공개 함수로 모으는 최소 설계를 보여준다.

```js
function selectProgram(id) {
  if (!nodesById.has(id)) return;
  state.selectedProgramId = id;

  renderGraphSelection(state);
  renderPerformanceSelection(state);
  renderListSelection(state);
  renderSidebar(nodesById.get(id));
}
```

실제 서비스라면 각 렌더 함수가 전체 SVG를 매번 다시 만드는지, 필요한 속성만 갱신하는지 프로파일링한다. 선택 ID가 존재하지 않거나 데이터가 새로고침되어 선택한 노드가 제거되었을 때의 처리도 정한다. [151865993](https://lvynote.blog.csdn.net/article/details/151865993) [151903290](https://lvynote.blog.csdn.net/article/details/151903290) [151903368](https://lvynote.blog.csdn.net/article/details/151903368)

## 연습 문제

1. 체크포인트 로더가 각 JSON 파일에서 `id`와 `parent_id`를 읽는다. 존재하지 않는 부모 ID를 발견하면 어떤 두 가지 정책을 구현할 수 있는가?
2. 모듈에서 `selectedProgramId`를 export하고 setter에서 값만 대입했다. 다른 모듈의 화면이 반드시 갱신되는가? 이유를 설명하라.
3. 지표가 “오류 수”여서 낮을수록 좋다. 원문의 “최고 숫자를 top으로 선택” 로직을 그대로 적용해도 되는가?
4. 성능 차트에 0개의 유효 metric이 들어온다. scale 설정 전에 필요한 처리는 무엇인가?
5. 사이드바에 `d.code`를 표시한다. 코드가 HTML로 실행되지 않고 텍스트로 보이게 하는 방법을 제안하라.
6. 단순 같은 인덱스 줄 비교를 LCS diff라 부를 수 없는 이유를 설명하라.

### 정답 및 해설

1. 누락 부모를 orphan으로 표시하고 진단 카운트를 내보내거나, 잘못된 관계로 기록해 데이터 품질 오류를 사용자/로그에 알릴 수 있다. 조용히 연결을 버리면 계보 일부가 숨겨지므로 원인을 추적할 방법이 필요하다. [151865647](https://lvynote.blog.csdn.net/article/details/151865647)
2. 아니다. ES module live binding은 export 값의 변경을 참조에 반영하지만 렌더링 프레임워크처럼 DOM을 자동 갱신하지 않는다. 구독/이벤트 또는 명시적 렌더 호출이 필요하다. [151865993](https://lvynote.blog.csdn.net/article/details/151865993)
3. 아니다. metric의 최적화 방향을 정의하고 낮은 값이 좋은 경우 최소값을 찾거나 정규화된 비교 함수를 사용해야 한다. [151866789](https://lvynote.blog.csdn.net/article/details/151866789) [151903290](https://lvynote.blog.csdn.net/article/details/151903290)
4. 빈 extent에 대한 fallback 상태를 정하고, 축과 점을 그리지 않거나 “유효 데이터 없음” 표시를 해야 한다. `undefined` domain을 그대로 scale에 넣지 않는다. [151866789](https://lvynote.blog.csdn.net/article/details/151866789)
5. DOM의 `textContent`로 `<pre>` 노드를 만들고 코드 문자열을 넣거나, 검증된 HTML escaping을 적용한다. 원문 예도 코드 내용 escaping을 일부 보여주지만 주변 필드의 안전성까지 점검해야 한다. [151903368](https://lvynote.blog.csdn.net/article/details/151903368)
6. 같은 위치의 두 줄만 비교하면 삽입 한 줄로 뒤의 줄 위치가 모두 밀릴 수 있다. LCS는 줄 시퀀스의 공통 부분수열을 계산해 삽입/삭제/수정 정렬을 찾는 방식이므로 알고리즘 자체가 다르다. [151903368](https://lvynote.blog.csdn.net/article/details/151903368)

## 용어집

| 용어 | 뜻 |
| --- | --- |
| 체크포인트 | 실험의 특정 시점 상태를 보관한 결과 디렉터리/스냅샷 |
| 노드(node) | 그래프에서 프로그램 한 개를 표현하는 데이터 항목 |
| 엣지(edge) | 부모와 자식 프로그램 사이의 관계를 표현하는 연결 |
| archive | 원문에서 실험의 보관 프로그램 ID 집합을 가리키는 데이터 |
| 파생 상태 | 원본 데이터에서 계산해 얻는 범위·필터 결과 같은 값 |
| SVG `<g>` | 여러 SVG 요소를 묶어 공통 변환을 적용할 수 있는 그룹 |
| force simulation | 힘 모델로 그래프 노드 좌표를 반복 계산하는 D3 레이아웃 |
| scale | 데이터 값과 화면 좌표 사이의 변환 함수 |
| NaN 구역 | 선택 metric이 유효한 숫자가 아닌 프로그램을 별도 표시하는 영역 |
| 선택 | 사용자가 현재 조사 대상으로 지정한 단일 프로그램 상태 |
| 강조 | 필터 기준에 맞는 여러 항목을 추가로 돋보이게 하는 표시 |
| LCS | 두 시퀀스의 최장 공통 부분수열. diff 계산에 활용할 수 있는 알고리즘 기반 |

## 복습 체크리스트

- API 응답의 노드와 edge가 실제 프로그램 ID·부모 관계를 보존하는가?
- 비어 있는 데이터, 누락 부모, 손상 JSON, metric 결측과 동점에 대한 정책이 있는가?
- 상태를 변경하는 함수가 모든 관련 뷰에 렌더 갱신을 전달하는가?
- 선택과 하이라이트가 그래프·산점도·목록에서 일관된 의미를 가지는가?
- SVG zoom/drag와 키보드·모바일·움직임 감소 지원을 함께 검토했는가?
- 서버 데이터가 `innerHTML`에 들어갈 때 모든 문자열이 안전하게 처리되는가?
- 축의 방향과 metric 최적화 방향이 화면 설명과 실제 데이터에 일치하는가?

## 원문 출처, 저작권 및 검토 범위

여섯 CSDN 글의 **실제 렌더링된 본문 전체**를 Chrome에서 확인했다. 이 장은 그 설명을 한국어로 재구성하고, 코드 검토 관찰과 새 예제·연습 문제를 추가했다. 글에 나타난 코드 조각은 설명용 단순화이며 현재 저장소 소스나 실행 환경과 대조 검증하지 않았다. 각 원문 페이지의 CSDN 저작권/라이선스 표시는 이 본문 확인 범위에서 판독하지 못했다. 따라서 아래는 저작권 출처 표기이며, 재배포 전 원문 페이지의 라이선스 조건을 확인해야 한다. 긴 원문 문장을 복사하지 않았다.

- [CSDN 원문 151865647 — 데이터 로딩과 조정](https://lvynote.blog.csdn.net/article/details/151865647)
- [CSDN 원문 151865993 — 앱 상태 관리](https://lvynote.blog.csdn.net/article/details/151865993)
- [CSDN 원문 151866538 — 분기 그래프](https://lvynote.blog.csdn.net/article/details/151866538)
- [CSDN 원문 151866789 — 성능 차트](https://lvynote.blog.csdn.net/article/details/151866789)
- [CSDN 원문 151903169 — 프로그램 목록 뷰](https://lvynote.blog.csdn.net/article/details/151903169)
- [CSDN 원문 151903290 — 선택과 강조](https://lvynote.blog.csdn.net/article/details/151903290)
- [CSDN 원문 151903368 — 사이드바 UI 관리자](https://lvynote.blog.csdn.net/article/details/151903368)
