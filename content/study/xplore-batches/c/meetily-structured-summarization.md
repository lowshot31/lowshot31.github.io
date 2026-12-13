---
title: "Meetily 회의 요약: Pydantic 구조와 중첩 분할 처리"
description: "긴 전사문을 겹치는 청크로 나누고 모델 출력을 검증·집계하는 구조화 AI 파이프라인을 설계한다."
stage: meetily-structured-summarization
order: 97
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["149257280", "149257497", "149280017"]
---

# Meetily 회의 요약: Pydantic 구조와 중첩 분할 처리

회의 요약은 단락 하나가 아니라 섹션, 결정, 마감일, 할 일처럼 화면과 후속 작업에서 쓰일 구조 데이터다. 원문 Meetily 글은 Pydantic 모델로 출력 계약을 정의하고, 긴 전사를 겹치는 청크로 나눈 뒤 각 청크를 Pydantic-AI Agent에 보내고, 결과를 모아 최종 응답을 만드는 흐름을 설명한다.

## 학습 목표

- 중첩 Pydantic 모델이 API 계약을 어떻게 표현하는지 설명한다.
- 긴 텍스트 분할에서 overlap이 경계 정보를 보존하는 원리를 안다.
- 모델 출력 검증, 재시도, 부분 실패를 설계한다.
- 중복 결과를 통합하고 출처 정보를 유지한다.

## 1. 데이터 모델은 출력의 계약이다

원문 모델은 `Block`을 가장 작은 단위로 두고 `Section`이 block 목록을 포함하며, `SummaryResponse`가 여러 섹션·할 일·결정을 묶는 구조를 만든다. 타입과 필수 필드는 입력이 예상 스키마에 맞는지 검사할 수 있다. API가 이 모델을 반환하면 UI와 저장 계층이 임의 문자열 대신 필드 단위로 데이터를 다룬다.

```python
from pydantic import BaseModel, Field

class ActionItem(BaseModel):
    task: str
    owner: str | None = None
    due_date: str | None = None

class MeetingSummary(BaseModel):
    summary: str
    decisions: list[str] = Field(default_factory=list)
    actions: list[ActionItem] = Field(default_factory=list)
```

스키마는 자료형만이 아니라 신뢰 범위도 표현해야 한다. 모델이 추측한 담당자·날짜를 사실처럼 저장하지 않도록 근거 구간, confidence, 누락 상태를 둘 수 있다. API에 공개하는 필드 이름은 버전 관리하고, 저장·화면 코드가 같은 계약을 사용하도록 한다.

## 2. 청크 크기와 겹침을 조절한다

텍스트가 모델 문맥 한계를 넘으면 청크 크기 `chunk_size`로 자르고, 다음 시작 위치를 `chunk_size - overlap`만큼 이동한다. 겹침은 문장이나 행동 항목이 경계에서 잘려 누락되는 위험을 낮추지만 토큰 비용과 중복 결과를 늘린다. `overlap >= chunk_size`면 진행 폭이 0 이하가 되므로 입력 검증이 필요하다.

```python
def make_chunks(text: str, chunk_size: int, overlap: int) -> list[str]:
    if chunk_size <= 0 or overlap < 0 or overlap >= chunk_size:
        raise ValueError("0 <= overlap < chunk_size 조건이 필요합니다")
    step = chunk_size - overlap
    chunks = []
    for start in range(0, len(text), step):
        end = start + chunk_size
        chunks.append(text[start:end])
        if end >= len(text):
            break
    return chunks

assert make_chunks("abcdef", 4, 2) == ["abcd", "cdef"]
assert make_chunks("", 4, 2) == []
```

실제 문서에서는 문자 수와 모델 token 수가 같지 않다. 토큰 기반 분할을 검토하고, 문장·화자 턴 경계를 우선해 자르면 의미가 더 잘 보존된다. 시간 정보와 청크 순번을 메타데이터로 유지한다.

## 3. Agent 결과를 검증하고 집계한다

원문 Pydantic-AI 예시는 공급자별 모델 connector를 고르고 `result_type`으로 스키마 출력을 요구하며, 파싱 오류에 재시도를 설정한다. 현재 라이브러리 버전은 `result_type` 등 API 명칭이 변했을 수 있어 설치 버전의 문서를 확인한다. 구조화 결과가 검증되어도 의미의 진실성이 증명된 것은 아니다. 빈 값·근거 없는 문장·중복 항목을 후처리하고 모델 오류와 스키마 오류를 구분한다.

청크별 결과를 합칠 때 겹치는 구간에서 같은 action/decision이 반복될 수 있다. 정규화된 텍스트만으로 중복 제거하면 실제 다른 항목을 합칠 수 있으므로, 원문 구간·시간·담당자 같은 증거를 함께 사용한다. 외부 모델로 전사문을 보낼 때 사용자 동의, 데이터 보존, 비밀정보 마스킹을 검토한다.

## 실습과 답

청크 A의 마지막 문장과 청크 B의 첫 문장에 “금요일까지 배포 계획 공유”가 반복 추출됐다. 어떻게 합칠까?

**답:** 인접 청크의 겹치는 원문 범위를 저장하고, 문장 정규화·시간/화자·담당자 등 근거를 비교해 동일 항목 가능성을 판단한다. 통합 후 어떤 원문 구간에서 추출했는지 남기고, 애매하면 자동으로 덮어쓰지 않는다.

## 용어

- **스키마**: 데이터 필드·형태·검증 규칙을 정의한 계약.
- **청크**: 모델에 나누어 전달하는 텍스트 조각.
- **overlap**: 인접 청크 사이에 반복 포함하는 문맥 범위.
- **구조화 출력**: 자유 텍스트 대신 정해진 데이터 모델로 생성한 결과.
- **집계**: 청크별 추출 결과를 최종 문서 구조로 모으는 단계.

## 원문에서 확인한 범위

- [Meetily SummaryResponse와 Pydantic 모델](https://lvynote.blog.csdn.net/article/details/149257280)
- [전사 청크 처리와 집계](https://lvynote.blog.csdn.net/article/details/149257497)
- [Pydantic-AI Agent와 여러 모델 추상화](https://lvynote.blog.csdn.net/article/details/149280017)
