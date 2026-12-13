---
title: "PyQt와 ffplay로 비동기 동영상 플레이어 구성하기"
description: "GUI 스레드, 백그라운드 프로세스, Qt signal/slot, 영상 프레임 처리와 종료 상태를 분리한다."
stage: pyqt-ffplay-player
order: 96
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["154123026"]
---

# PyQt와 ffplay로 비동기 동영상 플레이어 구성하기

GUI 이벤트 스레드에서 외부 플레이어를 기다리거나 프레임 전체를 처리하면 버튼과 창이 멈춘다. 원문 프로젝트는 ffplay를 자식 프로세스로 실행하고 OpenCV로 마지막 프레임을 추출하며, PyQt signal로 재생 완료·중지·오류를 UI에 전달한다. 핵심은 subprocess, 작업 스레드, Qt GUI 사이에 안전한 경계를 두는 것이다.

## 학습 목표

- 외부 플레이어 프로세스의 시작·정지·종료를 관리한다.
- worker thread에서 오래 걸리는 작업을 분리한다.
- Qt signal/slot으로 GUI 갱신을 메인 스레드에 전달한다.
- 마지막 프레임과 임시 파일의 정리 실패를 처리한다.

## 구성 요소

- **Player/Controller**: ffplay 프로세스와 stop event를 관리한다.
- **Worker**: 영상 메타데이터와 마지막 프레임을 처리하고 상태를 방출한다.
- **Signals**: 완료·오류·중지·이미지 준비 이벤트를 UI로 전달한다.
- **Window**: 버튼과 상태를 표시하고 신호를 받아 화면을 바꾼다.

```python
from PyQt5.QtCore import QObject, pyqtSignal
import subprocess

class PlaybackWorker(QObject):
    completed = pyqtSignal(str)
    failed = pyqtSignal(str)

    def __init__(self, video_path: str):
        super().__init__()
        self.video_path = video_path
        self.process = None

    def run(self):
        try:
            # 인자 배열을 사용해 shell 문자열 삽입을 막는다.
            self.process = subprocess.Popen(
                ["ffplay", "-autoexit", self.video_path],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            code = self.process.wait()
            if code == 0:
                self.completed.emit(self.video_path)
            else:
                self.failed.emit(f"ffplay 종료 코드: {code}")
        except OSError as exc:
            self.failed.emit(str(exc))
```

실제 Qt 앱에서는 worker 객체를 `QThread`로 옮긴다. 성공하거나 실패하면 종료 신호를 보내 스레드를 정리한다. 이 예제는 종료 코드만 사용하므로 표준 오류를 폐기한다. 로그를 표시한다면 실행 중에 계속 읽는다. `wait()` 중인 worker에는 중지 슬롯을 큐로 보내도 그 슬롯을 바로 실행할 수 없다. 중지 기능이 필요하면 `QProcess`의 비동기 신호, `terminate()`와 타임아웃을 사용하는 컨트롤러로 프로세스를 관리한다.

## 마지막 프레임·창 동기화

원문은 OpenCV에서 마지막 프레임을 읽고 파일로 저장한 뒤 Qt 이미지 창에 표시하고 재생이 끝나면 정리하는 흐름을 보인다. 프레임 수를 알 수 없는 컨테이너도 있으므로 프레임 탐색 실패를 처리한다. 재생 완료를 stderr 문자열 패턴만으로 추정하면 FFmpeg 버전·로캘에 취약하다. 가능하면 프로세스 종료 코드, 명시적인 완료 상태, 영상 메타데이터를 기준으로 판단한다. 임시 이미지와 playlist 파일은 성공·오류·취소 모든 경로에서 제거한다.

## 연습과 답

ffplay가 오류 출력 pipe에 계속 쓰지만 UI가 로그를 읽지 않는다. 어떤 문제가 생길 수 있는가?

**답:** OS pipe buffer가 가득 차면 자식 프로세스의 쓰기가 막히고 종료하지 않을 수 있다. 별도 스레드/비동기 읽기로 소비하거나, 필요하지 않다면 출력을 안전하게 버린다.

## 용어

- **subprocess**: 애플리케이션이 별도로 실행해 제어하는 자식 프로세스.
- **signal/slot**: Qt 객체 간 이벤트 통신 메커니즘.
- **worker thread**: GUI 외부에서 오래 걸리는 작업을 수행하는 스레드.
- **backpressure**: 출력/작업을 소비하지 못할 때 생산이 막히는 현상.

## 원문에서 확인한 범위

- [PyQt5·ffplay 영상 플레이어](https://lvynote.blog.csdn.net/article/details/154123026)
