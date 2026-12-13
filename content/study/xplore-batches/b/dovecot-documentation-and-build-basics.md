---
title: Dovecot 문서 찾기와 소스 빌드 흐름
description: README·INSTALL의 역할, Autotools configure/make 순서, 설치 경로와 운영 서버에서 피해야 할 실수를 학습한다.
stage: linux-build
order: 212
kind: 원문 기반 심화 교재
publish: true
source_ids: [151116864]
coverage_status: authored_from_read_bodies
---

# Dovecot 문서 찾기와 소스 빌드 흐름

## 먼저 공식 문서의 버전과 목적을 확인한다

Dovecot은 IMAP/POP3 서비스 등을 제공하는 메일 서버 프로젝트다. 원문은 README와 INSTALL이 공식 온라인 문서, 설치 절차, 메일링 리스트를 안내하는 방식을 설명한 뒤 Autotools 기반 소스 빌드 흐름을 소개한다. 설치 옵션과 의존성은 Dovecot 버전·배포판에 따라 달라질 수 있으므로 `doc.dovecot.org`에서 사용하는 버전과 맞는 설치 지침을 선택한다.

README는 프로젝트의 목적·빠른 진입점을 제공하고, INSTALL은 직접 빌드 시 필요한 도구와 설정을 보충한다. 문서의 배포판 패키지 설치와 소스 빌드 절차가 다를 수 있다. 일반 운영 환경에서는 패키지 저장소가 제공하는 관리된 패키지를 우선 검토한다.

## `configure`, `make`, `make install`

Autotools를 사용하는 소프트웨어의 전형적인 순서는 다음과 같다.

```sh
./configure --prefix="$HOME/opt/dovecot"
make -j"$(nproc)"
make check
make install
```

- `configure`: 컴파일러와 라이브러리를 확인해 Makefile을 생성한다.
- `make`: 소스 파일을 컴파일·링크한다.
- `make check`: 프로젝트가 제공하는 테스트를 실행한다(지원 시).
- `make install`: 지정 prefix 경로에 바이너리와 파일을 설치한다.

원문은 기본 `/usr/local`에 설치하고 `sudo make install`을 쓰는 예시를 든다. 시스템 디렉터리에 직접 설치하면 OS 패키지 관리자와 파일이 충돌하거나 제거 추적이 어렵다. 테스트 환경에서는 사용자 prefix를 사용하고, 운영은 배포판 패키지/컨테이너/정식 절차에 따라 설치·롤백을 관리한다. 직접 설치가 정말 필요할 때만 관리자 권한을 쓰고, `make install`이 쓰는 파일 목록을 확인한다.

Git 소스에는 `configure` 스크립트가 없을 수 있어 저장소가 안내하는 `./autogen.sh` 또는 `autoreconf` 단계가 추가될 수 있다. 임의로 스크립트를 실행하기 전에 저장소의 신뢰성과 의존성, 지원 버전을 확인한다. OpenSSL이 비표준 경로에 있으면 `CPPFLAGS=-I...`와 `LDFLAGS=-L...`를 일시 설정해 헤더·라이브러리 탐색 경로를 지정할 수 있다. 환경 변수와 실제 링크 결과를 빌드 로그에서 검증한다.

## 연습과 답

1. `make`가 성공했는데 프로그램이 실행되지 않는다. `make`와 `make install`의 차이는?
2. 시스템 `/usr/local`에 시험판을 설치하려 한다. 어떻게 위험을 낮추나?
3. `configure`가 OpenSSL을 찾지 못하면 어떤 정보가 도움이 되는가?

**정답:** 1) `make`는 빌드 산출물을 만들고, `make install`은 설치 경로로 복사한다. 2) 사용자 prefix나 일회성 VM/컨테이너를 사용하고, 설치·삭제 파일을 추적한다. 3) OpenSSL 버전과 헤더·라이브러리 경로, configure 출력 및 링크 오류를 확인한다.

## 용어

- **Autotools**: C/C++ 프로젝트에서 configure 스크립트와 Makefile을 생성하는 빌드 도구 집합.
- **prefix**: 설치 파일을 배치할 기준 디렉터리.
- **CPPFLAGS**: 전처리·헤더 탐색에 전달하는 컴파일 옵션.
- **LDFLAGS**: 링커가 라이브러리를 찾고 연결하는 옵션.

## 원문 출처

- [151116864 — Dovecot 문서·설치·빌드 흐름](https://lvynote.blog.csdn.net/article/details/151116864)
