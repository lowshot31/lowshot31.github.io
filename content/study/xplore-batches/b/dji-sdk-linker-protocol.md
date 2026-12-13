---
title: DJI Onboard SDK의 Linker와 패킷 프로토콜
description: SDK의 Linker가 통신 채널·패킷·라우팅을 관리하는 방식과 프레임 검증의 경계를 학습한다.
stage: dji-sdk-linker-protocol
order: 42
kind: 원문 기반 심화 교재
publish: true
source_ids: [154083127, 154083280]
coverage_status: authored_from_read_bodies
---

# DJI Onboard SDK의 Linker와 패킷 프로토콜

이 장은 X-Plore의 Linker 설명과 Open Protocol 설명을 읽고, 응용 API 호출이 기체와 통신하는 경로를 다시 구성한다. 대상은 DJI Onboard SDK를 이해하기 위한 개념 학습이다. 제품·기체·SDK 버전에 따라 실제 전송 채널, 프레임 형식, 암호 방식은 다를 수 있으므로 원문 예시를 임의의 기체에 적용하지 않는다.

## 1. 통신 경로의 계층

응용 프로그램은 보통 `startTakeoffSync()` 같은 SDK의 상위 API를 호출한다. Linker는 응용과 기체 사이의 통신을 관리하며, Open Protocol은 데이터를 프레임으로 표현하는 규칙을 정한다.

```text
애플리케이션의 상위 API
        ↓
Vehicle 및 기능 모듈
        ↓
Linker: 채널·전송·ACK·재시도·암복호화·라우팅
        ↓
Open Protocol: 프레임과 명령/응답 데이터 규칙
        ↓
UART / USB 등 실제 채널
        ↓
기체의 비행 컨트롤러
```

수신 경로는 반대 방향이다. 바이트 스트림을 프레임으로 복원하고, 길이와 체크값을 확인한 뒤, 해당 명령이나 모듈의 응답 처리기로 전달한다. 이 계층 분리는 각 애플리케이션 모듈이 UART 바이트 처리나 재전송 규칙을 매번 직접 구현하지 않도록 돕는다.

## 2. Linker가 맡는 책임

원문은 Linker의 책임을 채널 관리, 패킷 전송과 ACK, 암·복호화, 모듈 라우팅으로 설명한다. 예를 들어 SDK의 초기화 도우미가 Linker와 장치 연결을 준비하고 `Vehicle` 객체에 연결하는 흐름을 보여 준다. 동기식 전송은 응답을 기다리는 호출에, 비동기식 전송은 콜백 등으로 나중에 결과를 받는 호출에 적합할 수 있다. 실제 API 지원 방식과 타임아웃 의미는 SDK 문서로 확인한다.

학습할 때는 “Linker가 모든 것을 안전하게 해결해 준다”고 간주하기보다 다음 책임 경계를 확인한다.

- 장치가 연결되었는가, 연결이 끊겼을 때 재연결은 누가 담당하는가?
- 요청에 대응하는 ACK/응답을 어떤 식별자로 연결하는가?
- 중복 응답, 지연 응답, 재전송은 애플리케이션에서 어떻게 보이는가?
- 어느 API가 키를 설정하며, 키 원문은 로그나 저장소에 남지 않는가?
- 응답 데이터는 어느 기능 모듈에 전달되는가?

## 3. 프레임 구조를 파싱하는 순서

Open Protocol 원문은 프레임 시작 표시(SOF), 길이와 세션·명령 식별자 등을 담는 헤더, 헤더 검사값, 명령 ID, 데이터 페이로드, 선택적인 암호화/패딩, 페이로드 검사값을 개념적으로 나눈다. 프레임의 실제 바이트 오프셋과 엔디안은 SDK의 공식 구조 정의를 기준으로 해야 한다.

바이트 스트림 파서는 다음 단계처럼 경계를 검증해야 한다.

1. 입력 버퍼에서 프레임 시작 후보를 찾는다.
2. 고정 헤더 길이만큼 데이터를 모은다.
3. 선언한 전체 길이가 최소 프레임보다 크고 최대 허용 크기보다 작은지 검사한다.
4. 프레임 전체가 들어올 때까지 기다린다. 조각난 입력을 즉시 오류로 처리하지 않는다.
5. 헤더/프레임 무결성 검사를 한다.
6. SDK 규칙에 따라 인증·복호화하고, 명령 ID와 세션 정보를 확인한다.
7. 애플리케이션 데이터 형식과 범위를 검증한 후 알맞은 처리기로 넘긴다.
8. 오류가 나면 정해진 복구 정책으로 재동기화한다.

원문에는 SOF 예와 CRC16/CRC32 검사, 암호화 옵션, 손상된 입력 스트림 복구 아이디어가 나온다. 이것은 개념 요약이며, 해당 DJI SDK의 실제 상수·필드·검사 순서를 재현한 규격이 아니다.

```cpp
// 학습용 의사 코드: 실제 Open Protocol 구현이 아님
ParseResult parse_frame(ByteBuffer& input) {
    if (!input.find_frame_start()) return ParseResult::NeedMoreData;
    if (!input.has_fixed_header()) return ParseResult::NeedMoreData;

    Header h = decode_header(input);
    if (h.length < minimum_frame_size || h.length > configured_max_frame_size)
        return ParseResult::RejectAndResync;
    if (!input.has_bytes(h.length)) return ParseResult::NeedMoreData;
    if (!verify_protocol_integrity(input.first(h.length)))
        return ParseResult::RejectAndResync;

    return dispatch_after_sdk_security_checks(input.first(h.length));
}
```

## 4. CRC와 암호화가 보장하는 것

