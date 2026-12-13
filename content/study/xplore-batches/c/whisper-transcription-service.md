---
title: "Whisper 전사 서버를 서비스로 분리하기"
description: "whisper.cpp 모델을 독립 HTTP 서비스로 운용하고 API 경계·모델 선택·운영 상태를 설계한다."
stage: whisper-transcription-service
order: 98
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["149281906"]
---

# Whisper 전사 서버를 서비스로 분리하기

회의 요약 파이프라인에서 원본 음성을 텍스트로 바꾸는 ASR은 별도 계산 작업이다. 원문 Meetily 구성은 whisper.cpp 기반 C++ 서버를 Python API 서버와 분리해 실행한다. Python은 오디오를 `/inference` multipart 요청으로 보내고, Whisper 서비스는 모델을 사용해 전사 JSON을 돌려준다. 서비스 경계를 나누면 모델 실행 자원과 요약·저장 로직을 독립적으로 운영할 수 있다.

## 학습 목표

- ASR 서버와 애플리케이션 백엔드의 책임을 나눈다.
- 모델 크기·속도·정확도의 트레이드오프를 이해한다.
- 요청 크기·시간 제한·오류·동시성 제약을 API 계약에 반영한다.
- 서비스 시작 순서와 readiness를 설계한다.

## 1. 전사 서비스 흐름

1. 서비스는 모델 파일을 읽고 지정 host/port에서 요청을 받는다.
2. 백엔드는 음성 파일과 언어·응답 형식을 multipart로 전달한다.
3. whisper.cpp는 음성을 모델로 처리한다.
4. 서비스는 텍스트와 선택적 segment·timestamp 정보를 반환한다.
5. 백엔드는 응답을 검증한 뒤 transcript pipeline에 넘긴다.

```bash
curl http://127.0.0.1:8178/inference \
  -F 'file=@sample.wav' \
  -F 'response_format=json' \
  -F 'language=ko'
```

이 명령은 localhost 예시다. 외부에 서비스 포트를 공개할 때 인증·TLS·요청 크기 상한·접근 제어를 둔다. 전사에는 민감한 음성/개인정보가 포함될 수 있으므로 저장·삭제·외부 모델 전달에 대한 정책을 결정한다.

## 2. 모델과 프로세스 운영

모델 파일은 용량, 메모리 사용, 처리 속도와 인식 품질에 영향을 준다. 대상 하드웨어와 언어, 잡음 환경을 사용해 평가한다. 빌드 스크립트는 소스와 모델을 내려받고 컴파일할 수 있으나, 재현성을 위해 고정 버전/체크섬을 기록하고 기존 빌드 디렉터리를 무조건 삭제하는 동작은 사용자 데이터를 지우지 않는지 확인한다.

백엔드 시작 스크립트가 whisper 프로세스를 띄운 뒤 곧바로 API 서버를 시작한다고 readiness가 확보되는 것은 아니다. health endpoint 또는 제한된 재시도와 명확한 오류를 사용한다. 프로세스 종료 시 자식 서버를 정리하고, 작업별 timeout과 동시 처리량을 제한한다.

## 연습과 답

서버 프로세스는 실행 중이지만 큰 모델 로딩이 아직 끝나지 않았다. 백엔드가 곧바로 전사 요청을 보내면 어떤 문제가 생길까?

**답:** 포트가 열려 있어도 모델이 준비되지 않아 5xx나 연결 오류가 날 수 있다. readiness 검사를 통과한 뒤 트래픽을 받도록 하고 제한 재시도·timeout·실패 상태 표시를 둔다.

## 용어

- **ASR**: 음성 신호를 인식해 텍스트로 바꾸는 자동 음성 인식.
- **whisper.cpp**: Whisper 모델을 C/C++ 환경에서 실행하는 구현.
- **multipart**: 파일과 텍스트 필드를 하나의 HTTP 요청으로 보내는 형식.
- **readiness**: 서비스가 실제 요청을 처리할 준비가 됐는지 나타내는 상태.
- **diarization**: 음성 구간별 발화자를 구분하는 작업.

## 원문에서 확인한 범위

- [Meetily Whisper 전사 서버](https://lvynote.blog.csdn.net/article/details/149281906)
