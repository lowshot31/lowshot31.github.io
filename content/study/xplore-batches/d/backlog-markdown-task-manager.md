---
title: "Markdown과 Git으로 만드는 작은 작업 관리 도구"
description: "작업 데이터를 Markdown으로 저장하고 CLI·로컬 웹 화면·Git 협업을 나누는 구조를 설계한다."
stage: backlog-markdown-task-manager
order: 119
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids:
  - 149204207
  - 149207878
sources_read:
  - "149204207"
  - "149207878"
---

# Markdown과 Git으로 만드는 작은 작업 관리 도구

## 이 장에서 배울 것

- 작업 도구의 CLI와 웹 인터페이스가 공유해야 하는 핵심을 찾는다.
- Markdown 본문과 YAML frontmatter를 작업 데이터로 읽고 쓴다.
- 도메인 모델·파일 저장소·CLI·HTTP 화면의 경계를 설계한다.
- 원문에 적힌 API와 포트 정보를 특정 구현의 사례로 해석한다.

## 선행 지식

JSON 객체와 파일 읽기/쓰기를 알고 있으면 좋다. CLI와 HTTP는 사용자가 기능을 실행하는 두 가지 입구로 생각하자.

## 1. 기능을 입구마다 중복 구현하지 않는다

Backlog.md 관련 원문은 CLI로 작업을 만들고 조회하는 흐름, 로컬 웹 서버를 통한 보드 화면, 그리고 핵심 데이터 계층을 설명한다.[^149204207] 중요한 설계는 두 인터페이스가 각자 작업 규칙을 재구현하지 않게 하는 것이다. CLI는 명령 인자를 읽고, HTTP는 요청을 해석하지만, 둘 다 동일한 작업 서비스에 위임한다.

```text
CLI ─────┐
         ├── TaskService ── FileRepository ── Markdown files
Web UI ──┘
```

원문은 `backlog browser` 로컬 서버 및 포트 6420을 구체 사례로 언급한다. 포트와 명령 이름은 작성 시점의 프로젝트 동작에 한정된다. 다른 버전에서 그대로 유효하다고 가정하지 말고 실행 설정을 확인한다.

## 2. 작업 데이터는 구조와 본문을 함께 담는다

두 번째 원문은 태스크 필드와 Markdown 파일 저장 형식을 다룬다.[^149207878] 기본 모델에는 식별자, 제목, 상태, 담당자, 생성 시각, 라벨, 의존성, 설명이 포함되고 우선순위 같은 필드는 선택적으로 둘 수 있다.

```markdown
---
id: task-014
title: 검색 결과 정렬 구현
status: todo
assignee: me
labels: [search, backend]
dependencies: []
---

## 설명
점수와 최신성 기준으로 결과를 정렬한다.
```

YAML frontmatter는 기계가 다루기 쉬운 구조 데이터를, Markdown 본문은 상세 설명을 담는다. 파서는 frontmatter와 본문을 분리해 검증하고, serializer는 다시 파일 형식으로 저장한다. 파일 경로 조작을 도메인 규칙과 직접 섞지 않으면 저장 방식 변경과 테스트가 쉬워진다.

## 3. 작업 상태 전이를 명시한다

상태를 아무 문자열로 받으면 `to-do`, `todo`, `doing`처럼 값이 흩어진다. 지원 상태를 enum 또는 제한된 union으로 정의하고, 허용 전이를 검증한다.

```ts
type TaskStatus = "todo" | "in_progress" | "done";

function canMove(from: TaskStatus, to: TaskStatus): boolean {
  if (from === "done") return to === "in_progress";
  return true;
}
```

위 코드는 학습용 가정이다. 실제 업무 규칙에 따라 완료 작업 재개를 막을 수도 있다. 중요한 것은 정책을 함수 하나에 모으고 CLI와 API 양쪽에서 공유하는 것이다.

## 4. HTTP API는 저장소 구현을 숨긴다

로컬 웹 UI는 HTTP API에서 작업 목록을 읽고 상태 변경 요청을 보낸다. 원문에는 REST 형태의 endpoint와 fetch, PUT 사례가 나오지만, URL·HTTP method는 원문 프로젝트에 맞춘 예시다.[^149204207]

```text
GET /api/tasks       목록 읽기
GET /api/tasks/:id   단건 읽기
PUT /api/tasks/:id   작업 갱신
```

API 경계에서 요청을 검증하고, 유효한 도메인 입력을 서비스에 넘긴다. 파일 시스템 오류와 잘못된 입력을 사용자에게 구분해 반환한다.

## 5. 작은 단위로 구현하는 순서

1. 작업 데이터 타입과 상태 규칙 작성
2. Markdown 한 파일 파싱·직렬화 테스트
3. 디렉터리 저장소 구현
4. `create`, `list`, `view`, `update` 서비스 작성
5. CLI 명령에서 서비스를 호출
6. 웹 화면은 같은 API를 사용
7. 파일 충돌과 손상된 frontmatter 처리

이 순서에서는 UI보다 데이터 계약을 먼저 검증한다. CLI와 웹 화면에서 같은 작업이 다르게 보이는 오류도 줄일 수 있다.

## 6. CI/CD는 애플리케이션 기능과 별도 관심사다

149204207 원문에는 CI, 연속 전달, 연속 배포의 설명과 도구 사례가 덧붙어 있다. 이는 작업 관리기의 구체 데이터 모델과는 별개의 보충 주제다.[^149204207] CI는 변경을 자동 빌드·테스트하는 흐름이고, 배포 자동화는 승인 정책에 따라 배포 단계를 수행한다. 모든 프로젝트가 자동 운영 배포를 선택해야 하는 것은 아니다.

## 확인 문제와 답

1. CLI와 웹 UI가 공유해야 할 핵심은? — 작업 규칙을 담은 서비스/도메인 계층과 저장 계약.
2. 설명 본문까지 YAML에 넣지 않고 Markdown을 섞으면 어떤 이점이 있는가? — 제목·상태 등은 구조적으로 검사하면서 긴 글은 Markdown으로 편하게 편집할 수 있다.
3. 파싱과 파일 읽기를 한 함수에 몽땅 넣으면 어떤 불편이 생기는가? — 파일 저장 없이 파서만 테스트하기 어렵고 저장 방식 교체도 복잡해진다.

## 출처와 범위

- [149204207 — Backlog CLI·웹 서버·CI/CD 설명](https://lvynote.blog.csdn.net/article/details/149204207)
- [149207878 — Git 통합·작업 데이터·Markdown 처리](https://lvynote.blog.csdn.net/article/details/149207878)

두 원문 모두 CSDN의 CC BY-SA 4.0 표시를 확인했다. 설명과 코드 예시는 한국어로 재구성했으며 작업 상태와 endpoint 예시는 학습 목적의 새 예다. 원문의 포트·구현 이름은 버전별로 달라질 수 있다.

[^149204207]: [원문 149204207](https://lvynote.blog.csdn.net/article/details/149204207)
[^149207878]: [원문 149207878](https://lvynote.blog.csdn.net/article/details/149207878)
