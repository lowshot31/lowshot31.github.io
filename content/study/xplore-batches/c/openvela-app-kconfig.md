---
title: "OpenVela 앱 추가와 Kconfig 기반 빌드 선택"
description: "Hello World, LVGL 음악 앱, Kconfig와 Make/CMake 연결을 통해 NuttX 앱이 시스템에 포함되는 과정을 배운다."
stage: openvela-app-kconfig
order: 109
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["150558888", "150534913", "149860164"]
---

# OpenVela 앱 추가와 Kconfig 기반 빌드 선택

임베디드 앱은 소스 파일 하나를 작성하는 것으로 완성되지 않는다. Kconfig가 기능을 선택하고 .config가 빌드 설정을 저장하며, CMake/Make 통합이 앱을 빌드 목록에 넣고 보드 구성과 실행 환경이 실제 실행을 결정한다. OpenVela Hello World와 LVGL music player 글은 앱 구조와 설정 통합의 연결을 보여준다.

## 학습 목표

- Kconfig, menuconfig, .config의 역할을 구별한다.
- 앱 소스·빌드 규칙·Kconfig 등록의 관계를 이해한다.
- 앱 선택이 컴파일 산출물과 런타임 실행에 미치는 영향을 추적한다.
- 보드별 구성과 빌드 명령을 재현 가능하게 기록한다.

## 1. Kconfig는 선택 가능한 기능을 선언한다

Kconfig는 사용자가 menuconfig에서 선택할 항목을 선언한다. bool/tristate/string/int/hex 같은 타입과 prompt, depends on, default 등을 정의할 수 있다. menu는 항목을 그룹화하고 choice는 배타 선택을 표현한다. menuconfig 항목 아래 if 조건으로 하위 옵션이 표시되는 조건을 구성한다. menuconfig는 그 항목을 편집하는 도구이고 결과는 .config에 저장된다.

    config EXAMPLES_HELLO
        bool "Hello world example"
        default n

    if EXAMPLES_HELLO
    config EXAMPLES_HELLO_PRIORITY
        int "Task priority"
        default 100
    endif

설정 기호가 활성 상태여도 앱이 실제 빌드에 포함되려면 Kconfig와 빌드 시스템 양쪽에서 연결되어야 한다. 이름 충돌과 잘못된 depends on 조건을 확인한다.

## 2. 앱 코드를 빌드 그래프에 넣는다

OpenVela Hello World 예시는 C 소스와 Kconfig, CMakeLists, Makefile/Make.defs를 둔다. Kconfig가 선택을 표현하고 CMake 또는 Make 통합이 해당 선택을 빌드 시스템에 등록한다. 앱은 보드 defconfig나 menuconfig에서 enable한 후 전체 시스템 이미지와 함께 빌드되고, emulator/target에서 실행된다.

실행 확인은 “컴파일 성공”과 별도다. 앱 이름이 이미지에 포함됐는지, target에서 명령으로 시작되는지, 예상 출력이 나오는지 확인한다. SDK와 보드 설정을 명시해 다른 개발자가 동일한 구성으로 재현하도록 한다.

## 3. LVGL 음악 앱을 구성 요소로 나눈다

원문 음악 앱은 music_player의 상태/UI, audio_ctl 재생, Wi-Fi 관리, 리소스와 JSON 구성으로 나뉜다. UI는 재생 상태를 보여주고 audio backend가 WAV 출력과 pause/stop을 실행한다. 리소스 누락과 Wi-Fi 연결 실패를 사용자에게 드러내고, playback 상태·볼륨·목록을 한 곳에서 관리한다. 하드웨어 요구와 화면 해상도는 프로젝트 문서에 기록한다.

## 연습과 답

Kconfig에서 앱을 켰지만 실행 파일이 빌드되지 않는다. 어떤 두 지점을 점검할까?

**답:** Kconfig 심볼이 실제 보드 .config에 켜졌는지 확인하고, CMake/Make가 같은 심볼을 조건으로 앱 소스와 등록 경로를 빌드에 포함하는지 확인한다. 그 다음 빌드 로그와 이미지/런타임 등록을 각각 점검한다.

## 용어

- **Kconfig**: 선택 가능한 기능 및 의존성을 선언하는 구성 언어.
- **menuconfig**: Kconfig 항목을 탐색·수정하는 텍스트 UI 도구.
- **.config**: 이번 빌드에서 선택한 설정값 파일.
- **defconfig**: 보드/제품의 기본 설정 프리셋.
- **build graph**: 소스와 의존성, 조건에서 생성되는 빌드 관계.

## 원문에서 확인한 범위

- [OpenVela LVGL 음악 플레이어 구조](https://lvynote.blog.csdn.net/article/details/150558888)
- [Kconfig와 menuconfig 기본 문법](https://lvynote.blog.csdn.net/article/details/150534913)
- [OpenVela Hello World 빌드 통합](https://lvynote.blog.csdn.net/article/details/149860164)
