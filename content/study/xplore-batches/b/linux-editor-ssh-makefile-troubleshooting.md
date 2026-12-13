---
title: "개발 환경 오류 진단: 셸·SSH·Makefile·IntelliSense"
description: 화면 설정 팁부터 Linux 셸·원격 SSH·Makefile 탭 오류·C++ IntelliSense까지 증상과 원인을 분리해 고친다.
stage: developer-workstation
order: 210
kind: 원문 기반 심화 교재
publish: true
source_ids: [144805222, 144609555, 144171846, 144171157, 144163110, 141689603, 140660374]
coverage_status: authored_from_read_bodies
---

# 개발 환경 오류 진단: 셸·SSH·Makefile·IntelliSense

## 해결책보다 증거를 먼저 모은다

이 장은 CSDN에 기록된 작은 환경 문제들을 증상-원인-검증 흐름으로 묶는다. Windows Edge 새 탭 설정, Ubuntu 계정 셸, VS Code Remote-SSH, Makefile의 `missing separator`, Visual Studio IntelliSense는 모두 “편집기 문제”처럼 보여도 실제 원인은 서로 다르다. 재설치나 전체 설정 변경부터 시작하지 말고, 재현 가능한 최소 증상과 로그를 적는다.

## 1. Ubuntu 새 계정이 `$`만 보여 줄 때

원문은 계정의 로그인 셸이 `/bin/sh`로 지정되어 Bash 자동완성·프롬프트와 다르게 보인 사례를 설명한다. 먼저 현재 계정과 셸을 확인한다.

```sh
whoami
getent passwd "$USER"
echo "$SHELL"
```

사용자가 승인된 경우 `chsh -s /bin/bash <username>`로 기존 계정의 셸을 바꾸고 로그아웃 후 재접속한다. root 권한으로 모든 계정의 `/etc/passwd`를 직접 편집하지 않는다. `/etc/default/useradd`의 `SHELL`은 향후 `useradd`로 만드는 계정의 기본값에 영향을 줄 수 있지만 기존 사용자 셸은 바꾸지 않는다. `bash`가 설치됐는지와 경로가 유효한지도 확인한다. 재부팅은 보통 필요하지 않다.

## 2. Remote-SSH 연결과 host key 변경 경고

서버를 재설치하면 SSH 서버 키가 바뀔 수 있다. `REMOTE HOST IDENTIFICATION HAS CHANGED`는 연결 실패 메시지인 동시에 중간자 공격 가능성을 알리는 보안 경고다. 원문은 `ssh-keygen -R`로 기존 항목을 제거한 뒤 다시 연결하는 방법을 보인다. 안전한 절차는 다음과 같다.

1. 관리자 콘솔 등 신뢰된 통로로 새 서버의 지문을 확인한다.
2. 클라이언트가 접속하려는 호스트와 포트가 의도한 서버인지 확인한다.
3. 지문이 확인된 뒤에만 해당 항목을 제거한다.

```sh
ssh-keygen -R '[server.example.com]:2222'
ssh -p 2222 user@server.example.com
```

로그인 실패는 계정명, 포트, 키 경로, 서버의 허용 인증 정책을 순서대로 확인한다. 원문에 나온 `PermitRootLogin yes` 또는 모든 사용자에게 `PasswordAuthentication yes`를 켜는 해결책은 따라 하지 않는다. 일반 사용자와 최소 권한 `sudo`를 사용한다. VS Code에서만 실패하면 먼저 같은 계정·키·포트로 터미널의 `ssh` 접속이 되는지 분리해 본다.

## 3. Makefile `missing separator`

Makefile 레시피 줄은 명령 앞에 탭 문자가 필요하다.

```make
.PHONY: hello
hello:
	@echo "hello"
```

오류가 나면 `hello:` 같은 타깃 정의 다음 줄의 명령이 실제 탭으로 시작하는지 확인한다. VS Code의 “Convert Indentation to Tabs”를 파일 전체에 실행하면 다른 줄의 공백 들여쓰기까지 바뀌어 YAML·Python 등과 같은 파일을 깨뜨릴 수 있다. 필요한 레시피 줄만 고친다. VS Code에서 탭 대신 공백을 삽입하도록 설정한 경우, Makefile 전용 설정/편집기에서 실제 탭을 입력할 수 있게 조정하고 파일 내용을 육안 확인한다.

