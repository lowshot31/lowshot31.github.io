---
title: "OpenVela 구성에서 펌웨어까지: Kconfig와 빌드 파이프라인"
description: "기능 선택이 전처리·컴파일·링크·이미지 변환으로 이어지는 흐름을 따라간다."
stage: openvela-kconfig-build-pipeline
order: 114
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["148606729", "148607550"]
---

# OpenVela 구성에서 펌웨어까지: Kconfig와 빌드 파이프라인

임베디드 OS는 모든 드라이버와 기능을 항상 포함할 수 없다. 보드마다 메모리와 주변 장치가 다르기 때문이다. OpenVela 문서에서 Kconfig는 기능과 매개변수를 선택하는 구성 인터페이스이고, 빌드 시스템은 선택을 실제 실행 이미지로 바꾼다.

## Kconfig는 메뉴이자 의존성 모델

bool, tristate, string, int 등으로 설정 타입을 정하고 default, depends on, 조건 블록으로 유효한 조합을 제한한다. 설정 결과는 .config에 기록되며, 코드에서 참조할 CONFIG_* 정의를 통해 config.h로도 이어진다. select 같은 강제 선택은 의존성 의미를 분명히 이해한 뒤 사용해야 한다.

## 빌드의 단계

1. 전처리가 include와 조건부 컴파일을 처리한다.
2. 컴파일러와 어셈블러가 소스 파일을 목적 파일로 바꾼다.
3. ar가 관련 목적 파일을 정적 라이브러리로 묶을 수 있다.
4. 링커가 심볼과 라이브러리를 결합해 실행 파일을 만든다.
5. objcopy 등 도구가 기기 로더에 맞는 .bin, .hex, .srec 이미지를 만든다.

Make와 CMake는 이 절차와 의존 파일을 자동화한다. 드라이버 코드도 단순히 디렉터리에 존재한다고 빌드되는 것이 아니라, Kconfig 설정·빌드 스크립트·보드 구성이 연결되어야 한다.

## worked example: 선택 기능을 빌드에 연결하기

    if(CONFIG_EXAMPLES_HELLO)
      nuttx_add_application(
        NAME "${CONFIG_EXAMPLES_HELLO_PROGNAME}"
        SRCS hello_main.c
        STACKSIZE ${CONFIG_EXAMPLES_HELLO_STACKSIZE}
        PRIORITY ${CONFIG_EXAMPLES_HELLO_PRIORITY}
      )
    endif()

설정이 꺼져 있으면 해당 앱을 등록하지 않는다. 설정이 켜져 있으면 Kconfig가 제공한 이름·스택 크기·우선순위가 빌드 정의로 전달된다. 장애를 조사할 때는 .config에서 선택 여부를 보고, 생성 설정 헤더와 빌드 로그에서 컴파일 대상·링크 심볼을 추적한다.

## 연습과 답

옵션을 켰는데 실행 파일에 앱이 없다면 어디를 볼까? 실제 .config 값, 애플리케이션의 Kconfig 연결, CMake/Make 조건, 소스 등록과 링크 결과 순서로 확인한다. 옵션 이름만 코드에 적혀 있다고 빌드에 자동 포함되지는 않는다.

## 용어

- **Kconfig**: 기능과 설정값 및 의존성을 선언하는 시스템.
- **목적 파일**: 컴파일 결과인 개별 오브젝트 파일.
- **링크**: 오브젝트와 라이브러리의 심볼 참조를 결합하는 단계.
- **펌웨어 이미지**: 대상 보드의 부트·플래시 도구가 소비할 최종 파일.
