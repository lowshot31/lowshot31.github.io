---
title: Python 의존성에서 Docker 실행 환경까지
description: requirements.txt와 Conda 환경, 네이티브 라이브러리, Docker 이미지 빌드와 카메라·GUI 권한을 구분한다.
stage: python-deployment
order: 211
kind: 원문 기반 심화 교재
publish: true
source_ids: [153072168]
coverage_status: authored_from_read_bodies
---

# Python 의존성에서 Docker 실행 환경까지

## 의존성 목록은 실행 가능한 계약이다

GazeTracking 예제는 OpenCV로 카메라와 이미지를 처리하고, Dlib으로 얼굴·눈을 감지하며, NumPy로 배열 연산을 한다. 이런 외부 컴포넌트가 프로젝트의 의존성이다. Python 패키지와 OS 라이브러리는 서로 다른 설치 층에 있을 수 있다. Dlib처럼 Python 바인딩 아래에 C/C++ 빌드 도구·헤더 라이브러리가 필요한 패키지도 있다.

`requirements.txt`는 pip가 설치할 Python 배포판과 버전 제약을 기록한다. `environment.yml`은 Conda 환경 이름·Python 버전·채널·패키지를 함께 지정할 수 있다.

```sh
python -m venv .venv
# 활성화 후
python -m pip install -r requirements.txt
python -m pip check
python example.py
```

팀이 Conda를 쓰면 `conda env create -f environment.yml`로 새 환경을 만들고 활성화한다. 오래된 핀(예: 과거 NumPy/OpenCV 버전)은 현재 Python·OS와 호환된다는 보장이 없으므로, 프로젝트가 검증한 조합과 lockfile을 확인한다. `pip install`은 requirements에 적힌 것만 자동 설치하며 시스템 수준의 Boost·CMake 등을 언제나 모두 해결해 주는 것은 아니다.

## Docker가 고정하는 것과 고정하지 않는 것

Dockerfile은 기반 이미지, OS 패키지, Python, 애플리케이션 코드를 이미지로 조합하는 선언이다. 이미지는 읽기 중심 템플릿이고 컨테이너는 그 이미지의 실행 인스턴스다. 이미지를 빌드하면 반복 가능한 환경을 만들기 쉬워지지만, `latest` 태그·외부 패키지 버전·비밀 키·외부 장치는 그대로 변할 수 있으므로 진정한 재현성에는 버전 고정, 검증된 베이스, 빌드 기록이 필요하다.

```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN python -m pip install --no-cache-dir -r requirements.txt
COPY . .
CMD ["python", "example.py"]
```

이 예는 CPU/헤드리스 앱의 단순한 구조다. 원문은 Ubuntu 기반에 OpenCV GUI 시스템 라이브러리를 설치하고 `/dev/video0` 장치 및 X11 소켓을 공유하는 실행 예를 보인다. 카메라 장치와 GUI는 격리 경계를 명시적으로 열어야 한다.

```sh
docker build -t gaze-demo:local .
docker run --rm --device=/dev/video0 gaze-demo:local
```

그래픽 화면 공유는 X11/Wayland·호스트 OS에 따라 달라진다. `xhost local:root` 또는 X11 소켓 마운트는 화면 접근 권한을 넓힐 수 있어, 출처를 모르는 컨테이너에는 적용하지 않는다. 컨테이너가 root로 실행되도록 두거나 광범위한 장치 권한을 주지 말고 필요한 장치만 지정한다. Windows/macOS에서 Linux의 `/dev/video0` 경로를 그대로 쓸 수 있다고 가정하지 않는다.

## 연습과 답

1. `requirements.txt`에 `dlib`가 있으면 네이티브 빌드 도구도 자동으로 보장되는가?
2. 컨테이너 이미지가 있으면 카메라가 자동으로 컨테이너 안에 나타나는가?
3. `xhost local:root`를 영구 허용해도 되는가?

**정답:** 1) 아니다. Python 패키지와 시스템 헤더·빌드 도구 의존성을 따로 관리한다. 2) 아니다. 호스트 OS에 맞춰 필요한 장치만 명시적으로 연결한다. 3) 피한다. 필요한 사용자·세션 범위로 제한하고 사용 후 접근을 닫는다.

## 용어

- **의존성**: 프로젝트가 실행·빌드에 필요로 하는 외부 라이브러리나 도구.
- **가상 환경**: 프로젝트별 Python 패키지 집합을 분리하는 환경.
- **Dockerfile**: 이미지를 만드는 단계와 설정을 기록한 선언 파일.
- **이미지/컨테이너**: 실행 환경 템플릿 / 그 템플릿의 실행 인스턴스.
- **네이티브 의존성**: Python 바깥의 OS 라이브러리·헤더·컴파일 도구.

## 원문 출처

- [153072168 — GazeTracking 의존성 관리와 Docker 실행 환경](https://lvynote.blog.csdn.net/article/details/153072168)
