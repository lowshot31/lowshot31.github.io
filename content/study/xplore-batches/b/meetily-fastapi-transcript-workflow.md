---
title: 회의 전사 FastAPI 처리 흐름과 API 계약
description: 전사 제출·Pydantic 검증·백그라운드 처리·작업 상태 조회와 자동 API 문서의 책임을 연결한다.
stage: fastapi-backend
order: 213
kind: 원문 기반 심화 교재
publish: true
source_ids: [148833104]
coverage_status: authored_from_read_bodies
---

# 회의 전사 FastAPI 처리 흐름과 API 계약

## 회의 요약 API의 경계

원문은 Meetily의 회의 전사 시스템을 사례로, 프런트엔드 요청을 FastAPI 서버가 받아 텍스트 요약 파이프라인으로 넘기는 과정을 설명한다. 예시에는 `/process-transcript`에 POST로 전사 텍스트·모델 이름·회의 ID·분할 크기와 겹침 범위를 보내고, 즉시 `process_id`를 돌려준 뒤 처리 상태/결과를 별도 조회하는 패턴이 나온다.

요청·응답 데이터 모델이 계약을 만든다. Pydantic 모델은 필드 타입과 기본값을 검증한다. API 문서에는 메서드, 경로, JSON 필수 항목, 응답 스키마, 오류 코드를 함께 적는다.

```python
from pydantic import BaseModel, Field, model_validator

MAX_TRANSCRIPT_CHARS = 100_000
MAX_CHUNK_SIZE = 5_000
MAX_CHUNKS_PER_REQUEST = 64

class TranscriptRequest(BaseModel):
    text: str = Field(min_length=1, max_length=MAX_TRANSCRIPT_CHARS)
    model: str
    chunk_size: int = Field(default=5000, gt=0, le=MAX_CHUNK_SIZE)
    overlap: int = Field(default=500, ge=0)

    @model_validator(mode="after")
    def validate_chunk_budget(self):
        step = self.chunk_size - self.overlap
        if step <= 0:
            raise ValueError("overlap must be smaller than chunk_size")
        remaining = max(0, len(self.text) - self.chunk_size)
        chunk_count = 1 + (remaining + step - 1) // step
        if chunk_count > MAX_CHUNKS_PER_REQUEST:
            raise ValueError("transcript would create too many chunks")
        return self
```

