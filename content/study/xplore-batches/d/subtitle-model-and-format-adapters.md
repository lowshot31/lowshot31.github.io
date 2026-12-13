---
title: "자막 편집기의 내부 모델과 포맷 어댑터"
description: "SRT·ASS 같은 외부 포맷을 공통 Subtitle/Paragraph 모델로 변환하는 구조를 익힌다."
stage: subtitle-model-and-format-adapters
order: 64
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["149300136", "149306275"]
---

# 자막 편집기의 내부 모델과 포맷 어댑터

## 파일 형식과 업무 모델을 분리하기

SRT, WebVTT, ASS는 같은 의미의 자막(시작·종료 시각과 텍스트)을 서로 다르게 기록한다. 한 형식의 구문을 전체 프로그램 기능에 섞으면 형식이 늘 때마다 편집·동기화 코드까지 고쳐야 한다. Subtitle Edit 예시는 외부 텍스트를 공통 `Subtitle`과 `Paragraph` 데이터 모델로 변환하고, 내부 로직은 이 모델만 다루는 구조를 보여 준다.

```text
SRT/ASS/VTT 파일 → 형식별 parser → Subtitle/Paragraph 모델
모델 수정·검증·동기화 → 형식별 serializer → 목적 파일
```

`Paragraph`는 보통 자막 텍스트와 시작·종료 시각을 보관하고 `Subtitle`은 항목의 순서를 보관한다. 포맷 어댑터는 `Decode(text) → model`, `Encode(model) → text` 책임을 가진다.

## parser는 경계 사례를 다룬다

개념 코드의 `split("\n\n")`는 단순한 예다. 실제 파서는 CRLF/LF, 마지막 줄바꿈, 빈 자막 블록, 잘못된 시간 코드, Unicode, 여러 줄 텍스트를 처리해야 한다. 시간을 실수 초가 아니라 정수 밀리초나 tick으로 보관하면 비교와 반올림 정책이 명확해진다.

```csharp
public sealed record Cue(TimeSpan Start, TimeSpan End, string Text);

static bool IsValid(Cue cue) =>
    cue.Start >= TimeSpan.Zero && cue.End > cue.Start;
```

형식 자동 판별은 확장자를 우선 단서로 쓰고 필요할 때 파일 헤더를 검사할 수 있다. 확장자만 믿지 않고 파싱 실패를 호출자에게 설명한다.

## 테스트 설계

- 각 형식별 정상 샘플을 읽어 기대 모델과 비교한다.
- 경계 시간(0, 1ms, 59.999s, 자정 넘어가는 경우)을 검증한다.
- decode→encode→decode 왕복 후 의미가 보존되는지 확인한다.
- 형식 특유의 스타일 등 공통 모델에 없는 정보를 어떻게 보존할지 결정한다.

## 확인 문제와 답

새 WebVTT 포맷을 추가할 때 자막 동기화 알고리즘도 수정해야 하는가?

**답:** 공통 모델이 시작·종료·텍스트를 충분히 표현한다면 포맷 어댑터를 추가하고 parser/serializer 테스트를 확장하는 것이 원칙이다. 해당 포맷에 고유한 메타데이터가 필요하면 모델 확장 여부를 별도로 검토한다.

## 용어

- **도메인 모델:** 프로그램의 업무 개념을 표현하는 내부 구조.
- **파서:** 외부 표현을 내부 구조로 변환하는 구성 요소.
- **직렬화:** 내부 구조를 저장·전달 형식으로 변환하는 과정.
- **왕복 테스트:** 변환 후 다시 읽어 의미가 유지되는지 보는 테스트.

## 원문 출처

- [149300136](https://lvynote.blog.csdn.net/article/details/149300136) — Subtitle/Paragraph 모델과 libse 역할.
- [149306275](https://lvynote.blog.csdn.net/article/details/149306275) — 형식 어댑터, SRT 파싱/인코딩과 새로운 포맷 확장.
