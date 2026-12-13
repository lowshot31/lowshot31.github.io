---
title: "MCP 구조와 서버 탐색: client, tools/resources, JSON-RPC, 안전성"
description: awesome-mcp-servers 원문을 읽고 MCP 역할·능력·분류를 정리한 뒤 공식 사양의 JSON-RPC 구조와 대조한다.
stage: mcp-architecture
order: 45
kind: 원문 및 공식 사양 대조 교재
publish: true
cssclasses: [blog-reader]
tags: [x-plore, study, mcp, json-rpc, tools, resources, security, ai-agents]
source_ids: [148932600, 148947097]
coverage_status: complete
sources-read: [148932600, 148947097]
---

# MCP 구조와 서버 탐색: client, tools/resources, JSON-RPC, 안전성

MCP(Model Context Protocol)는 LLM application과 외부 도구·데이터를 연결하는 공개 프로토콜이다. 두 CSDN 글은 awesome-mcp-servers 목록을 소개하면서 client, server, tool/resource, protocol, category를 설명한다. 두 본문을 모두 읽고, 요청 메시지 예가 표준 프로토콜과 다르다는 점을 2026-07-28 공식 사양과 대조했다.

**학습 목표**

- MCP host, client, server의 책임을 구분한다.
- tool과 resource를 서로 다른 server feature로 설명한다.
- 원문의 단순 JSON 예와 MCP JSON-RPC method/schema를 구분한다.
- 서버 카탈로그 분류를 실제 선택 기준과 보안 검토로 확장한다.

**선행 지식:** JSON, HTTP request, 함수 호출, 파일 권한 기초.

> **최신성:** 2026-12-07에 확인한 공개 MCP protocol revision 2026-07-28을 기준으로 공식 사양 링크를 추가했다. 다른 SDK/version을 쓰면 transport와 request schema가 다를 수 있으므로 client/server가 협상한 protocol version을 확인한다. [MCP 공식 사양 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28)

## 1. 역할 구분: host, client, server