이 학습 예시는 문자를 기준으로 조각을 자른다. 첫 청크 뒤에 남은 길이를 `청크 크기 - 겹침 길이`로 나눈 값을 올림하면 추가 청크 수가 된다. 실제 분할기도 같은 폭으로 시작점을 옮기고, 현재 청크가 문자열 끝에 도달하면 종료한다. 토큰 기준 분할기를 사용한다면 검증도 그 토크나이저와 단위를 사용해야 한다. 예시의 상한은 학습용이다. 실제 서버는 HTTP 요청 크기, 허용 모델, 모델별 토큰과 출력 예산, 재시도 정책까지 정한다. 회의 ID는 아래 경로 매개변수로 받는다. [Pydantic 검증기 문서](https://pydantic.dev/docs/validation/latest/concepts/validators/)

## 긴 작업은 접수와 처리를 나눈다

회의 전체를 처리하는 동안 HTTP 요청을 붙들어 두는 대신, 서버는 접수 ID를 반환하고 처리를 백그라운드 작업·큐·worker에 맡길 수 있다. 이후 클라이언트는 상태 조회 API에서 `queued`, `running`, `completed`, `failed` 같은 상태와 결과를 확인한다.

```text
POST /meetings/{meeting_id}/transcripts → 입력·작업량 검증 및 회의 접근 확인
                                       → 큐 등록 성공 → 202 + {process_id}
GET  /processes/{process_id} → 연결된 회의 접근 확인 → 상태 및 결과/오류
```

접수할 때 요청자의 회의 접근 권한을 확인하고, 작업에 회의 ID와 요청자 ID를 저장한다. 상태나 결과를 조회할 때도 현재 요청자가 연결된 회의에 접근할 수 있는지 다시 검사한다. 작업 ID의 추측 난이도로 권한 확인을 대신할 수 없다.

원문은 FastAPI `BackgroundTasks`로 작업을 예약하는 단순 예를 포함한다. 이 방식은 단일 서버의 짧은 작업에 적합하지만, 서버 프로세스가 종료되면 작업이 유실될 수 있고 다중 인스턴스 조정·재시도·장기 작업 내구성은 제공하지 않는다. 중요한 작업은 영속 큐와 데이터베이스 상태 기록, 중복 요청 방지 키, 실패 재처리 전략을 둔다. API는 내부 예외 문자열을 그대로 클라이언트에 노출하지 말고 안전한 오류 코드·추적 ID를 반환한다.

## API 문서: 정적 안내와 동적 스키마

프로젝트 README/API_DOCUMENTATION.md는 개발자용 절차와 예제를 설명하고, FastAPI의 OpenAPI/Swagger UI(`/docs`)는 코드의 라우트·Pydantic 모델을 바탕으로 생성된 인터랙티브 스키마다. 두 문서는 역할이 다르다. 정적 문서는 배포·인증·운영 정책을 설명하고, 자동 문서는 실제 스키마·경로와 일치하는지 확인한다.

원문에 등장하는 API 경로, 모델 공급자, 포트, 설정 키는 해당 글의 시점과 설명 사례다. 공개 저장소 코드와 실제 실행 환경을 별도로 대조하지 않았으므로, 그대로 현재 제품의 구현 사실로 단정하지 않는다. 비밀 API 키를 `config.yaml`에 평문으로 커밋하지 않고 환경 변수나 secret manager를 사용한다.

## 실습 및 확인

접근 권한이 있는 계정으로 회의 전사 텍스트를 전송하고 `process_id`를 받는다. 같은 작업 ID로 권한이 없는 두 번째 계정에서 상태와 요약 본문을 읽을 수 없는지 확인한다. 예시에서 10,000자, 청크 5,000자, 겹침 4,999자를 보내면 5,001청크가 필요해 64개 상한을 넘는다. API가 가짜 큐에 등록을 시도하기 전에 요청을 거절하고 큐가 비어 있는지 검증한다. 같은 텍스트와 500자 겹침은 3청크로 승인될 수 있다. 빈 입력, 문자 상한 초과, 겹친 발화의 중복 요약도 검증한다.

## 연습과 답

1. 20분짜리 전사를 `BackgroundTasks` 한 번에 맡기면 어떤 내구성 위험이 있는가?
2. API가 작업 ID를 반환한 뒤 프런트엔드가 결과를 얻으려면 무엇이 추가로 필요한가?
3. OpenAPI가 생성된다고 운영 설치·재시도 지침까지 자동으로 생기는가?

**정답:** 1) 서버 프로세스 종료·재배포 때 작업이 사라질 수 있다. 2) 상태/결과 조회 엔드포인트 또는 완료 이벤트/콜백이 필요하다. 3) 아니다. 배포·운영 문서는 별도로 작성한다.

## 용어

- **Pydantic**: Python 타입 선언 기반 데이터 파싱·검증 라이브러리.
- **OpenAPI**: HTTP API 계약을 기계가 읽을 수 있게 표현하는 규격.
- **BackgroundTasks**: 응답을 반환한 뒤 같은 애플리케이션 프로세스에서 실행하는 간단한 작업 기능.
- **작업 큐**: 처리할 일을 영속화해 worker가 가져가도록 하는 시스템.
- **멱등성 키**: 동일 요청 재시도 시 중복 작업을 막는 식별자.

## 원문 출처

- [148833104 — Meetily API 게이트웨이와 전사 처리 문서](https://lvynote.blog.csdn.net/article/details/148833104)
