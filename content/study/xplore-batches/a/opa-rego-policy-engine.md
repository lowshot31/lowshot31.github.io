---
title: "OPA와 Rego 정책 엔진: 작성·검증·배포·평가의 흐름"
description: Rego 정책이 AST와 컴파일 과정을 거쳐 OPA runtime에서 데이터와 함께 평가되는 구조를 bundle·storage·plugin·builtin까지 이어 공부한다.
stage: opa-rego-architecture
order: 34
kind: 원문 기반 시스템 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, opa, rego, policy-as-code, authorization, wasm]
source_ids: [153821618, 153821798, 153821882, 153822008, 153822073, 153834522, 153834724, 153834917]
coverage_status: complete
sources-read: [153821618, 153821798, 153821882, 153822008, 153822073, 153834522, 153834724, 153834917]
---

# OPA와 Rego 정책 엔진: 작성·검증·배포·평가의 흐름

## 학습 목표

Open Policy Agent(OPA)는 애플리케이션 코드에서 권한 규칙을 분리해 정책으로 작성하고, 입력과 정책 데이터를 평가해 결정을 제공하는 엔진이다. 이 장에서는 사람이 작성한 Rego가 파싱되고 검사된 뒤 runtime에서 입력 및 data와 결합되는 과정을 본다. 정책 번들 배포, storage, builtins, plugin과 정규식 최적화가 각 단계에 어떤 역할을 하는지도 연결한다.

**선행 지식:** JSON, 간단한 논리식, HTTP API와 서비스의 접근 제어 개념. Go 코드를 몰라도 주요 흐름을 따라갈 수 있다.

## 1. 정책을 애플리케이션 코드에서 분리한다