공식 사양은 MCP를 LLM application과 외부 data/tool 연결을 표준화하는 protocol로 정의한다. Host는 LLM application, Client는 host 안에서 MCP server와 연결하는 connector, Server는 context와 capability를 제공하는 서비스다. 하나의 host는 MCP client를 통해 여러 server와 연결될 수 있다. [공식 MCP 사양](https://modelcontextprotocol.io/specification/2026-07-28)

원문은 AI client가 요청을 server에 보내고 server가 파일·DB·browser와 상호작용한다는 큰 그림을 설명한다. “client는 보통 AI 모델 자체”라고만 하면 application host와 protocol client가 혼동되기 쉽다. 실제 host가 model, tool selection, user consent UI, client connector를 조율한다. [148932600](https://lvynote.blog.csdn.net/article/details/148932600)

~~~mermaid
flowchart LR
  USER[사용자] --> HOST[LLM host application]
  HOST --> MODEL[LLM / orchestration]
  HOST --> CLIENT[MCP client connector]
  CLIENT --> SERVER[MCP server]
  SERVER --> SYS[파일·DB·API 등 시스템]
  SERVER --> CLIENT --> HOST --> USER
~~~

그림은 개념도다. server가 시스템에 어떤 권한으로 접근하는지, host가 동의를 요구하는지, data가 model context로 전달되는지는 integration마다 정한다. [148932600](https://lvynote.blog.csdn.net/article/details/148932600) [공식 MCP security 원칙](https://modelcontextprotocol.io/specification/2026-07-28)

## 2. Tools, Resources, Prompts

MCP server는 tools, resources, prompts 중 하나 이상을 제공할 수 있다. 공식 사양에서 tool은 모델이 실행할 수 있는 함수/행동, resource는 사용자가 활용할 context/data, prompt는 재사용 가능한 template/workflow다. 이는 상호 배타적인 server 종류가 아니라 protocol feature다. [공식 MCP 사양](https://modelcontextprotocol.io/specification/2026-07-28)

| Feature | 의미 | 파일 서버 사례 |
| --- | --- | --- |
| Tool | 실행 가능한 operation | 허용 디렉터리 안 파일 검색 |
| Resource | 읽을 수 있는 context/data | URI로 노출하는 문서 |
| Prompt | 재사용 가능한 지시/template | 문서 요약 prompt |

원문은 tool을 특정 명령, resource를 해당 명령이 작동하는 데이터 source/system으로 설명한다. 도입 비유로는 쓸 수 있지만 protocol상 모든 tool이 resource에 종속되는 것은 아니다. 계산 tool은 별도 resource 없이 인자를 받아 결과를 낼 수 있고, resource는 tool call 없이 context로 읽힐 수 있다. [148947097](https://lvynote.blog.csdn.net/article/details/148947097)

원문은 filesystem, database, browser, calendar, version control, calculator 예시를 나열한다. 이는 분류 안내일 뿐 각 server가 안전하고 최신이라는 보증은 아니다. [148947097](https://lvynote.blog.csdn.net/article/details/148947097)

## 3. 원문의 JSON과 MCP wire protocol은 다르다

원문의 간단 예는 tool_name과 params를 보내고 status/result를 받는 자체 pseudo-protocol 형태다. 요청-처리-응답을 설명하기 위한 예이며 공식 MCP wire message가 아니다. [148932600](https://lvynote.blog.csdn.net/article/details/148932600) [148947097](https://lvynote.blog.csdn.net/article/details/148947097)

~~~json
{
  "tool_name": "read_file",
  "params": { "path": "report.txt" }
}
~~~

2026-07-28 공식 MCP 사양은 JSON-RPC 2.0 message를 사용한다. 예를 들면 tool 호출은 method가 tools/call이고 params에 name과 arguments가 들어간다. 실제 transport에는 version에 따라 metadata와 header binding 같은 추가 계약이 있을 수 있다. [공식 MCP 사양](https://modelcontextprotocol.io/specification/2026-07-28) [공식 2026-07-28 release](https://blog.modelcontextprotocol.io/posts/2026-07-28/)

~~~json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "read_file",
    "arguments": { "path": "report.txt" }
  }
}
~~~

이 JSON은 official release 문서의 method/shape를 설명하는 축약 예제다. 실제 host는 server capabilities와 tool definition을 탐색하고, negotiated version/transport에 맞는 metadata를 사용한다. hand-roll 대신 SDK와 revision schema를 쓴다. tool은 tools/list로 발견하고 tools/call로 실행하며, resource는 resources/list/resources/read 계열로 다룬다. [공식 MCP release](https://blog.modelcontextprotocol.io/posts/2026-07-28/) [MCP TypeScript SDK: tools/resources](https://ts.sdk.modelcontextprotocol.io/v2/clients/calling)

## 4. 카탈로그 분류는 후보 검색의 시작점

awesome-mcp-servers는 server 구현과 tooling을 분류해 필요한 capability를 찾게 돕는다. 원문은 README heading을 filesystem, database, browser automation, version control, communication 등 category로 보고 후보를 고르는 방법을 설명한다. [148947097](https://lvynote.blog.csdn.net/article/details/148947097)

후보를 줄인 다음 각 project의 아래 항목을 확인한다.

1. **Maintainer/source:** 공식·개인·커뮤니티 project인지, release와 issue 활동이 있는가?
2. **Protocol version:** host가 지원하는 revision/transport와 맞는가?
3. **권한 범위:** filesystem root, DB role, browser profile, network egress가 최소인가?
4. **작업 의미:** read-only인가, write/delete/execute 기능이 있는가?
5. **Input/output schema:** tool, arguments, errors, resource URI가 설명됐는가?
6. **Data flow:** prompt/resource/tool 결과가 어디로 전송·저장되는가?
7. **실패 동작:** timeout, cancellation, malformed input, partial error를 다루는가?

README 분류는 server의 품질·보안·유지보수 보증이 아니다. capability와 실제 소스코드를 확인하고 제한된 권한으로 평가한다. [148947097](https://lvynote.blog.csdn.net/article/details/148947097) [공식 MCP 보안 원칙](https://modelcontextprotocol.io/specification/2026-07-28)

## 5. 파일 읽기 예제에서 빠진 보안 경계

원문 Python pseudo-server는 요청 path로 open(path, 'r')를 실행한다. 입력 경로를 그대로 열면 path traversal로 허용받지 않은 파일을 읽을 수 있다. [148932600](https://lvynote.blog.csdn.net/article/details/148932600) [148947097](https://lvynote.blog.csdn.net/article/details/148947097)

~~~python
# 경로 경계를 설명하는 새 개념 예제. MCP SDK handler 코드는 아니다.
from pathlib import Path

ROOT = Path("/srv/allowed-docs").resolve()

def resolve_allowed_path(relative_path: str) -> Path:
    candidate = (ROOT / relative_path).resolve()
    if candidate != ROOT and ROOT not in candidate.parents:
        raise PermissionError("허용된 폴더 밖의 경로")
    return candidate
~~~

운영 코드에는 symlink, path separator, encoding, file size, directory listing, 사용자별 권한, TOCTOU를 검토한다. 원문은 exception text와 path를 응답에 돌려주는 예도 있으므로 OS 내부 경로나 credential이 유출되지 않게 안전한 error code/message를 반환한다. [148932600](https://lvynote.blog.csdn.net/article/details/148932600)

## 6. Consent와 tool 신뢰

MCP server는 파일/DB 접근이나 code 실행 같은 강력한 기능을 제공할 수 있다. 공식 사양은 user consent/control, data privacy, tool safety를 구현자가 다루도록 요구한다. 사용자가 data access와 operation을 이해하고 승인해야 하며, host가 동의 없이 tool을 실행하거나 resource data를 다른 곳으로 보내지 않도록 한다. [공식 MCP security 원칙](https://modelcontextprotocol.io/specification/2026-07-28)

- server tool description과 metadata는 trusted origin이 아니라면 untrusted input으로 다룬다.
- read, write, delete, execute, network access를 capability별로 나눈다.
- 사용자에게 무엇을 읽고/수정하고 어디로 보낼지 설명한다.
- 위험한 write/execute는 사전 동의와 실행 전 확인을 둔다.
- tool result를 신뢰된 system instruction처럼 취급하지 않는다.
- credentials와 local files에 최소 권한을 준다.

이 원칙을 MCP host에서 켜는 것만으로 충분하지 않다. 각 server tool의 동작과 permission boundary를 검토한다. [공식 MCP 사양](https://modelcontextprotocol.io/specification/2026-07-28)

## 연습 문제와 답

1. Host와 Client를 같은 것으로 설명하면 어떤 역할이 빠지는가?
   - Host는 model·사용자 상호작용·client connector를 조율하는 application이고, Client는 server와 protocol 통신하는 connector다. [공식 MCP 사양](https://modelcontextprotocol.io/specification/2026-07-28)
2. Tools와 Resources는 항상 같은 작업에 묶여야 하는가?
   - 아니다. tool은 실행 함수, resource는 context/data feature다. 각각 독립적으로 제공될 수 있다. [공식 MCP 사양](https://modelcontextprotocol.io/specification/2026-07-28)
3. 원문의 tool_name/params JSON을 공식 MCP server에 그대로 보내면 되는가?
   - 아니다. 설명용 pseudo-format이다. MCP는 version/transport에 맞는 JSON-RPC method와 schema를 쓴다. [148932600](https://lvynote.blog.csdn.net/article/details/148932600) [공식 release](https://blog.modelcontextprotocol.io/posts/2026-07-28/)
4. filesystem server에서 report.txt를 읽게 할 때 추가할 정책은?
   - 허용 root, symlink, 크기 제한, 사용자 권한, data flow, consent, 오류 노출을 정한다. [148932600](https://lvynote.blog.csdn.net/article/details/148932600)
5. 카탈로그 category에 실린 것이 보안 인증을 뜻하는가?
   - 아니다. category는 후보 탐색을 돕는 안내이지 품질 보증이 아니다. [148947097](https://lvynote.blog.csdn.net/article/details/148947097)

## 용어집

| 용어 | 뜻 |
| --- | --- |
| Host | model·사용자 interaction·MCP client를 조율하는 LLM application |
| Client | host 안에서 MCP server와 통신하는 connector |
| Server | tools/resources/prompts capability를 제공하는 service |
| Tool | model이 실행할 수 있는 이름 있는 함수/operation |
| Resource | context로 읽을 수 있는 URI 기반 data |
| Prompt | 재사용 가능한 message template/workflow |
| JSON-RPC | method/id로 request·response를 표현하는 JSON 기반 RPC protocol |
| Capability | peer가 제공/지원한다고 선언하는 feature |
| Least privilege | 필요한 data/action만 허용하는 최소 권한 원칙 |
| Path traversal | 입력 경로 조작으로 허용 폴더 밖 파일을 접근하는 위험 |

## 원문 출처 및 대조 범위

두 CSDN 본문 전체를 Chrome에서 읽었다. 첫 글은 tools/resources 뒤에 protocol과 category 설명까지 포함하고, 둘째 글은 client/server 예제까지 포함한다. 원문의 pseudo-request를 표준 메시지로 오인하지 않도록 2026-07-28 공식 사양과 대조했다. CSDN 페이지의 라이선스 표시는 본문 확인 범위에서 판독하지 못했으므로 재배포 전에 저작권 조건을 확인한다.

- [CSDN 원문 148932600 — awesome-mcp-servers: client와 server](https://lvynote.blog.csdn.net/article/details/148932600)
- [CSDN 원문 148947097 — tools/resources와 protocol/category](https://lvynote.blog.csdn.net/article/details/148947097)
- [공식 MCP 사양 revision 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28)
- [공식 MCP 2026-07-28 release 설명](https://blog.modelcontextprotocol.io/posts/2026-07-28/)
- [MCP TypeScript SDK — tools와 resources 호출](https://ts.sdk.modelcontextprotocol.io/v2/clients/calling)
