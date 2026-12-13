---
title: "CS와 시스템"
description: "메모리 수명에서 작업 큐, TCP 프레이밍, JSON-RPC와 역색인까지 네 단계로 실습한다."
stage: branch-cs-systems
order: 10
kind: 심화 학습 경로
publish: true
coverage_status: synthesis_of_reviewed_sources
source_ids: [137438082, 138389529, 147240105, 142905160, 149469982, 145755140, 145802742, 143135574]
---

# CS와 시스템

개발 기초를 마쳤다면 데이터를 어디에 보관하고, 언제까지 유효하며, 다음 단계에 어떤 형태로 넘기는지 따라가 보자. 처음에는 문자열 하나를 안전하게 복사한다. 데이터를 처리할 일이 늘면 큐에 넣고, 프로그램 경계를 넘을 때는 메시지 하나를 어디까지 읽어야 하는지 정의한다. 마지막에는 읽어낸 메시지로 정해진 작업을 호출해 결과를 돌려준다. 이렇게 만든 작은 구성 요소는 검색 서버와 요청 처리 서비스에 그대로 응용할 수 있다.

X-Plore 색인의 중국어 자료와 기존 한국어 본문에서 이 경로와 관련된 설명을 모아 보강했다. 동적 메모리·가상 메모리·TCP·Muduo 문서는 브라우저에 표시된 본문도 다시 확인했다. 가상 메모리와 Muduo의 접힌 코드 일부는 이 재확인 범위에서 제외했다. 실습 코드는 학습용으로 새로 작성했다. [X-Plore 기준 리비전](https://github.com/lvy010/X-Plore/blob/d45d18d05ac57df4050e87bbc1f5eeeb227c27c8/README.md)

## 1. C·C++와 메모리

동적 메모리 원문에서 이어지는 질문은 **누가 할당한 데이터를 해제하고, 어느 부분까지 접근할 수 있는가**다. C에서 포인터는 주소를 가리키므로, 그 포인터 하나만 가지고는 원소 수나 남은 용량을 알 수 없다. 함수를 호출할 때 포인터와 길이를 함께 전달하는 이유다. 문자열은 데이터 바이트 외에 끝을 나타내는 널 문자 `\0` 한 바이트가 더 필요하다. C++에서는 `std::string`이나 `std::vector`처럼 수명을 관리하는 객체를 먼저 고려한다. 그 객체에서 주소나 뷰를 얻었다면, 원본이 살아 있고 주소를 무효화하는 변경이 없을 동안에만 사용한다. [동적 메모리 관리 원문 137438082](https://lvynote.blog.csdn.net/article/details/137438082)

`malloc`은 내용이 초기화되지 않은 메모리를 할당한다. `calloc`은 할당한 공간을 바이트 단위로 0으로 초기화한다. 양수 크기로 `realloc`할 때 기존 위치에서 크기를 바꾸거나 다른 위치로 옮길 수 있다. 실패하면 기존 할당이 유효하므로 결과를 임시 포인터에 넣고 성공한 경우에만 소유 포인터를 갱신한다. 늘어난 영역은 직접 초기화한다. `free` 후에는 같은 영역을 가리키던 별칭들도 사용할 수 없다. [Linux 메모리 할당 매뉴얼](https://man7.org/linux/man-pages/man3/malloc.3.html)

아래 C 코드는 길이를 알고 있는 텍스트를 고정 용량 버퍼에 옮긴다. `destination`은 `capacity` 바이트를 쓸 수 있고, `input`은 `length` 바이트를 읽을 수 있으며 두 영역이 겹치지 않는다는 것이 호출 계약이다. 길이 4의 `"boot"`는 용량 5에 들어간다. 길이 5의 `"ready"`를 같은 버퍼에 넣으면 널 문자가 들어갈 곳이 없으므로 기존 내용을 보존한다.

```c
#include <assert.h>
#include <stddef.h>
#include <string.h>

static int copy_text(char *destination, size_t capacity,
                     const char *input, size_t length) {
    if (length >= capacity) {
        return 0;
    }
    if (length > 0) {
        memcpy(destination, input, length);
    }
    destination[length] = '\0';
    return 1;
}

int main(void) {
    char status[5];
    int copied = copy_text(status, sizeof status, "boot", 4);
    assert(copied == 1 && strcmp(status, "boot") == 0);
    int rejected = copy_text(status, sizeof status, "ready", 5);
    assert(rejected == 0 && strcmp(status, "boot") == 0);
    return 0;
}
```

같은 메모리를 바라보는 뷰와 독립적인 복사본의 차이는 브라우저 콘솔이나 Node.js에서도 직접 확인할 수 있다. 여기서는 `Uint8Array`를 쓰므로 `slice()`가 복사본을 만들고 `subarray()`는 원본의 일부를 공유한다.

```javascript
const storage = Uint8Array.from([10, 20, 30]);
const view = storage.subarray(1, 3);
const copy = storage.slice(1, 3);
view[0] = 99;

if (storage[1] !== 99 || copy[0] !== 20) {
  throw new Error("공유 뷰와 복사본의 동작이 예상과 다릅니다.");
}
console.log([...storage], [...copy]); // [10, 99, 30] [20, 30]
```

**연습과 답** `char status[5]`에 UTF-8 문자열 `"경로"`를 넣는다면 어떻게 될까? 실제 길이 6을 넘기면 함수는 `0`을 반환하고 버퍼를 보존한다. 글자 수 2를 넘기면 함수는 `1`을 반환한다. 이 경우 `경`을 구성하는 세 바이트 중 앞의 두 바이트와 널 문자만 기록하여 유효한 UTF-8 문자열이 되지 않는다. 이 함수의 검사 범위는 버퍼 용량이다. 호출자가 올바른 바이트 길이를 제공해야 문자 경계도 유지된다.

## 2. 자료구조와 운영체제

자료구조는 자주 할 일을 먼저 정하고 고른다. 같은 순서를 유지하면서 임의 위치를 자주 읽으면 배열이 편하다. 들어온 순서대로 처리하면 양쪽 끝 연산을 효율적으로 제공하는 큐가 맞고, 마감이나 우선순위를 먼저 보려면 우선순위 큐를 검토한다. 연산 비용과 메모리 배치를 함께 보면 같은 결과라도 어떤 구현이 더 길게 지연되는지 설명할 수 있다. [알고리즘 복잡도 원문 138389529](https://lvynote.blog.csdn.net/article/details/138389529)

운영체제에는 응용의 자료구조와는 다른 층위의 상태가 있다. 프로세스는 가상 주소 공간을 가지며, 커널은 페이지 매핑과 접근 권한을 관리한다. `mmap`은 파일이나 익명 메모리를 가상 주소 공간에 연결한다. 프로그램이 파일 매핑에서 얻은 주소로 데이터를 읽으면, 필요한 페이지가 연결되는 과정은 커널이 맡는다. `fd`는 프로세스 안의 파일 디스크립터 번호이고, 포인터는 그 프로세스에서 해석되는 주소다. 파일 디스크립터와 매핑은 별개의 자원이라 각각의 사용 종료 시점이 있다. [메모리 매핑·파일 디스크립터 원문 147240105](https://lvynote.blog.csdn.net/article/details/147240105)

Linux에서 `dup(fd)`로 얻은 두 번째 디스크립터는 같은 파일 열기 기록을 가리키므로 읽기 위치를 공유한다. 같은 경로를 별도로 `open`하면 서로 다른 파일 열기 기록을 얻고 읽기 위치도 별개다. 파일의 inode는 파일 자체의 메타데이터를 나타내며, 특정 호출자의 현재 읽기 위치는 파일을 연 기록에 남는다. `MAP_SHARED` 파일 매핑의 변경은 같은 영역을 공유한 매핑에서 보일 수 있다. `MAP_PRIVATE` 매핑에 쓴 변경은 해당 매핑에서 보이며 원본 파일이나 다른 독립 매핑에 전파되지 않는다. [Linux `dup` 매뉴얼](https://man7.org/linux/man-pages/man2/dup.2.html) · [Linux `mmap` 매뉴얼](https://man7.org/linux/man-pages/man2/mmap.2.html)

다음 실습에서는 모두 실행 가능한 세 작업이 준비 큐에 있는 상황을 가정한다. 맨 앞 작업에 최대 2단위를 주고, 남은 일이 있으면 큐 뒤에 넣는다. 실제 운영체제에는 새 작업의 도착, 우선순위, 입출력 대기 같은 변수가 더 있다.

```python
from collections import deque

def simulate(jobs, quantum):
    ready = deque(jobs)
    if quantum <= 0 or any(units <= 0 for _, units in ready):
        raise ValueError("실행량과 시간 할당량은 양수여야 합니다.")
    timeline = []
    while ready:
        name, remaining = ready.popleft()
        ran = min(remaining, quantum)
        timeline.append((name, ran))
        if remaining > ran:
            ready.append((name, remaining - ran))
    return timeline

jobs = [("A", 4), ("B", 2), ("C", 1)]
timeline = simulate(jobs, quantum=2)
assert timeline == [("A", 2), ("B", 2), ("C", 1), ("A", 2)]
assert sum(units for _, units in timeline) == 7
print(timeline)
```

**연습과 답** 모든 작업이 시각 0에 도착한다면 B가 처음 실행되기까지 기다리는 시간과 완료 시각은 각각 얼마인가? 먼저 A가 2단위를 사용하므로 B의 대기 시간은 2다. 그 뒤 B는 2단위를 사용하고 시각 4에 끝난다. A는 첫 실행에서 일을 끝내지 못해 큐에 다시 들어간다. 마지막 조각을 모두 실행한 시각 7에 완료한다.

파일 읽기와 매핑을 구별하는 작은 실습도 해보자. 임시 파일을 `ACCESS_COPY`로 매핑해 첫 글자를 바꾸면 매핑으로 읽은 값만 달라진다. 파일을 `seek(0)`으로 되감아서 읽으면 처음 써 둔 값을 확인할 수 있다. [Python `mmap` 문서](https://docs.python.org/3/library/mmap.html)

```python
from mmap import ACCESS_COPY, mmap
from tempfile import TemporaryFile

with TemporaryFile() as file:
    file.write(b"ABC")
    file.flush()
    with mmap(file.fileno(), 0, access=ACCESS_COPY) as mapped:
        mapped[0:1] = b"Z"
        assert mapped[:] == b"ZBC"
        file.seek(0)
        assert file.read() == b"ABC"
print("매핑 안에서는 ZBC, 원래 파일에서는 ABC")
```

## 3. 네트워크와 동시성

TCP는 애플리케이션에 순서가 있는 바이트 스트림을 전달한다. 송신자가 메시지 하나를 한 번에 썼어도 수신자의 읽기 호출은 헤더와 본문을 나누어 받을 수 있다. 반대로 두 메시지가 한꺼번에 도착할 수도 있다. 수신 코드는 길이 헤더를 읽고, 해당 바이트 수만큼 본문이 모였을 때 메시지 하나를 꺼내며, 남은 바이트를 다음 호출까지 보관한다. 연결이 끝났을 때 끝까지 오지 않은 메시지가 남았다면 이를 불완전한 입력으로 처리한다. [TCP 바이트 스트림 원문 142905160](https://lvynote.blog.csdn.net/article/details/142905160) · [TCP 표준 RFC 9293](https://www.rfc-editor.org/rfc/rfc9293.html)

원문이 비교한 세 가지 경계 방법은 고정 길이, 구분자, 길이 접두사다. 고정 길이는 레코드가 항상 같은 크기일 때 단순하다. 구분자는 줄 단위 메시지에 어울리지만 본문에 구분자가 들어올 경우 이스케이프 규칙이 필요하다. 길이 접두사는 본문에 임의의 바이트를 넣을 수 있고, 수신 측은 선언한 길이가 적절한지 먼저 확인한다.

일이 무거워지면 네트워크에서 바이트를 받는 코드와 작업을 실행하는 코드를 큐로 분리할 수 있다. 이때 연결별 수신 버퍼를 누가 수정하는지, 큐가 꽉 찼을 때 처리기를 기다리게 할지 또는 실패를 알릴지, 응답 전 연결이 닫히면 어떻게 기록할지 정한다. 동시성 원문의 비동기 처리 흐름을 적용하는 지점이다. 프레임 길이 제한과 대기 중인 작업 수 제한은 각각 한 메시지의 크기와 전체 적재량을 제어한다. [비동기 작업과 메시지 큐 원문 149469982](https://lvynote.blog.csdn.net/article/details/149469982)

다음 예제는 TCP에서 읽은 조각을 바이트 배열로 재현한다. 헤더는 본문 길이를 나타내는 4바이트 빅엔디언 정수다. 다음 단계에서 JSON 요청과 응답에도 사용하는 실습용 상한을 본문 256바이트로 둔다. 두 조각째가 도착했을 때 헤더가 완성되며, 세 번째 조각까지 합쳐야 길이 5의 본문을 읽을 수 있다.

```python
from struct import pack, unpack

wire = pack("!I", 5) + b"hello"
pending = wire[:2]
assert len(pending) < 4
pending += wire[2:6]
(size,) = unpack("!I", pending[:4])
assert 1 <= size <= 256 and len(pending[4:]) == 2
pending += wire[6:]
assert pending[4:4 + size] == b"hello"
print("헤더와 본문이 도착한 뒤 메시지 1개 완성")
```

**연습과 답** 헤더가 길이 6을 알렸는데 받은 본문이 4바이트뿐이라면 어떤 상태인가? 연결이 유지되는 동안에는 2바이트를 더 기다린다. 연결이 종료되면 잘린 입력으로 처리한다. 이미 끝까지 받은 앞의 프레임이 있다면 그 프레임은 정상적으로 꺼낼 수 있다.

## 4. JSON-RPC 또는 검색 엔진

앞 단계에서 바이트를 잘라 메시지로 만들었다면, 이제 메시지를 해석해 어떤 연산을 요청했는지 고른다. RPC 원문의 `MuduoBuffer`는 받은 데이터를 다룬다. `LVProtocol`은 앞의 4바이트를 네트워크 바이트 순서로 읽어 길이를 해석하고, 완성된 메시지가 여러 개라면 순서대로 꺼낸다. 그 다음 라우터는 등록된 메서드를 찾아 검증 규칙에 맞는지 확인한다. 동일 연결의 여러 요청을 동시에 처리하면 응답 완료 순서가 바뀔 수 있다. JSON-RPC 2.0은 응답에 해당 요청의 `id`를 돌려주고, 성공의 `result`와 실패의 `error`를 구분한다. `id`가 없는 알림은 응답을 돌려주지 않는 호출이다. 길이 헤더는 이 구현이 TCP 위에서 쓰는 전송 규칙이다. [RPC 통신 계층 원문 145755140](https://lvynote.blog.csdn.net/article/details/145755140) · [RPC 라우터 원문 145802742](https://lvynote.blog.csdn.net/article/details/145802742) · [JSON-RPC 2.0 규격](https://www.jsonrpc.org/specification)

검색 엔진 쪽으로 가고 싶다면 검색 함수부터 만든다. `문서 ID → 문서` 자료가 조회 결과를 보여주는 데 쓰인다면, 역색인은 `검색어 → 해당 단어를 포함한 문서 ID 목록`을 저장해 결과 후보를 빠르게 좁힌다. 중국어 Boost 검색 엔진 원문의 CppJieba는 문장을 검색 단위로 나누는 역할이다. 아래 실습은 의미를 따라가기 쉽게 영문 자료와 공백 분리만 사용한다. 한국어 실전 검색에서는 띄어쓰기, 복합어, 정규화, 형태소 등 입력에 맞는 분석 규칙을 별도로 검증한다. [Boost 검색 엔진 원문 143135574](https://lvynote.blog.csdn.net/article/details/143135574)

이 실습은 문서 세 개의 역색인을 만든 뒤, 3단계와 같은 길이 헤더로 `search` 요청 두 개를 전송하는 상황을 재현한다. 수신은 쪼개진 헤더와 합쳐진 요청을 읽고, 완성된 응답 프레임을 하나씩 돌려준다. 요청과 응답의 본문 상한은 각각 256바이트다. 호출 ID는 오류 응답에도 담을 수 있도록 영문자·숫자·`_`·`-` 1~64바이트로 정하고, `search`에는 객체 형태의 인수를 사용한다. 소켓이나 외부 서비스 없이 Python 표준 라이브러리로 실행할 수 있다.

```python
from collections import defaultdict
from json import JSONDecodeError, dumps, loads
from re import fullmatch
from struct import pack, unpack_from

MAX_FRAME_BYTES = 256

def to_json_bytes(message):
    return dumps(message, ensure_ascii=False, separators=(",", ":")).encode("utf-8")

def encode_frame(body):
    if not 1 <= len(body) <= MAX_FRAME_BYTES:
        raise ValueError("허용할 수 없는 메시지 길이")
    return pack("!I", len(body)) + body

def encode_message(message):
    return encode_frame(to_json_bytes(message))

def decode_frames(chunks):
    pending = bytearray()
    for chunk in chunks:
        pending.extend(chunk)
        while len(pending) >= 4:
            (size,) = unpack_from("!I", pending)
            if not 1 <= size <= MAX_FRAME_BYTES:
                raise ValueError("허용할 수 없는 메시지 길이")
            end = 4 + size
            if len(pending) < end:
                break
            yield bytes(pending[4:end])
            del pending[:end]
    if pending:
        raise ValueError("메시지가 끝나기 전에 연결이 닫혔습니다.")

postings = defaultdict(set)

def tokenize(text):
    return text.lower().split()

def add_document(doc_id, content):
    for term in tokenize(content):
        postings[term].add(doc_id)

def search(query):
    terms = tokenize(query)
    if not terms:
        return []
    candidates = postings.get(terms[0], set()).copy()
    for term in terms[1:]:
        candidates.intersection_update(postings.get(term, set()))
    return sorted(candidates)

def outcome(method, params):
    if method != "search":
        return {"error": {"code": -32601, "message": "Method not found"}}
    if not isinstance(params, dict) or not isinstance(params.get("query"), str):
        return {"error": {"code": -32602, "message": "Invalid params"}}
    return {"result": search(params["query"])}

def error_reply(request_id, code, message):
    return {"jsonrpc": "2.0", "id": request_id, "error": {"code": code, "message": message}}

def valid_id(value):
    return isinstance(value, str) and fullmatch(r"[A-Za-z0-9_-]{1,64}", value) is not None

def call(request):
    if not isinstance(request, dict) or (
        request.get("jsonrpc") != "2.0"
        or not isinstance(request.get("method"), str)
        or ("id" in request and not valid_id(request["id"]))
        or ("params" in request and not isinstance(request["params"], (dict, list)))
    ):
        return error_reply(None, -32600, "Invalid Request")
    result = outcome(request["method"], request.get("params"))
    if "id" not in request:
        return None  # 알림은 호출만 처리한다.
    return {"jsonrpc": "2.0", "id": request["id"], **result}

def reject_constant(value):
    raise JSONDecodeError("JSON 숫자 형식 오류", value, 0)

def response_frames(chunks):
    for frame in decode_frames(chunks):
        try:
            request = loads(frame.decode("utf-8"), parse_constant=reject_constant)
        except (UnicodeDecodeError, JSONDecodeError):
            reply = error_reply(None, -32700, "Parse error")
        else:
            reply = call(request)
        if reply is None:
            continue
        body = to_json_bytes(reply)
        if len(body) > MAX_FRAME_BYTES:
            body = to_json_bytes(error_reply(reply["id"], -32000, "Response too large"))
        yield encode_frame(body)

def round_trip(chunks):
    response_wire = b"".join(response_frames(chunks))
    response_chunks = [response_wire[:3], response_wire[3:]]
    return [loads(frame.decode("utf-8")) for frame in decode_frames(response_chunks)]

documents = {1: "tcp framing", 2: "tcp retry", 3: "search index"}
for doc_id, content in documents.items():
    add_document(doc_id, content)
request = {"jsonrpc": "2.0", "id": "q1", "method": "search", "params": {"query": "tcp retry"}}
empty_search = {**request, "id": "q2", "params": {"query": "tcp search"}}
wire = encode_message(request) + encode_message(empty_search)
replies = round_trip([wire[:2], wire[2:11], wire[11:]])
assert replies == [
    {"jsonrpc": "2.0", "id": "q1", "result": [2]},
    {"jsonrpc": "2.0", "id": "q2", "result": []},
]
assert round_trip([wire]) == replies

partial = response_frames([wire[:-1]])
first_response = next(decode_frames([next(partial)]))
assert loads(first_response) == replies[0]
try:
    next(partial)
except ValueError:
    pass
else:
    raise AssertionError("잘린 두 번째 메시지를 감지해야 합니다.")

assert call({**request, "method": "other"})["error"]["code"] == -32601
assert call({**request, "params": {"query": 3}})["error"]["code"] == -32602
assert call({**request, "method": 3})["error"]["code"] == -32600
notification = {key: value for key, value in request.items() if key != "id"}
assert round_trip([encode_message(notification)]) == []
malformed = {**notification, "params": 3}
assert round_trip([encode_message(malformed)]) == [
    error_reply(None, -32600, "Invalid Request")
]
for bad_body in (b"\xff", b'{"method":', b"NaN"):
    bad_then_good = encode_frame(bad_body) + encode_message(request)
    assert round_trip([bad_then_good]) == [error_reply(None, -32700, "Parse error"), replies[0]]

limited_id = "a" * 64
unknown_method = {"jsonrpc": "2.0", "id": limited_id, "method": "x"}
assert round_trip([encode_message(unknown_method)]) == [
    error_reply(limited_id, -32601, "Method not found")
]
assert round_trip([encode_message({**unknown_method, "id": "a" * 200})]) == [
    error_reply(None, -32600, "Invalid Request")
]
exact_request = to_json_bytes(request).ljust(MAX_FRAME_BYTES, b" ")
assert round_trip([encode_frame(exact_request)]) == [replies[0]]
try:
    encode_frame(exact_request + b" ")
except ValueError:
    pass
else:
    raise AssertionError("257바이트의 요청을 거부해야 합니다.")

for doc_id in range(100, 200):
    add_document(doc_id, "overflow")
large_reply = {**request, "id": limited_id, "params": {"query": "overflow"}}
assert round_trip([encode_message(large_reply)]) == [
    error_reply(limited_id, -32000, "Response too large")
]
add_document(4, "TCP windows")
assert search("tcp") == [1, 2, 4]
print(replies)
```

**연습과 답** `tcp search`의 결과가 빈 배열이어야 하는 이유는? `tcp`의 후보가 `{1, 2}`, `search`의 후보가 `{3}`이라 교집합이 비어 있다. 유효한 검색에서 일치 문서가 없으면 `result`는 빈 배열이다. 미등록 메서드나 잘못된 인수로 보낸 일반 호출에는 `error`가 돌아온다. 유효한 알림은 응답 없이 처리하지만, `params` 자리에 숫자를 넣은 예제는 요청 구조가 잘못되어 `-32600`을 돌려준다.

잘린 프레임은 전송이 중단됐다는 신호다. 앞서 완성된 `q1` 응답은 이미 프레임 단위로 꺼낼 수 있다. 완전한 프레임에 잘못된 UTF-8이나 JSON이 담기면 `-32700`을 회신하고 다음 프레임을 처리한다. 검색 결과가 응답 상한보다 크면 이 실습에서는 같은 ID의 짧은 오류 `-32000`을 돌려준다. 실제 검색 API에서 결과를 나누어 가져오려면 호출 규약에 페이지 크기와 다음 페이지를 표현하는 값을 둔다.

### 완료 기준과 이어서 읽기

한 가지 경로를 골라 완료한다. RPC를 더 공부한다면 메시지 두 개가 나뉘어 도착해도 요청을 모두 처리하고, 응답이 돌아올 때 어느 요청의 응답인지 식별한다. 검색을 더 공부한다면 문서 한 개를 추가한 뒤 역색인을 갱신해서 기존 결과와 바뀐 결과를 함께 검증한다. 실행 결과에 정상 처리, 형식 오류, 읽기 중 종료의 차이를 적으면 두 경로에서 공통으로 쓰이는 경계 조건을 설명할 수 있다.

- [C 메모리와 포인터의 수명](./c-memory-pointers-and-data-layout.md)
- [배열·연결 리스트·트리·스택·큐](./data-structures-foundations.md) · [Linux 가상 메모리](./linux-virtual-memory-mmap-vdso.md)
- [TCP 스트림과 흐름 제어](../c/tcp-stream-reliability-control.md) · [동시성과 비동기 작업 큐](./concurrency-and-monitoring.md)
- [C++ JSON-RPC 프레임과 라우터](./json-rpc-cpp-architecture-and-testing.md) · [정방향 문서와 역색인](../b/search-forward-inverted-index.md)

원문 출처는 단계별 링크에 표시했다. 알고리즘 복잡도 `138389529`는 [자료구조 기초 교재](./data-structures-foundations.md), 비동기 작업 `149469982`는 [동시성과 작업 큐 교재](./concurrency-and-monitoring.md), Boost 검색 엔진 `143135574`는 [정방향 문서와 역색인 교재](../b/search-forward-inverted-index.md)의 기존 본문 열람 기록을 바탕으로 연결했다. RPC 라우터 `145802742`도 [C++ JSON-RPC 교재](./json-rpc-cpp-architecture-and-testing.md)의 기존 열람 기록을 사용했다. 다시 확인한 동적 메모리·가상 메모리·TCP·Muduo와 기존에 확인한 RPC 라우터 CSDN 원문은 저자 lvy-의 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 표기를 확인했다.
