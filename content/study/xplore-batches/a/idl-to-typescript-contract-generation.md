---
title: "IDL에서 TypeScript API 클라이언트 생성하기"
description: "Thrift IDL을 공동 계약으로 삼아 서버와 프런트엔드 코드를 생성하고 검증하는 흐름을 익힌다."
stage: idl-to-typescript-contract-generation
order: 94
publish: true
source_ids: [149807842]
sources-read: [149807842]
coverage_status: authored_from_read_body
---

# IDL에서 TypeScript API 클라이언트 생성하기

## 학습 목표

IDL(인터페이스 정의 언어)이 API 요청·응답 구조를 어떻게 공유하는지 이해하고, 하나의 Thrift 정의에서 Go 서버 코드와 TypeScript 인터페이스·클라이언트를 생성하는 예를 따라간다. TypeScript의 타입과 HTTP 요청의 기본 개념을 알고 있으면 좋다.

## 수작업 타입 동기화의 문제

백엔드가 `modelID`를 반환하는데 프런트엔드가 `modelId`로 가정하거나, 숫자형 ID를 문자열처럼 다루면 런타임에서 오류가 난다. 양쪽 타입 정의를 사람이 따로 관리하면 API가 바뀔 때 한쪽이 갱신되지 않을 수 있다. 원문은 Coze Loop의 사례에서 Apache Thrift를 IDL로 사용하고, 서비스·구조체와 API 경로 메타데이터를 함께 선언한다고 설명한다. [원문 ID 149807842](https://lvynote.blog.csdn.net/article/details/149807842)

```thrift
struct ListModelsRequest {
  1: required i64 workspaceID
}

struct Model {
  1: required string modelID
  2: required string name
  3: optional string description
}

service LLMManageService {
  ListModelsResponse ListModels(1: ListModelsRequest req)
    (api.post="/llm/v1/models/list")
}
```

위 코드는 원문 구조를 축약한 학습 예시다. Thrift IDL의 정확한 필드 문법과 annotation은 사용 중인 컴파일러·플러그인 규격에 맞춰야 한다.

## 생성 파이프라인

원문은 동일 IDL을 기준으로 백엔드 Hertz/Kitex 도구가 Go 타입·HTTP 처리기·내부 RPC 코드를 만들고, 프런트엔드 `idl2ts` 도구가 TypeScript 타입과 클라이언트 함수를 생성하는 흐름을 소개한다. 일반 개발자는 생성 파일을 직접 편집하지 않고 생성된 함수를 import해 쓴다.

```text
.thrift 원본 계약
 ├─ backend generator → Go 모델·handler·RPC stub
 └─ frontend generator → TS 요청/응답 타입·API client
       → 코드 생성 확인 → typecheck·테스트 → 빌드
```

원문에 나온 Coze Loop 내부 경로와 명령(`pnpm run gen:idl`)은 해당 저장소 구성의 사례다. 다른 버전이나 프로젝트에 그대로 적용되는 범용 명령은 아니다. 생성 코드가 타입 오류를 줄여도, API 의미·권한·실제 서버 호환성을 자동으로 증명하지는 않는다.

## 실무에서 추가할 검증

1. IDL 변경을 서버와 클라이언트에서 함께 리뷰한다.
2. 생성 도구·버전을 잠금 파일 또는 빌드 환경에 고정한다.
3. CI에서 생성 결과가 저장소와 일치하는지 검사한다.
4. 필수/선택 필드, enum 확장, 기본값, 호환성 정책을 테스트한다.
5. mock만 믿지 말고 실제 handler 계약 테스트도 실행한다.

## 연습과 답

1. IDL에서 필드를 optional에서 required로 바꾸면 어떤 호환성 질문을 해야 할까?  
   **답:** 기존 클라이언트가 그 필드를 보내지 않는지, 서버가 구버전 요청을 처리하는지, 배포 순서에서 구·신 버전이 동시에 실행되는지 확인한다.
2. 생성 코드를 수동으로 고치면 위험한 이유는?  
   **답:** 다음 생성 때 변경이 사라지고, IDL과 런타임 계약이 서로 다른 상태가 될 수 있다.
3. 컴파일 성공이 서버 API 정상 동작의 증거가 아닌 이유는?  
   **답:** 컴파일은 로컬 타입 관계를 점검할 뿐 네트워크 경로, 인증, 서버 버전과 비즈니스 로직을 실행해 검증하지 않는다.

## 용어집

- **IDL**: 서비스 메서드와 데이터 형식을 언어에 독립적으로 선언하는 계약 언어.
- **코드 생성기**: IDL과 설정에서 언어별 타입·클라이언트·서버 보일러플레이트를 생성하는 도구.
- **계약 테스트**: 호출자와 제공자가 같은 요청·응답 규칙을 지키는지 확인하는 테스트.
- **하위 호환성**: 새 버전이 기존 사용자의 요청이나 데이터를 계속 처리할 수 있는 성질.
- **스텁(stub)**: 원격 서비스와 통신하는 코드의 생성된 클라이언트 또는 서버 틀.

## 출처·범위

렌더링된 원문 전체와 CC BY-SA 4.0 표기를 확인했다. 프런트엔드·백엔드 생성기와 Coze Loop의 파일 위치는 원문 사례이며, 최신 저장소에서 재검증하지 않았다. 본문은 원문을 길게 복사하지 않고 일반화한 한국어 학습용 설명과 예제를 제공한다.