CRC는 전송 중 우발적으로 바뀐 비트나 손상된 프레임을 발견하는 데 쓰는 오류 검출 코드다. 공격자가 메시지와 CRC를 함께 다시 계산할 수 있으므로, CRC만으로 송신자를 인증하거나 변조 공격을 막을 수 없다. 암호화 역시 그 자체만으로 변조를 탐지하지 않는다. 기밀성, 무결성, 인증은 각각 구분해 설계해야 한다.

원문 코드 축약 예시는 AES-256-ECB 계열 호출을 언급한다. ECB는 일반적인 신규 설계에서 권장할 안전한 기본값이 아니며, 인증 없는 암호화를 정당화하는 근거로 삼으면 안 된다. 제품과 SDK가 요구하는 보안 프로토콜을 사용하고, 암호 모드·nonce/IV·인증 태그·키 수명주기는 공식 구현에 맡긴다. 키를 소스 코드에 하드코딩하거나 디버그 로그에 남기지 않는다. 이 장은 패킷 암호화 코드를 직접 작성하게 안내하지 않는다.

## 5. 학습용 요청/응답 모델

실제 기체 프로토콜과 분리해서, 애플리케이션 관점의 요청 식별과 검증을 모델링할 수 있다.

```cpp
struct PendingRequest {
    uint32_t sequence;
    CommandId command;
    Deadline deadline;
};

void on_response(const Frame& frame) {
    if (!frame.integrity_ok()) return reject(frame, "damaged frame");
    if (!frame.authenticated()) return reject(frame, "not authenticated");

    auto pending = requests.find(frame.sequence());
    if (pending == requests.end()) return ignore_or_log_unknown_response(frame);
    if (pending->second.command != frame.command()) return reject(frame, "mismatched command");
    if (clock.now() > pending->second.deadline) return reject(frame, "late response");

    deliver_to_registered_handler(frame);
}
```

이 코드는 프로토콜 설계에서 요청·응답 상관관계와 시간 제한을 고려하는 법을 보여 주는 예다. 원문에 있는 실제 DJI SDK 타입이나 알고리즘이 아니다.

## 실습: 프레임 수신 시나리오

바이트 스트림이 `SOF + header(length=80) + payload + checksum`의 일부만 포함한 채 한 번에 30바이트씩 도착한다. 파서는 첫 청크에서 무엇을 해야 하는가? 두 번째 청크가 도착한 뒤 선언 길이가 설정한 최대 프레임 길이보다 크다면 어떻게 해야 하는가?

**해설:** 첫 청크가 고정 헤더 또는 전체 프레임보다 짧으면 버퍼에 보관하고 추가 데이터를 기다린다. 선언 길이가 정책상 최대값보다 크다면 그 길이만큼 무작정 할당하지 말고 프레임을 거부한 뒤 정해 둔 재동기화 절차로 돌아간다. CRC가 맞더라도 인증/명령 ID/필드 범위 검증은 별도 단계다.

## 연습 문제와 정답

1. Linker와 Open Protocol의 역할을 구분하라.
2. 프레임 길이 필드를 검증 없이 메모리 할당에 사용하면 어떤 위험이 있는가?
3. CRC가 맞으면 발신자가 신뢰할 수 있다고 결론 내려도 되는가?
4. 원문에서 언급한 블록 암호 호출을 새 통신 프로토콜의 설계 근거로 복사해도 되는가?
5. 늦게 도착한 응답이 현재 요청의 응답처럼 처리되는 것을 막는 데 어떤 메타데이터가 도움이 되는가?

**정답:** 1) Linker는 채널·전송·재시도·암복호화·라우팅 등 SDK 통신의 운영을 맡고, 프로토콜은 메시지 프레임 표현과 해석 규칙을 정한다. 2) 공격적/손상된 값으로 과도한 메모리 할당이나 범위 초과 읽기가 생길 수 있다. 3) 아니다. CRC는 오류 검출용이며 인증·변조 방지 증명이 아니다. 4) 안 된다. 공식 SDK 보안 설계를 쓰고 버전별 규격을 확인한다. 5) 시퀀스/세션 식별자, 명령 ID, 마감 시간 등을 함께 검증한다.

## 용어집

| 용어 | 뜻 |
|---|---|
| Linker | SDK 애플리케이션과 기체 통신을 이어 주는 하위 계층 구성요소 |
| Open Protocol | 기체와 SDK 사이에서 명령·응답 프레임을 표현하는 규칙 |
| SOF | 프레임 시작을 식별하는 시작 표시 |
| Payload | 명령별 인수나 응답값이 담기는 데이터 영역 |
| ACK | 요청 수신·처리 여부를 알리는 확인 응답 |
| CRC | 전송 중 우발 오류를 검출하는 순환 중복 검사값 |
| 프레이밍 | 바이트 스트림에서 메시지 경계를 찾아 프레임 단위로 나누는 과정 |
| 재동기화 | 손상/유실 후 다음 유효 프레임 시작을 다시 찾는 처리 |
| 인증 암호화 | 기밀성뿐 아니라 메시지 변조 여부도 검증하는 암호 방식 |

## 원문 출처와 범위

- [Linker — 통신 채널, 라우팅, 재시도, 키 설정 개요 (ID 154083127)](https://lvynote.blog.csdn.net/article/details/154083127) — 본문 전체를 확인.
- [Open Protocol — 프레임 구성 및 단순화한 패킷 검증 코드 (ID 154083280)](https://lvynote.blog.csdn.net/article/details/154083280) — 본문 전체를 확인.

설명과 실습 코드는 원문 개념을 토대로 새로 작성했다. 원문은 일부 구현을 생략하며 패킷 필드 설명과 암호 예시는 구현 규격/보안 검토가 아니다. 실제 연동에서는 사용 기체와 SDK 버전의 공식 문서·소스·보안 가이드를 기준으로 한다.
