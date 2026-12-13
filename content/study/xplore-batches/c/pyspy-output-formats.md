---
title: "프로파일 결과 읽기: Flamegraph, Speedscope와 Chrome Trace"
description: "py-spy가 같은 샘플을 여러 출력으로 바꾸는 이유와 각 시각화 형식의 쓰임을 비교한다."
stage: pyspy-output-formats
order: 95
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["155359170"]
---

# 프로파일 결과 읽기: Flamegraph, Speedscope와 Chrome Trace

프로파일 결과는 샘플을 어디에 집계하고 어떤 관점으로 볼지에 따라 다른 형식으로 표현된다. Flamegraph는 반복 호출 경로의 비중을 빠르게 찾고, Speedscope는 호출 트리와 여러 분석 뷰를 제공하며, Chrome Trace는 시간 순서를 보는 데 유리하다. 텍스트 dump와 실시간 top은 빠른 상태 확인에 적합하다.

## 학습 목표

- Flamegraph의 폭·깊이를 해석한다.
- Speedscope와 Chrome Trace의 차이를 설명한다.
- 문제 질문에 맞는 출력 형식을 선택한다.
- 표본 빈도와 실제 지연 시간의 차이를 기억한다.

## 1. 먼저 진단 질문을 정한다

- **어떤 호출 경로가 기록 샘플에서 자주 나타나는가?** Flamegraph SVG에서 넓은 호출 경로를 탐색한다.
- **호출 트리와 상위 프레임을 상세히 비교하고 싶은가?** Speedscope JSON을 뷰어에 올려 여러 관점으로 확인한다.
- **특정 이벤트 직전·직후의 시간 순서나 지연을 보고 싶은가?** Chrome Trace 형태로 시간선을 분석한다.
- **프로세스가 현재 멈춰 보이는가?** 텍스트 스택 dump로 순간 스택을 본다.
- **부하 중 함수 비중이 어떻게 바뀌는가?** top 형태로 실시간 변화 추세를 관찰한다.

```bash
# 소유자의 허가를 받은 대상 프로세스만 분석
py-spy record --pid "$APP_PID" --format flamegraph --output profile.svg
py-spy record --pid "$APP_PID" --format speedscope --output profile.json
py-spy record --pid "$APP_PID" --format chrometrace --output trace.json
```

출력 옵션은 버전에 따라 명칭이 변할 수 있으므로 `py-spy --help` 및 설치 버전 문서를 확인한다. 프로파일을 외부 서비스에 올릴 때 함수명과 파일 경로 등 민감 정보가 포함되지 않는지 확인한다.

## 2. Flamegraph는 호출 경로를 집계한다

수직 방향은 호출 깊이를, 각 프레임의 가로 폭은 수집된 스택 샘플 가운데 그 경로가 나타난 비중을 뜻한다. 유휴 스레드 포함 여부 같은 수집 설정에 따라 분모가 달라진다. 함수별 CPU 시간이나 호출 한 번의 지연을 직접 측정한 값으로 해석하지 않는다.

Speedscope 계열은 동일 프레임을 인덱싱해 샘플의 호출 프레임 집합을 저장하고, 뷰어에서 left-heavy, call tree, timeline 관점을 제공한다. Chrome Trace는 시간 구간을 다른 브라우저/시스템 추적 이벤트와 나란히 볼 수 있다. 형식마다 표현하는 자료가 달라 단순 시각적 우열로 선택하지 않는다.

## 연습과 답

“함수 A가 전체 CPU 시간의 대부분을 쓴 것 같다”는 가설을 처음 확인하려 한다. 어떤 형식으로 시작하고 무엇을 확인할까?

**답:** Flamegraph에서 A가 포함된 넓은 경로와 자식 함수를 찾아 시작한다. 동일한 대표 부하에서 반복 기록하고, 시간 순서 문제나 외부 이벤트와 상관을 볼 필요가 있으면 Chrome Trace로 보완한다. 샘플 비중을 실제 요청 지연이라고 단정하지 않는다.

## 용어

- **Flamegraph**: 호출 스택을 샘플 비중에 따라 계층형 막대로 나타낸 시각화.
- **Speedscope**: 프로파일 샘플을 여러 뷰로 탐색하는 도구와 JSON 형식.
- **Chrome Trace**: 이벤트를 시간축에 배치해 실행 순서를 살피는 추적 형식.
- **표본 비중**: 전체 샘플 중 특정 함수/호출 경로가 나타난 비율.

## 원문에서 확인한 범위

- [py-spy 출력 형식](https://lvynote.blog.csdn.net/article/details/155359170)
