---
title: "RPC와 Protocol Buffers: 계약·직렬화·비동기 네트워크"
description: "원격 호출을 이루는 직렬화·전송·서비스 발견을 구분하고 Protobuf 필드 호환성을 설계한다."
stage: rpc-and-protobuf-wire-format
order: 84
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["145249496", "146570726", "146535600", "145799287"]
---

# RPC와 Protocol Buffers: 계약·직렬화·비동기 네트워크

RPC(Remote Procedure Call)는 원격 서비스 기능을 로컬 함수 호출처럼 보이게 하는 추상화다. 실제로는 요청 계약, 직렬화, 네트워크 연결, 서버 실행, 오류/타임아웃 처리, 응답 직렬화가 필요하다. JSON은 사람이 읽기 쉽고 디버깅에 편리하며, Protobuf는 `.proto` 계약과 생성 코드를 사용해 작고 빠른 이진 메시지를 제공한다.

## `.proto` 계약과 필드 번호

```proto
syntax = "proto3";
package contacts;

message Person {
  string name = 1;
  int32 age = 2;
}
```

`protoc`는 정의에서 언어별 메시지 코드를 만든다. 필드 이름은 코드 가독성에 쓰이고, 필드 번호는 wire format에서 식별자로 사용된다. 배포 후 이미 사용한 번호의 의미를 바꾸거나 재사용하면 이전/새 클라이언트가 데이터를 잘못 해석한다. 제거한 필드 번호는 `reserved`로 보존한다. 자주 등장하는 필드에는 1–15번이 적은 tag 바이트로 표현된다.

## Varint와 ZigZag

Varint는 7비트씩 데이터를 싣고 최상위 비트로 뒤 바이트 여부를 표시한다. 작은 양수는 적은 바이트를 쓴다. 일반 `int32`의 음수는 큰 값처럼 인코딩될 수 있어 비음수/음수 폭이 섞이면 `sint32`의 ZigZag 변환이 효율적이다. `fixed32/fixed64`는 늘 같은 폭이어서 값 크기와 관계 없이 공간이 필요하지만, 큰 정수에서는 Varint보다 효율적일 수 있다.

RPC 프로젝트의 다른 기반으로는 이벤트 루프 기반 TCP 라이브러리, 버퍼, 콜백이 있다. 콜백은 네트워크 라이브러리가 연결/메시지 이벤트를 알리고, 애플리케이션은 해당 시점에 업무 처리를 수행하게 해 연결 로직과 비즈니스 로직을 분리한다. 동기/콜백/퓨처 방식의 호출은 실패 전파·수명·타임아웃 계약도 서로 명시해야 한다.

서비스 발견은 접속할 위치를 얻는 단계다. 예를 들어 클라이언트는 논리적 이름 `contacts`를 서비스 레지스트리 또는 DNS에서 풀어 접속할 엔드포인트를 얻는다. 그다음 메시지를 직렬화해 선택한 연결로 전송한다.

## 실습 · 바이트와 스키마 맞춰 보기

위에서 정의한 학습용 `Person`에 이름 `Ada`와 나이 `130`을 넣어 보자. 한 가지 가능한 wire 형식은 `0A 03 41 64 61 10 82 01`이다. 필드의 직렬화 순서는 구현에 따라 달라질 수 있다. [Protobuf 인코딩 문서](https://protobuf.dev/programming-guides/encoding/)

| 바이트 | 뜻 |
| --- | --- |
| `0A` | 필드 1, 길이 구분형 wire type 2의 태그 |
| `03 41 64 61` | 길이 3과 UTF-8 문자열 `Ada` |
| `10` | 필드 2, Varint wire type 0의 태그 |
| `82 01` | 숫자 `2 + 128 = 130`. `82`의 최상위 비트가 다음 바이트를 알림 |

## 연습과 답

1. `Person.age`를 제거하고 `string nickname`을 추가한다면 번호 2를 그대로 쓸 수 있을까?
2. `age`가 25인 경우 `10` 뒤에 어떤 바이트를 기록하는가?

1번은 `reserved 2;`로 기존 번호를 예약하고 `string nickname = 3;`처럼 사용하지 않았던 번호를 준다. 기존 이름도 재사용하지 않으려면 `reserved "age";`로 별도 예약한다. 새 코드가 이전 메시지를 읽는 경우와 이전 코드가 새 메시지를 읽는 경우를 각각 시험한다. 2번은 25가 7비트로 표현되므로 16진수 `19` 한 바이트다. [Protobuf 필드 삭제 안내](https://protobuf.dev/programming-guides/proto3/#deleting)

> 설치 경로와 패키지 명령은 원문 작성 당시 버전에 의존한다. 현재 환경에 설치할 때는 공식 Protobuf 배포/빌드 지침과 사용 중인 OS·컴파일러 버전을 확인한다.

## 원문 출처와 범위

- [145249496 — RPC 실습 환경과 네트워크 콜백](https://lvynote.blog.csdn.net/article/details/145249496) — 본문 확인. 네트워크 콜백 구조를 참고했다.
- [146570726 — Protobuf 이진 인코딩과 JSON 비교](https://lvynote.blog.csdn.net/article/details/146570726) — 본문 확인. Varint와 ZigZag 구분을 정리했다.
- [146535600 — 메시지 정의와 필드](https://lvynote.blog.csdn.net/article/details/146535600) — 본문 확인. 필드 번호와 스키마 설명에 반영했다.
- [145799287 — Protobuf 소개와 환경 설치](https://lvynote.blog.csdn.net/article/details/145799287) — 본문 확인. 설치 환경은 현재 공식 문서로 확인한다. `Person` 계약과 16진수 바이트 예제는 이 장에서 새로 구성했다.