## 4. C++ C2995와 자동완성

C2995는 함수 템플릿이 중복 정의되었다는 컴파일러 진단이다. 선언과 정의가 여러 translation unit에서 어떻게 포함되는지 확인한다. 템플릿 구현은 일반적으로 사용 지점에서 정의가 보여야 하므로 헤더에 둘 수 있다. 일반 비템플릿 함수 정의를 헤더에 여러 번 넣으면 ODR 위반으로 링크 중복 정의가 생길 수 있다. 특수화·명시적 인스턴스화를 쓸 때는 선언/정의를 한 곳에 두고 프로젝트 구조에 맞춰 관리한다.

원문은 Visual Studio에서 멤버 함수 끝에 `const`를 붙이는 방안도 언급하지만, 이는 클래스 선언과 정의의 const-qualified 시그니처가 서로 맞지 않을 때 필요한 수정일 수 있을 뿐 C2995의 보편적 해결책은 아니다. 오류의 전체 위치와 서명을 비교한다. IntelliSense 자동완성 문제는 실제 컴파일 오류, 헤더 include·빌드 구성, 인덱스 캐시를 구분한다. 빌드가 성공하는지 먼저 확인한 뒤 솔루션 재생성·인덱스 갱신을 시도한다.

## 5. Edge 새 탭과 다운로드 속도 글의 범위

Edge 새 탭에서 검색 엔진 페이지를 열도록 하는 사례는 설정만으로 되지 않아 확장 기능을 사용한 기록이다. 확장 프로그램은 공식 스토어의 게시자와 권한을 확인하고, 브라우저 업데이트 후 호환성을 점검한다. 기본 검색 엔진 변경과 새 탭 페이지 변경은 별개의 설정이다.

바이두 넷디스크(Baidu Netdisk) 글의 본문은 앱에 있는 “최적화 속도” 옵션을 켠 뒤 다운로드 속도가 증가했다고 기록한다. 2MB/s에서 20MB/s로 향상된다는 수치는 개인 환경에서의 주장으로 재현을 보장하지 않는다. 내장 옵션만 확인하고, 출처 불분명한 우회 프로그램이나 스크립트를 설치하지 않는다.

## 연습과 정답

1. 서버를 재설치한 뒤 SSH host key 경고가 떴다. 새 키를 바로 수락해도 되는가?
2. `missing separator` 해결을 위해 파일 전체 들여쓰기를 탭으로 바꾸는 것이 안전한가?
3. C2995가 발생했는데 메서드에 무조건 `const`를 붙이면 해결되는가?

**정답:** 1) 아니다. 새 지문을 신뢰 경로로 검증한다. 2) 아니다. 레시피 명령 줄만 실제 탭으로 고친다. 3) 아니다. 템플릿 정의 중복, 선언과 정의, 시그니처를 진단하고 오류 메시지에 맞게 고친다.

## 용어

- **로그인 셸**: 계정 로그인 시 실행하도록 지정된 셸 프로그램.
- **host key**: SSH 서버가 자신의 신원을 증명하는 공개키.
- **Makefile 레시피**: 타깃을 만들기 위해 실행하는 명령 줄.
- **ODR**: C++ 프로그램 내 정의가 지켜야 하는 One Definition Rule.
- **IntelliSense**: Visual Studio 편집기의 코드 분석·자동완성 엔진.

## 원문 출처

- [144805222 — Edge 새 탭을 검색 페이지로 바꾼 개인 설정 기록](https://lvynote.blog.csdn.net/article/details/144805222)
- [144609555 — C++ C2995 함수 템플릿 중복 정의](https://lvynote.blog.csdn.net/article/details/144609555)
- [144171846 — VS Code Makefile `missing separator`](https://lvynote.blog.csdn.net/article/details/144171846)
- [144171157 — Ubuntu 새 사용자의 로그인 셸과 프롬프트 문제](https://lvynote.blog.csdn.net/article/details/144171157)
- [144163110 — 서버 재설치 후 SSH·VS Code·사용자 설정](https://lvynote.blog.csdn.net/article/details/144163110)
- [141689603 — Baidu Netdisk 내장 속도 최적화 옵션 경험](https://lvynote.blog.csdn.net/article/details/141689603)
- [140660374 — VS 2022 IntelliSense 자동완성 기록](https://lvynote.blog.csdn.net/article/details/140660374)