애플리케이션이 매 요청마다 “이 사용자가 이 리소스에 접근해도 되는가?”를 판단해야 한다고 하자. OPA를 사용할 때 앱은 필요한 입력을 policy engine에 보내고, 엔진은 Rego 규칙과 데이터로부터 결정을 계산한다. 원문은 OPA를 정책 엔진, Rego를 정책 언어로 소개하고 허용/거부 판정을 예로 든다. [153821618](https://lvynote.blog.csdn.net/article/details/153821618), [153822008](https://lvynote.blog.csdn.net/article/details/153822008)

```mermaid
flowchart LR
  APP[애플리케이션] -->|input: user / action / resource| RT[OPA runtime]
  REG[Rego policy] --> PARSE[파싱·AST]
  DATA[정책 데이터] --> STORE[저장소 / data]
  PARSE --> COMP[정책 검사·컴파일]
  COMP --> RT
  STORE --> RT
  RT -->|decision: allow / deny / 이유| APP
  BUNDLE[정책 bundle] -. 정책·데이터 배포 .-> STORE
  PLUG[plugins: bundle, logs, status 등] -. 구성·동기화 .-> RT
```

OPA는 정책을 평가하지만, 최종 결정을 서비스에 강제하는 집행 지점(enforcement point)은 애플리케이션이나 proxy 등 별도 계층일 수 있다. 따라서 “OPA가 deny를 반환했다”와 “요청이 확실히 차단됐다”는 다른 검증 항목이다. (교육용 아키텍처 보충)

## 2. Rego는 규칙을 선언하고 AST는 구조를 표현한다

원문은 Rego 규칙이 텍스트로 작성되면 parser가 이를 모듈·package·rule·body·expression 등의 구조로 표현한다고 설명한다. 그 구조화된 표현이 AST(추상 구문 트리)다. AST는 “문자열이 어디에 있는가”만 저장하는 것이 아니라 문법 요소와 관계를 프로그램이 탐색할 수 있게 나타낸다. [153821618](https://lvynote.blog.csdn.net/article/details/153821618)

원문의 접근 제어 예제는 `input`에서 경로와 사용자 역할을 확인해 allow 결정을 내리는 규칙을 보여준다. 핵심을 의사 코드로 줄이면 다음과 같다.

```text
allow = true if
  요청 경로가 관리자 영역이고
  요청 사용자의 역할에 admin이 포함되어 있다
그 외에는 기본적으로 거부한다
```

원문은 Rego `allow { ... }` 형태의 짧은 예를 든다. Rego의 문법은 언어 버전 설정에 따라 달라질 수 있으므로 실제 정책 파일에는 사용하는 OPA 버전의 문법을 적용하고 parser/type check로 확인한다. 이를 현재 모든 버전에서 바로 실행 가능한 코드로 복사하지 않는다. [153821618](https://lvynote.blog.csdn.net/article/details/153821618)

## 3. 검사와 컴파일은 잘못된 정책을 배포 전에 찾는다

AST가 만들어졌다고 정책이 곧바로 안전하거나 효율적이라는 뜻은 아니다. 원문은 컴파일 단계가 미정의 변수나 타입 문제를 찾고, 정책 내부 표현을 최적화하거나 경우에 따라 Wasm 같은 목표 형식으로 준비할 수 있다고 설명한다. `opa check`와 `opa build`를 개발자가 접할 수 있는 명령으로 든다. [153821882](https://lvynote.blog.csdn.net/article/details/153821882)

```bash
# 원문이 소개한 개념상 흐름; 실제 옵션/문법은 OPA 버전 확인
opa check policies/
opa build policies/ -o bundle.tar.gz
```

문법 검사, 타입/참조 검사와 runtime 테스트는 서로 보완한다. 컴파일이 성공해도 요구 정책이 맞다는 증거는 아니다. 예를 들어 “관리자만 접근 가능” 정책이 문법상 유효하더라도 잘못된 input path를 검사하면 의도치 않게 전부 허용 또는 거부할 수 있다. 승인/거부와 경계 사례를 각각 테스트한다. [153821882](https://lvynote.blog.csdn.net/article/details/153821882)

## 4. Bundle은 정책과 데이터를 한 단위로 전달한다

원문은 정책 bundle을 Rego 정책·데이터·manifest 같은 메타데이터를 함께 배포하는 패키지로 설명한다. `opa build`로 만들고, OPA가 local bundle이나 서비스에서 받은 bundle을 로드하는 흐름을 소개한다. 서명 정보는 신뢰 가능한 배포를 돕는 구성 요소로 제시된다. [153821798](https://lvynote.blog.csdn.net/article/details/153821798)

```text
policy source + data + manifest/metadata
        ↓ build / sign
versioned bundle
        ↓ controlled distribution
OPA instances load and evaluate
```

정책 코드와 함께 결정 데이터를 배포하면 동일한 릴리스 단위로 정책을 롤백/비교하기 쉬워질 수 있다. 반대로 서명 검증이나 bundle 버전 추적을 생략하면 정책 공급망이 위험해질 수 있다. 서명은 bundle이 승인된 키로 만들어졌는지 검증하는 경계이지 정책의 논리적 정확성을 증명하지는 않는다. [153821798](https://lvynote.blog.csdn.net/article/details/153821798)

## 5. Runtime은 input·정책·data를 평가해 응답한다

`opa run` 예제에서 원문은 개발용 REPL에서 `data.authz.allow`를 query하거나 server mode에서 HTTP API로 평가 결과를 받는 흐름을 보여준다. runtime은 정책과 data를 로드하고, query를 실행하며, 결과를 돌려주는 역할을 한다. [153822008](https://lvynote.blog.csdn.net/article/details/153822008)

```text
input = {user: "alice", path: ["admin"]}
data.users.alice.role = "admin"
query = data.authz.allow
→ result = true 또는 false
```

이 예는 교육용으로 단순화했다. 실제 서비스는 OPA API endpoint, 인증/네트워크 경계, decision log와 오류 정책을 구체적으로 정해야 한다. “값이 없음”, “정책 평가 실패”, “명시적 deny”를 서로 다른 결과로 처리해야 할 수도 있다. 원문은 OPA의 REPL 및 HTTP 서비스 모드를 소개한다. [153822008](https://lvynote.blog.csdn.net/article/details/153822008)

## 6. Storage와 입력 data를 혼동하지 않는다

Rego에서 `data.users.alice.role`처럼 참조하는 것은 정책 평가에 사용할 data의 경로를 보여준다. 원문은 OPA storage를 정책 데이터, 트리 경로, 읽기/쓰기, transaction과 연결해 설명하고 `storage.Store` 형태의 인터페이스를 예로 든다. [153822073](https://lvynote.blog.csdn.net/article/details/153822073)

그러나 원문의 예시 중 `disk.Store`가 일반 OPA의 기본 제공 persistent backend인 것처럼 쓰인 부분은 구현에서 확인되지 않은 서술이다. OPA의 storage 인터페이스와 번들/플러그인, 외부 데이터 공급 방식을 구분해야 한다. 원문에 등장하는 타입과 constructor는 저장소 버전에서 실제 정의를 확인하기 전까지 그대로 사용할 API로 간주하지 않는다. [153822073](https://lvynote.blog.csdn.net/article/details/153822073)

실무에서 “정책 data”가 어디서 왔는지 기록한다: JSON 파일, bundle, API 업데이트 또는 별도 plugin 등 공급 경로에 따라 신선도·일관성·오류 처리 기준이 달라진다. 이 문단은 운영 설계 체크 포인트다.

## 7. Builtins는 Rego 표현의 계산 기능을 보충한다

원문은 문자열 처리, 정규식, 수학, JSON, 암호/시간 관련 동작 같은 builtin 기능을 소개한다. Rego 정책이 모든 알고리즘을 직접 구현하는 대신 준비된 함수를 호출하게 할 수 있다는 것이 목적이다. [153834522](https://lvynote.blog.csdn.net/article/details/153834522)

원문은 `regex.match`와 문자열 길이 예제를 제시하지만, 함수명·argument type·등록 위치는 OPA/Rego 버전에 따라 정확히 확인해야 한다. 특히 같은 기능이 있어 보여도 이름이 다르거나 Wasm target에서 지원 여부가 다를 수 있다. 원문의 `string.length` 예를 최신 API로 단정하지 말고 현재 builtin reference와 capabilities를 검증한다. [153834522](https://lvynote.blog.csdn.net/article/details/153834522)

## 8. Plugin manager는 정책 바깥의 운영 연결을 담당한다

원문은 OPA plugin manager가 bundle 업데이트, decision log 전송, 상태 보고, discovery/config 같은 외부 기능의 생명주기와 설정을 묶는다고 설명한다. plugin은 policy evaluation 자체의 규칙과 구별되는 운영 통합 계층으로 보면 된다. [153834724](https://lvynote.blog.csdn.net/article/details/153834724)

원문 YAML은 bundle service와 logs 설정 예를 보여준다. 필드와 polling option은 구체적인 OPA 버전에 따라 달라질 수 있다. config schema 검증을 통과시키고, bundle pull 실패·로그 목적지 장애·credential 만료를 별도로 점검한다. 모든 plugin이 항상 같은 방식으로 등록/시작/재설정된다고 단정하지 않는다. [153834724](https://lvynote.blog.csdn.net/article/details/153834724)

## 9. DFA와 정규식: 구현 세부와 공개 동작을 나누기

원문은 정규식이 문자 입력을 상태 간 전이로 처리하는 DFA와 연결된다고 설명하고, re2의 DFA 구현 세부를 소개한다. 여기서 학습자가 기억할 핵심은 정규식 syntax, worst-case 성능과 backtracking 여부가 엔진 선택과 연관될 수 있다는 점이다. [153834917](https://lvynote.blog.csdn.net/article/details/153834917)

다만 원문은 OPA가 Google의 C++ RE2 구현을 직접 사용하고 내부에 특정 C++ 구조체를 가진다고 서술한다. OPA의 공개 API/실제 코드가 해당 C++ 구조체를 직접 포함한다고 여기서 검증하지 않았다. Go runtime, Wasm target, RE2-compatible semantics 등 서로 다른 계층을 뭉뚱그리지 말고, 정책 사용자에게 보이는 정규식 기능과 실제 backend 구현을 별도로 확인한다. [153834917](https://lvynote.blog.csdn.net/article/details/153834917)

## 10. 정책 작성·배포 연습

### 과제

“팀 구성원은 자신이 소유한 문서를 읽을 수 있고, admin은 모든 문서를 읽을 수 있다. 그 외에는 거부한다”라는 규칙을 설계한다.

입력 예:

```json
{
  "user": "minji",
  "action": "read",
  "resource": "doc-17"
}
```

데이터 예:

```json
{
  "users": {
    "minji": {"role": "member"},
    "owner_by_doc": {"doc-17": "minji"}
  }
}
```

이 JSON 예시와 문제는 이 노트에서 새로 만든 교육 자료다. 사용 중인 Rego version의 문법으로 규칙을 구현하고, 다음 cases를 실행한다.

| 사용자/문서/행동 | 기대 결과 |
| --- | --- |
| admin, 다른 사람의 문서, read | allow |
| 소유자, 본인 문서, read | allow |
| member, 다른 사람 문서, read | deny |
| 소유자, 본인 문서, delete | 기본 정책에 따라 deny |
| 역할 필드가 누락됨 | 명시한 fail-closed 동작 확인 |

테스트 후 `opa check`, policy query, bundle build/load, service endpoint에서 같은 결과가 나오는지 비교한다. runtime 평가 결과를 앱이 실제 보호 지점에서 집행하는지도 확인한다. (교육용 검증 계획)

### 확인 문제와 답안

1. AST와 Rego 원문 텍스트는 어떤 점에서 다른가?
   - Rego는 사람이 작성하는 source이고, AST는 parser가 규칙/식/term 등의 관계를 구조화해 나타낸 표현이다. [153821618]
2. bundle의 서명은 정책의 허용 조건이 올바르다는 것을 보증하는가?
   - 아니며, 승인된 출처/무결성 확인을 돕는다. 논리 오류는 테스트와 리뷰로 찾아야 한다. [153821798]
3. `opa check` 통과와 runtime 결과 검증은 같은가?
   - 다르다. 정적 검사 통과는 정책이 요구사항을 충족하는지 보장하지 않는다. [153821882]
4. builtin/plugin의 책임 차이는?
   - builtin은 정책 평가 표현식에서 호출하는 연산 기능이고 plugin은 bundle·로그·상태 등 runtime 운영과 외부 시스템 연결을 관리하는 구성요소로 설명된다. [153834522], [153834724]
5. OPA가 `deny`를 반환하면 요청은 반드시 차단되는가?
   - 아니다. 앱이나 proxy 같은 집행 계층이 결과를 적용하는지 확인해야 한다. (교육용 보충)

## 용어집

| 용어 | 뜻 |
| --- | --- |
| OPA | 정책을 별도 정의·평가해 결정 데이터를 제공하는 엔진 |
| Rego | OPA 정책을 작성하는 선언적 규칙 언어 |
| AST | 소스 코드의 구조와 관계를 나타내는 추상 구문 트리 |
| input | 현재 policy 평가에 전달한 요청별 입력값 |
| data | 정책에서 참조하는 데이터 문맥 |
| bundle | 정책·데이터와 관련 metadata를 배포하는 패키지 |
| compiler | 정책을 검사/분석하고 실행에 맞게 준비하는 단계 |
| runtime | 정책과 data를 로드하고 실제 query를 평가하는 실행 계층 |
| builtin | Rego에서 호출할 수 있게 제공되는 내장 연산 |
| plugin | bundle·log·status 같은 OPA 운영 기능과 외부 서비스를 연결하는 구성요소 |
| decision log | 평가 결정과 관련 정보를 추적하기 위해 내보내는 로그 |
| DFA | 입력 기호마다 다음 상태가 정해지는 유한 상태 기계 |

## 원문 출처와 저작권

여덟 편의 CSDN 본문을 Chrome 렌더링 화면에서 전체 읽어 교재형 흐름으로 재구성했다. 원문 코드/API의 현행 버전 적합성, 특정 storage backend, C++ RE2 내부 주장과 성능을 교차 검증하지 않았으며 의심 지점은 본문에서 명확히 분리했다.

| ID | 읽은 범위 | URL |
| --- | --- | --- |
| 153821618 | Rego와 AST | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153821618) |
| 153821798 | 정책 bundle 및 배포 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153821798) |
| 153821882 | policy compiler와 `check/build` 흐름 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153821882) |
| 153822008 | `opa run`, REPL 및 HTTP service runtime | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153822008) |
| 153822073 | storage interface와 data 경로 예 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153822073) |
| 153834522 | Rego builtins | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153834522) |
| 153834724 | plugin manager와 운영 연결 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153834724) |
| 153834917 | DFA/정규식 관련 설명 | [CSDN 원문](https://lvynote.blog.csdn.net/article/details/153834917) |

각 원문은 **CC BY-SA 4.0**을 표시한다. 재사용 시 저자·출처·라이선스 및 변경 사실을 표시하고 동일조건변경허락 조건을 확인한다. 이 노트는 원문을 길게 전재하지 않고 한국어 해설과 비평, 별도의 예제·연습을 더했다.
