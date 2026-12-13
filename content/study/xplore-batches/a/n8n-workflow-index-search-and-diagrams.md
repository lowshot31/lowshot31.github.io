---
title: "n8n 워크플로 인덱서: JSON 분석부터 검색과 Mermaid 시각화까지"
description: n8n workflow JSON을 스캔하고 메타데이터를 SQLite에 저장한 뒤 REST·FTS5로 검색하고 Mermaid로 흐름을 보여주는 작은 카탈로그를 설계한다.
stage: n8n-workflow-catalog
order: 42
kind: 원문 기반 프로젝트 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, n8n, sqlite, fts5, rest-api, mermaid, indexing]
source_ids: [150934900, 150949378, 150949411]
coverage_status: complete
sources-read: [150934900, 150949378, 150949411]
---

# n8n 워크플로 인덱서: JSON 분석부터 검색과 Mermaid 시각화까지

n8n workflow 파일이 쌓이면 파일 이름만으로 원하는 자동화를 찾기 어렵다. 이 프로젝트 연재는 파일 검색과 메타데이터 추출에서 시작해 SQLite 저장, REST API, FTS5 전문 검색, Mermaid 흐름도까지 하나의 작은 카탈로그로 이어진다. 세 원문의 실제 본문을 모두 읽고 이 장으로 재구성했다.

**학습 목표**

- 디렉터리의 JSON workflow를 스캔하고 변경 파일만 다시 분석하는 구조를 설명한다.
- workflow 이름, trigger, node 수, integrations 등을 검색 가능한 레코드로 모델링한다.
- SQLite, REST API, FTS5, Mermaid 생성 과정의 연결점을 설계한다.
- 제시된 축약 예제를 검토해 SQL injection, 경로 탈출, 데이터 동기화 및 표시 오류를 발견한다.

**선행 지식:** Python/JavaScript 기초, JSON, SQL의 `SELECT`와 `INSERT`, HTTP GET 요청을 알고 있으면 좋다. SQLite와 FTS5, Mermaid는 절마다 핵심 개념을 설명한다.

> **범위:** CSDN 글은 학습용 프로젝트 구조와 축약 코드 조각을 설명한다. 여기에서 다루는 코드가 원 저장소의 전체 구현과 동일한지 검증하지 않았다. 원문 성능표와 API 스키마, n8n JSON 필드 호환성을 실행 검증한 결과로 취급하지 않는다.

## 1. 전체 파이프라인

