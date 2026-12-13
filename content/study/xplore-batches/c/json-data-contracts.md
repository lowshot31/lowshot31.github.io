---
title: "JSON 데이터 계약: 객체·배열·직렬화의 경계"
description: "사람이 읽는 표기와 프로그램이 소비하는 데이터 계약을 구분하고 파싱 오류를 다룬다."
stage: json-data-contracts
order: 112
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["145291977"]
---

# JSON 데이터 계약: 객체·배열·직렬화의 경계

JSON은 JavaScript 문법에서 시작했지만, 지금은 언어에 종속되지 않는 데이터 교환 형식이다. 객체는 중괄호, 배열은 대괄호로 표현하며 문자열·숫자·불리언·null·배열·객체를 값으로 담을 수 있다. 핵심은 JSON 파일이 프로그램의 객체 그 자체가 아니라, 객체를 텍스트로 표현한 **전송 계약**이라는 점이다.

## 구조와 타입

객체의 키는 반드시 큰따옴표로 감싼 문자열이어야 한다. 값에 작은따옴표, undefined, 주석, 마지막 원소 뒤 쉼표를 쓰면 표준 JSON이 아니다. JSON을 받는 쪽은 파싱한 뒤에도 필수 필드와 타입을 검증해야 한다. 파싱 성공은 구조가 문법적으로 유효하다는 뜻일 뿐, 업무 규칙까지 만족한다는 뜻은 아니다.

## worked example: 안전하게 파싱하기

    import json

    raw = '{"device":"speaker","volume":35,"muted":false}'
    data = json.loads(raw)

    if not isinstance(data, dict):
        raise ValueError("최상위 값은 객체여야 합니다")
    if not isinstance(data.get("device"), str) or not data["device"].strip():
        raise ValueError("device는 비어 있지 않은 문자열이어야 합니다")
    if type(data.get("volume")) is not int:
        raise ValueError("volume은 정수여야 합니다")
    if not 0 <= data["volume"] <= 100:
        raise ValueError("volume 범위는 0~100입니다")
    if type(data.get("muted")) is not bool:
        raise ValueError("muted는 불리언이어야 합니다")

    print(data["device"], data["volume"])

이 검증은 세 단계다. loads는 텍스트 문법을 검사하고, dict 검사는 최상위 구조를 확인하며, 마지막 검사는 도메인 범위를 보장한다. JSON은 XML처럼 태그를 반복하지 않아 간결하지만, 스키마가 없으면 필드 규칙을 별도 문서나 검증기로 관리해야 한다.

JSON과 MQTT, NoSQL은 경쟁 관계가 아니다. JSON은 메시지의 표현 방식이고 MQTT는 메시지를 전달하는 프로토콜이며, NoSQL은 데이터를 저장하는 시스템이다. 하나의 JSON payload를 MQTT로 보내고 서버에서 검증한 뒤 데이터베이스에 저장할 수 있다.

## 연습

{"name":"Alice","age":"25"}에서 나이는 숫자일까 문자열일까? 문자열이다. API에서 숫자를 기대한다면 송신자가 타입을 바꾸거나 수신 경계에서 명시적으로 변환·검증해야 한다. 묵시 변환은 입력 오류를 감추기 쉽다.

## 용어

- **직렬화**: 구조화된 값을 전송·저장 가능한 표현으로 바꾸는 일.
- **역직렬화**: 표현을 읽어 구조화된 값으로 복원하는 일.
- **스키마**: 필드 이름, 타입, 필수 여부, 허용 범위를 정의한 계약.
- **payload**: 프로토콜 메시지가 운반하는 실제 데이터.
