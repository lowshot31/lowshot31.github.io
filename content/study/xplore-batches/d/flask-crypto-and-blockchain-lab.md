---
title: "Flask로 해시·서명과 교육용 블록체인 API 만들기"
description: "서비스 경계, 검증, JSON API, 해시 연결을 실습하고 장난감 원장과 실제 합의를 구분한다."
stage: flask-crypto-and-blockchain-lab
order: 57
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["147287756", "147258392"]
---

# Flask로 해시·서명과 교육용 블록체인 API 만들기

## 목표와 경계

원문 실습은 Flask 서버에서 해시 계산·ECC 서명 검증 기능을 호출하고, 블록을 추가·조회하는 JSON API를 구성한다. 여기서 구현하는 체인은 자료구조와 API 흐름을 배우는 장난감 모델이다. 자체 합의 프로토콜, 지갑, 네트워크 검증이 없으므로 실제 자산 시스템으로 사용하면 안 된다.

## 순수 기능을 서비스로 분리하기

해시 계산을 라우트 안에 섞기보다 `services.py` 같은 모듈에 순수 함수로 둔다. 그러면 입력→출력 검증을 웹 서버 없이 테스트할 수 있다.

```python
import hashlib

def sha256_hex(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()
```

요청 라우트는 HTTP 입력을 검증하고 서비스 함수를 부른 후 응답 상태와 JSON을 반환한다.

```python
from flask import Flask, request, jsonify
from services import sha256_hex

app = Flask(__name__)

@app.get("/hash")
def hash_text():
    text = request.args.get("text")
    if not text:
        return jsonify(error="text is required"), 400
    return jsonify(sha256=sha256_hex(text))
```

실제 서명 API는 메시지 정규화, 키 보관, 인코딩, 재생 공격, 권한과 rate limit을 설계해야 한다. 비밀키를 전역변수나 로그에 노출하지 않고, 공개키 검증 실패를 정확히 다룬다.

## 블록 연결의 작은 모델

교육용 블록에는 순서 번호, 타임스탬프, 데이터, 이전 해시, 현재 해시가 들어갈 수 있다. JSON 직렬화의 키 순서·문자 인코딩이 바뀌면 해시도 달라지므로 직렬화 규칙을 정해야 한다.

```python
import hashlib, json, time

def block_hash(index, timestamp, data, previous_hash):
    encoded = json.dumps({
        "index": index, "timestamp": timestamp,
        "data": data, "previous_hash": previous_hash,
    }, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()
```

첫 블록(제네시스)의 이전 해시는 정해진 초기값으로 두고, 새 블록은 마지막 블록 해시를 물려받는다. 검증은 각 블록의 자체 해시뿐 아니라 `current.previous_hash == previous.hash`까지 확인해야 한다.

API는 예컨대 `POST /blocks`에서 JSON `data`를 검증해 추가하고, `GET /blocks/<index>`에서 범위와 존재 여부를 확인할 수 있다. 서버 재시작 이후에도 원장을 보존하려면 DB 트랜잭션, 파일 내구성, 동시 요청 제어가 필요하다. 단순 메모리 리스트는 지속성 저장소가 아니다.

## 확인 실습

1. 제네시스와 두 번째 블록을 만든다.
2. 두 번째 블록의 데이터 한 글자를 바꿔 본다.
3. 두 번째 블록의 저장 해시와 재계산 해시를 비교한다. 첫 블록과의 연결도 별도로 검사한다.
4. 초기 상태로 돌아가 세 번째 블록을 추가한다. 두 번째 블록의 데이터와 저장 해시만 함께 바꾼 뒤 세 번째 블록이 가진 `previous_hash`를 검사한다.
5. 존재하지 않는 인덱스의 조회 요청에 404를 반환한다.

**답:** 3단계에서는 두 번째 블록의 자체 해시 검사가 실패한다. `previous_hash`와 첫 블록은 바뀌지 않아 두 블록의 연결 검사는 통과한다. 4단계에서는 세 번째 블록이 가진 `previous_hash`와 수정된 두 번째 블록의 해시가 달라져 연결 검사가 실패한다. 입력값 오류와 없는 리소스는 각각 400과 404로 구분할 수 있다.

## 용어

- **순수 함수:** 외부 상태를 바꾸지 않고 같은 입력에 같은 출력을 내는 함수.
- **제네시스 블록:** 원장의 첫 블록.
- **직렬화:** 자료구조를 저장·전달 가능한 바이트/문자열로 바꾸는 과정.
- **해시 체인:** 각 항목이 이전 항목의 해시를 포함하는 연결 구조.

## 원문 출처

- [147287756](https://lvynote.blog.csdn.net/article/details/147287756) — Flask 해시/ECC 유틸리티와 HTTP API 실습.
- [147258392](https://lvynote.blog.csdn.net/article/details/147258392) — 블록 객체·체인·블록 추가/조회 API 및 지속성 실험.

자체 예제는 원문보다 입력 검증·정규화와 교육용 제한을 명시해 다시 구성했다.