세 글이 그리는 데이터 흐름은 아래와 같다. 인덱서가 파일을 찾아 JSON을 분석하고, 필요한 정보를 데이터베이스에 적재한다. 클라이언트는 REST API를 통해 검색·조회하고, 전문 검색과 Mermaid 생성기는 각각 검색과 이해를 돕는다. [150934900](https://lvynote.blog.csdn.net/article/details/150934900) [150949378](https://lvynote.blog.csdn.net/article/details/150949378) [150949411](https://lvynote.blog.csdn.net/article/details/150949411)

```mermaid
flowchart LR
  FS[n8n workflow JSON files] --> SCAN[scan + hash]
  SCAN --> ANALYZE[parse + metadata extraction]
  ANALYZE --> DB[(SQLite workflows)]
  DB --> API[REST API]
  DB --> FTS[(FTS5 index)]
  API --> CLIENT[search / detail client]
  DB --> DETAIL[workflow detail + raw JSON]
  DETAIL --> MERMAID[Mermaid generator]
  MERMAID --> VIEW[workflow diagram]
```

인덱스는 원본 workflow 파일 자체를 대체하지 않는다. 검색·요약에 필요한 정규화 metadata와 실제 상세 내용을 분리하고, 인덱싱 때 사용한 파일 경로/해시와 source of truth를 연결하는 것이 기본이다. [150934900](https://lvynote.blog.csdn.net/article/details/150934900) [150949378](https://lvynote.blog.csdn.net/article/details/150949378)

## 2. 파일을 스캔하고 workflow를 분석하기

### 2.1 스캔과 증분 변경 탐지

원문은 지정 디렉터리에서 `*.json`을 재귀적으로 찾고, 파일의 hash로 변경 여부를 판단해 이미 처리한 파일은 건너뛰는 indexing flow를 소개한다. 본문에 든 예시는 Python `Path.rglob("*.json")`, 바이트를 읽어 MD5를 계산하는 함수, 데이터베이스 레코드의 `file_hash`를 비교하는 구조다. [150934900](https://lvynote.blog.csdn.net/article/details/150934900)

```python
# 새로 구성한 교재용 예제: 예외 처리와 ignore 규칙은 실제 환경에 맞게 추가한다.
from pathlib import Path
import hashlib

def list_workflow_files(root: Path):
    return sorted(root.rglob("*.json"))

def content_hash(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()
```

이 예제는 원문이 제시한 흐름을 설명하기 위해 **교재에서 다시 작성했다**. 변경 탐지가 목적일 때 MD5가 항상 즉시 취약하다는 뜻은 아니지만, 새 설계는 충돌 저항성과 표준을 고려해 SHA-256 등으로 선택할 수 있다. Hash만으로 안정적인 식별자를 만들지 말고 파일 경로와 함께 저장한다. [150934900](https://lvynote.blog.csdn.net/article/details/150934900)

인덱싱 정책에서 함께 결정할 항목은 다음과 같다.

- `.json`이지만 실제 n8n workflow가 아닌 파일과 잘못된 JSON을 어떻게 분류할지
- 파일 이동/삭제가 원본 레코드 제거 또는 비활성 처리로 이어지는지
- 스캔 중 파일이 바뀌면 일관된 snapshot을 어떻게 확보할지
- 동일 파일명이 서로 다른 하위 폴더에 있을 때 충돌을 어떻게 막을지
- 분석 실패 후 재시도와 최종 보고를 어떤 단위로 남길지

### 2.2 파싱과 메타데이터 추출

원문은 workflow JSON의 `nodes`를 읽어 이름, node 수, trigger, integration 등을 파생시키는 분석 엔진을 설명한다. node type 안의 `webhook`, `schedule` 문자열을 찾아 trigger 유형을 추정하고, `awsrekognition`, `googlesheets` 같은 node type을 친숙한 서비스 이름으로 mapping하는 축약 예가 있다. [150934900](https://lvynote.blog.csdn.net/article/details/150934900)

```python
# 교육용 예시: 중첩 필드와 n8n 버전별 node schema까지 포괄하지 않는다.
def analyze_workflow(data, filename):
    nodes = data.get("nodes") or []
    types = [str(node.get("type", "")) for node in nodes]
    trigger_types = {
        "n8n-nodes-base.webhook": "webhook",
        "n8n-nodes-base.scheduleTrigger": "schedule",
        "n8n-nodes-base.manualTrigger": "manual",
    }
    triggers = sorted({trigger_types[kind] for kind in types if kind in trigger_types})

    return {
        "filename": filename,
        "name": data.get("name") or filename,
        "node_count": len(nodes),
        "trigger_type": triggers[0] if len(triggers) == 1 else "multiple" if triggers else "unknown",
        "node_types": sorted(set(types)),
    }

sample = {"nodes": [
    {"type": "n8n-nodes-base.scheduleTrigger"},
    {"type": "n8n-nodes-base.respondToWebhook"},
]}
assert analyze_workflow(sample, "scheduled-report.json")["trigger_type"] == "schedule"
```

원문은 trigger를 찾지 못하면 `manual`이라고 반환하는 예를 보이지만, 실제론 이 workflow가 수동 실행이라는 증거가 없을 수 있다. 알 수 없음과 수동 트리거를 구분하는 편이 낫다. trigger가 여러 개이거나 subworkflow·error trigger 같은 유형이 있어도 단일 문자열로 뭉개지지 않는 schema를 고려한다. [150934900](https://lvynote.blog.csdn.net/article/details/150934900)

또한 원문의 JSON 입력 예는 AWS Rekognition 노드 1개를 보여주면서 출력 예시에는 6개 node와 여러 integration이 적혀 있다. 튜토리얼의 입력과 결과가 일대일 실행으로 검증된 예제라고 받아들이지 않는다. [150934900](https://lvynote.blog.csdn.net/article/details/150934900)

## 3. SQLite 데이터 모델과 쓰기 경로

### 3.1 metadata와 원본 데이터

원문은 `workflows` 테이블에 파일 이름, 이름, trigger type, integrations, node count, file hash, 분석 시각을 기록하고 SQLite WAL과 SQL index를 사용하는 그림을 설명한다. JSON list 성격의 integrations는 JSON 문자열로 저장하는 예가 있다. [150949378](https://lvynote.blog.csdn.net/article/details/150949378)

```sql
-- 교재용 개념 schema. 원문 코드와 동일한 테이블 선언이 아니다.
CREATE TABLE workflows (
  id INTEGER PRIMARY KEY,
  relative_path TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  trigger_type TEXT,
  integrations_json TEXT NOT NULL DEFAULT '[]',
  node_count INTEGER NOT NULL DEFAULT 0,
  content_hash TEXT NOT NULL,
  analyzed_at TEXT NOT NULL,
  raw_workflow_json TEXT
);

CREATE INDEX idx_workflow_trigger ON workflows(trigger_type);
CREATE INDEX idx_workflow_node_count ON workflows(node_count);
```

원문 예에는 schema 컬럼 이름과 개수가 맞지 않는 부분이 있다. 테이블은 `id`, `filename`, `name`, `trigger_type`, `integrations`, `node_count`, `file_hash`, `analyzed_at` 등 8개 항목을 정의하지만, `INSERT OR REPLACE ... VALUES (...)` 예시는 column list 없이 8 placeholder를 사용하면서 values 배열은 7개 값만 보여준다. 새 데이터베이스로 실행하면 정합성을 확인해야 할 오류다. 컬럼명을 명시하고 schema migration에서 검증한다. [150949378](https://lvynote.blog.csdn.net/article/details/150949378)

또한 SQLite의 `INSERT OR REPLACE`는 단순 UPDATE와 동작이 같지 않다. 충돌 행을 지우고 다시 넣는 결과를 만들 수 있어 row ID, foreign key, trigger와 감사기록에 영향을 준다. 원래 행을 보존하며 수정하려면 버전 호환을 확인한 `INSERT ... ON CONFLICT (...) DO UPDATE` 같은 명시적 upsert를 검토한다. [150949378](https://lvynote.blog.csdn.net/article/details/150949378)

### 3.2 파라미터 바인딩과 연결 수명

원문 검색 예제는 trigger type과 최소 node 수 조건을 parameterized query로 만들고, 필요한 결과는 batch transaction으로 쓰는 방법을 소개한다. WAL은 읽기와 쓰기의 동시성 요구가 있는 local database에서 검토할 수 있는 옵션이지만, 연결을 닫고 transaction 경계와 busy timeout을 관리해야 한다. [150949378](https://lvynote.blog.csdn.net/article/details/150949378)

```python
# 새로 구성한 개념 예시: db connection과 row schema는 호출자가 정의한다.
def search_workflows(conn, trigger_type=None, minimum_nodes=None):
    where, params = [], []
    if trigger_type is not None:
        where.append("trigger_type = ?")
        params.append(trigger_type)
    if minimum_nodes is not None:
        where.append("node_count >= ?")
        params.append(minimum_nodes)

    sql = "SELECT relative_path, name, trigger_type, node_count FROM workflows"
    if where:
        sql += " WHERE " + " AND ".join(where)
    return conn.execute(sql, params).fetchall()
```

원문은 `min_nodes`를 `if min_nodes:`로 검사하는 코드라 값 `0`을 넘기면 필터가 빠질 수 있다. “값이 없나?”와 “값이 0인가?”는 다르므로 `is not None`처럼 의도를 나타내는 조건을 쓴다. [150949378](https://lvynote.blog.csdn.net/article/details/150949378)

원문의 `@lru_cache` 예제는 전역 connection으로 조회한 레코드를 캐시한다. 인덱스가 갱신된 뒤에도 캐시가 오래된 결과를 줄 수 있고 connection 수명·스레드 안전성과 연결된다. 캐시는 무효화 시점, key, 크기, 프로세스 간 공유 범위를 설계한 뒤 도입한다. [150949378](https://lvynote.blog.csdn.net/article/details/150949378)

## 4. REST API: 클라이언트용 계약

원문은 Express 기반으로 `/api/stats`, `/api/workflows`, `/api/workflows/:file` 및 다운로드 endpoint를 구상한다. 검색은 q/trigger/page/size를 받고 pagination 정보와 결과를 반환하며, 요청 검증·응답 압축·IP 단위 rate limit·ETag/Cache-Control을 개선 항목으로 제시한다. [150949378](https://lvynote.blog.csdn.net/article/details/150949378)

```json
{
  "data": [{"relative_path":"support/notify.json","name":"Support notify"}],
  "pagination": {"page":1,"pageSize":20,"total":1}
}
```

이 응답은 **교재가 만든 예**다. 공개 API는 페이지 범위, 최대 page size, q의 길이, trigger 값, 허용 정렬 필드를 검증한다. SQL parameter는 값에 쓰고, 컬럼명·정렬 방향은 allowlist를 써야 한다. 검색어·결과·정렬의 의미는 문서화하고 error response를 일관된 형태로 반환한다. [150949378](https://lvynote.blog.csdn.net/article/details/150949378)

### 원문 다운로드 예제의 보안 위험

원문은 `path.join('workflows', req.params.file)`로 요청 파일을 찾아 존재하면 `res.download()` 하는 예를 든다. URL 인코딩과 운영체제 경로 표기 차이를 포함한 입력이 의도한 저장소 밖을 가리키지 않는지 별도로 막지 않으면 path traversal 위험이 있다. 원래 workflow 파일을 ID로 조회하고, 정규화 후 기준 디렉터리 아래인지 확인하거나 경로를 완전히 숨긴 저장 ID로만 접근하게 한다. `existsSync` 다음 `download` 전 파일 변경/심볼릭 링크가 끼어드는 경우도 고려한다. [150949378](https://lvynote.blog.csdn.net/article/details/150949378)

검색에 노출할 메타데이터와 내려받기용 내용을 정한다. 공개 사본에서는 인증 헤더, 내부 주소·식별자, 실제 고객 입력과 샘플 출력을 제거한다. 원본 신청은 사용자에게 해당 워크플로의 열람 권한이 있는지 확인한다.

본문의 middleware 예시는 `page`가 숫자인지만 확인한다. 정수인지, 양수인지, 허용 상한 안인지, `size`가 지나치게 크지 않은지는 추가 검증해야 한다. [150949378](https://lvynote.blog.csdn.net/article/details/150949378)

## 5. FTS5로 검색 경험 개선하기

원문은 SQLite FTS5 virtual table에 workflow 이름, 설명, integration, tags를 인덱싱하고 prefix query(`term*`), 여러 단어 결합, BM25 관련도 순위와 main table 변경 시 trigger 동기화를 사용하는 구성을 설명한다. `filename`을 `UNINDEXED`로 두고 `content='workflows'`, `content_rowid='id'`로 external-content table을 참조하는 예도 있다. [150949411](https://lvynote.blog.csdn.net/article/details/150949411)

```sql
-- 3.1절에서 만든 workflows 테이블에서 검색할 열만 고른다.
CREATE VIRTUAL TABLE workflows_fts USING fts5(
  name, integrations_json,
  content='workflows', content_rowid='id'
);

INSERT INTO workflows_fts(workflows_fts) VALUES ('rebuild');
```

`rebuild`는 현재 `workflows` 행에서 초기 색인을 채운다. 이후 원본을 수정할 때는 같은 트랜잭션의 트리거로 FTS 색인도 갱신할 수 있다. 추가는 새 값을 넣고, 삭제는 이전 값으로 FTS5의 `delete` 명령을 보낸다. 수정은 이전 값 삭제 후 새 값 추가를 한 트리거에서 수행한다. 설명이나 태그를 검색하려면 원본에도 같은 이름의 열을 먼저 정의해야 한다. [SQLite FTS5 공식 문서 · 외부 콘텐츠 테이블](https://www.sqlite.org/fts5.html#external_content_and_contentless_tables)

### FTS 검색어와 SQL 입력 구분

원문 Python 예는 공백 단위로 query를 나누어 각 term 뒤에 `*`를 붙여 `AND`로 묶는다. 그러나 FTS5에는 따옴표·연산자·괄호 등 query grammar가 있다. 원문 Express 예처럼 이렇게 만든 query를 문자열 보간으로 SQL 안에 삽입하는 방식은 SQL injection 위험이 있다. SQL의 `MATCH` 값은 parameter binding으로 전달하고, 사용자가 입력한 검색어를 FTS 문법에서 어떻게 literal로 해석할지 별도 escaping/토큰화 정책으로 정한다. SQL 바인딩만으로 FTS 문법 의미까지 제한되는 것은 아니다. [150949411](https://lvynote.blog.csdn.net/article/details/150949411)

```js
// 개념만 나타내는 안전 경계: SQL 값은 bind parameter로 전달.
const rows = await db.all(
  `SELECT w.id, w.name
   FROM workflows AS w
   JOIN workflows_fts AS f ON f.rowid = w.id
   WHERE workflows_fts MATCH ?
   ORDER BY rank
   LIMIT ? OFFSET ?`,
  [compiledFtsQuery, pageSize, offset]
);
```

이 API는 교재가 새로 쓴 의사 코드다. `compiledFtsQuery` 생성, 페이지 검증, SQLite driver의 parameter 표기는 실제 선택 라이브러리에 맞게 구현한다. 원문은 `LIKE`와 FTS5의 속도 비교표를 보여주지만 데이터·하드웨어·쿼리 구성·측정 방법이 제시되지 않는다. 이를 일반 성능 보장치로 인용하지 말고 실제 워크플로 자료로 benchmark한다. [150949411](https://lvynote.blog.csdn.net/article/details/150949411)

## 6. workflow JSON을 Mermaid 텍스트로 바꾸기

원문은 workflow 상세 endpoint가 `nodes`와 `connections`를 읽고 `graph TD` 텍스트를 생성하며 node 이름을 ID로 정규화하는 예를 보여준다. Main connection의 source node와 target node 사이에 화살표를 써서 편집기 밖에서도 흐름을 살펴보려는 기능이다. [150949411](https://lvynote.blog.csdn.net/article/details/150949411)

```text
graph TD
  Webhook_Trigger["Webhook Trigger"]
  Extract_Data["Extract Data"]
  Webhook_Trigger --> Extract_Data
```

### 식별자와 레이블은 다른 규칙으로 인코딩

원문은 비영문자/숫자/underscore를 `_`로 바꾸는 `sanitizeNodeId(name)` 예를 제시한다. 두 이름이 모두 `A-B`, `A B`와 같이 같은 sanitized ID를 만들 수 있고, 이름이 모두 구두점이면 빈 식별자가 나올 수도 있다. 원문은 label에 들어가는 따옴표·줄바꿈·Mermaid 문법도 별도로 escape하는 절차를 설명하지 않는다. 안전한 다이어그램 생성은 stable unique ID(예: node position/id 기반)와 escaped label을 분리해야 한다. [150949411](https://lvynote.blog.csdn.net/article/details/150949411)

또한 제시된 converter는 `outputs.main` 연결만 순회한다. n8n workflow의 분기·다른 output type·조건별 라벨·주석 정보를 모두 나타내는 일반적인 변환기로 볼 수 없다. 연결 구조를 재귀/반복 탐색하고, 지원하지 않는 connection 유형을 생략할지 오류로 알릴지 명시한다. 사용자가 제공한 workflow name을 Mermaid 문법으로 직접 조합할 때 XSS/markup 주입 안전성도 렌더러의 보안 옵션과 함께 확인한다. [150949411](https://lvynote.blog.csdn.net/article/details/150949411)

## 7. 통합 구현을 위한 읽기 순서

이미 파일로 수집된 workflow 하나를 가지고 단계적으로 연습한다.

1. **Schema 확인:** 실제 workflow JSON의 `nodes`, `connections`, name, credential reference에서 검색에 쓸 수 있는 필드를 찾는다.
2. **분석 함수 작성:** 잘못된 파일도 전체 batch를 중단하지 않게 오류를 구조화한다. trigger, integrations, node count 결과를 입력과 대조한다.
3. **DB 적재:** schema를 만들고 파일 hash를 저장한다. 파라미터 바인딩과 명시적 upsert를 사용한다.
4. **검색 API:** page/size/q/trigger를 검증하고, SQL parameter와 allowlist 정렬 규칙을 쓴다.
5. **FTS 동기화:** 기존 자료 초기화·rebuild, insert/update/delete, 특수문자와 빈 query를 검사한다.
6. **다이어그램:** stable node ID와 escaped label을 만들고 분기/조건 edge를 표현한다.
7. **운영 점검:** 잘못된 JSON, 삭제된 파일, DB 잠금, 지나치게 큰 검색 결과, 의도치 않은 다운로드 경로를 확인한다.

## 연습 문제

1. 같은 `notify.json` 파일명이 두 하위 폴더에 있다. 데이터베이스 식별자를 무엇으로 만들지 제안하라.
2. trigger 문자열이 없으면 무조건 `manual`이라고 해도 되는가? 어떤 데이터가 더 필요할 수 있는가?
3. FTS5 external-content table을 이미 파일 10,000개가 등록된 뒤 만들었다. 과거 행도 검색되려면 무엇을 고려해야 하는가?
4. 검색 endpoint에서 `MATCH '${query}'`처럼 SQL 문자열을 합치는 것이 위험한 이유와 해결책을 제시하라.
5. `A-B`와 `A B`를 똑같이 `_` 치환해 Mermaid ID로 만들면 어떤 문제가 있는가?
6. workflow 다운로드 route가 URL의 파일명을 그대로 `path.join`한다. 무엇을 검증해야 하는가?

### 해설

1. root 기준 상대 경로 또는 별도 workflow row ID를 사용하고 filename은 표시용으로 둔다. 같은 basename만으로 유일성을 보장할 수 없다. [150934900](https://lvynote.blog.csdn.net/article/details/150934900) [150949378](https://lvynote.blog.csdn.net/article/details/150949378)
2. 아니다. trigger schema를 읽지 못했거나 알려지지 않은 trigger일 수도 있다. “unknown”을 별도 값으로 두고 parser 지원 범위를 기록한다. [150934900](https://lvynote.blog.csdn.net/article/details/150934900)
3. 원본 열과 FTS 열의 이름을 맞춘 뒤 `rebuild`로 기존 행을 색인한다. 트리거는 설치 후 발생한 변경을 반영한다. [SQLite FTS5 공식 문서 · 외부 콘텐츠 테이블](https://www.sqlite.org/fts5.html#external_content_and_contentless_tables)
4. 사용자 query가 SQL syntax에 섞여 injection될 수 있다. MATCH 값을 parameter로 바인딩하고 FTS query language의 허용 범위도 별도 제한한다. [150949411](https://lvynote.blog.csdn.net/article/details/150949411)
5. 서로 다른 workflow node가 동일 ID가 되어 edge가 엉뚱한 노드로 연결되거나 중복 선언이 생긴다. stable unique ID와 별도 label escaping을 써야 한다. [150949411](https://lvynote.blog.csdn.net/article/details/150949411)
6. 정규화한 절대경로가 허용된 storage root 안에 있는지, 심볼릭 링크가 경계를 벗어나지 않는지, 사용자가 파일명 대신 권한이 확인된 row ID를 요청하는지 검증한다. [150949378](https://lvynote.blog.csdn.net/article/details/150949378)

## 용어집

| 용어 | 뜻 |
| --- | --- |
| Workflow | n8n에서 node와 연결로 구성되는 자동화 작업 정의 |
| Indexing | 원본 workflow 파일을 찾아 metadata를 검색 가능한 형태로 추출/저장하는 작업 |
| 증분 업데이트 | 변경 hash를 이용해 새/변경 파일만 다시 처리하는 전략 |
| Integration | workflow에서 연동하는 외부 서비스 또는 node 유형의 분류 |
| SQLite WAL | write-ahead log. SQLite가 변경을 기록하고 읽기/쓰기 동시성에 활용할 수 있는 journal mode |
| Upsert | key가 있으면 갱신하고 없으면 삽입하는 작업 |
| Parameter binding | SQL 값과 SQL 문법을 분리해 driver가 값을 안전하게 전달하도록 하는 방식 |
| FTS5 | SQLite의 full-text search virtual table module |
| External-content FTS | 실제 원본 본문은 별도 content table에 두고 FTS index가 해당 행을 참조하는 구성 |
| BM25 | 텍스트 검색 결과의 관련도 점수를 계산할 때 흔히 쓰는 ranking 함수 |
| Mermaid | 텍스트 문법으로 flowchart 등의 다이어그램을 표현하는 포맷/렌더링 생태계 |
| Path traversal | 사용자 입력 경로를 조작해 허용 디렉터리 밖의 파일을 접근하는 취약점 유형 |

## 원문 출처, 저작권 및 검토 범위

아래 세 CSDN 글의 **전체 본문을 Chrome에서 직접 읽었다.** 본문은 각각 workflow index/analyzer, SQLite/REST, FTS5/Mermaid 내용을 연재 형태로 포함한다. 이 장은 설명과 예시를 한국어 학습 구조로 재작성하고 보안·데이터 일관성 리뷰를 덧붙였다. CSDN 페이지의 라이선스 표시를 본문 확인 범위에서 판독하지 못했으므로 원문 저작권 조건을 별도로 확인해야 한다. 원문을 장문 복사하지 않았고, 교재 코드·실습·문항은 새로 작성했다.

- [CSDN 원문 150934900 — 워크플로 인덱싱/분석](https://lvynote.blog.csdn.net/article/details/150934900)
- [CSDN 원문 150949378 — SQLite 데이터 관리/REST API](https://lvynote.blog.csdn.net/article/details/150949378)
- [CSDN 원문 150949411 — FTS5/ Mermaid 흐름도](https://lvynote.blog.csdn.net/article/details/150949411)
