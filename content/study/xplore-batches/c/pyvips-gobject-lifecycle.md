---
title: "pyvips와 GObject: C 객체 수명과 GLib 신호"
description: "Python wrapper와 C 참조 카운팅의 연결, GObject 속성·신호를 사용한 이벤트 전달을 이해한다."
stage: pyvips-gobject-lifecycle
order: 110
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["148740486"]
---

# pyvips와 GObject: C 객체 수명과 GLib 신호

pyvips의 Python Image 객체는 libvips C 객체를 감싸는 wrapper다. Python garbage collection과 C 쪽 GObject reference count가 어떻게 연결되는지 이해하면 이미지 처리 객체의 수명과 진행 callback을 예측할 수 있다. 원문은 Image·Source·Target·Operation이 GObject를 기반으로 하며 참조 수, 속성, 신호를 사용한다고 설명한다.

## 학습 목표

- Python wrapper와 C 객체의 수명을 구분한다.
- reference count가 0이 될 때 자원이 해제되는 과정을 설명한다.
- GObject 신호를 처리 진행에 연결한다.
- view/callback으로 객체를 오래 붙잡을 때의 수명 위험을 안다.

## 1. 두 메모리 관리 모델을 연결한다

Python wrapper가 libvips pointer를 소유하면 wrapper가 살아 있는 동안 C 객체의 참조가 유지되어야 한다. wrapper 소멸 시 정리 callback이 g_object_unref를 수행한다. 다른 객체가 동일한 C 객체를 계속 참조한다면 참조 수가 남아 해제되지 않는다. Python 변수를 복사하는 것과 C pointer의 추가 참조가 항상 같은 동작이라고 가정하지 말고 binding 계약을 확인한다.

    Image 생성 → C GObject 참조 확보
    Python wrapper 사용 중 → native object 유효
    wrapper 및 관련 참조 종료 → unref
    참조 수 0 → native 메모리 정리

함수에서 파생 이미지 객체를 반환하면 반환된 wrapper는 호출 종료 후에도 참조를 유지한다. 오류 경로에서도 임시 native resource가 누수되지 않는지 확인한다.

## 2. 신호와 property

GObject signal은 처리 시작·진행·완료 같은 사건을 콜백에 알린다. 출력 이미지에 `set_progress(True)`를 호출하고 `signal_connect("eval", callback)`으로 진행 콜백을 연결한다. libvips는 지연 평가를 사용하므로 이미지 연산만 연결하면 계산이 바로 실행되지 않을 수 있다. `write_to_memory()`나 저장처럼 결과를 소비하는 작업을 실행해 신호를 관찰한다. [pyvips 신호 예제](https://libvips.github.io/pyvips/intro.html)

진행 callback은 UI나 로그에 상태를 보낼 때 사용할 수 있지만 무거운 callback은 처리 자체를 느리게 한다. 객체 정리 전 callback disconnect가 필요한지 wrapper 문서에서 확인하고, callback이 대상 객체를 강하게 참조해 순환 구조를 만들지 점검한다.

## 실습과 답

Python 함수 안에서 만든 이미지의 wrapper가 반환되지 않고 지역 변수로만 남는다. 함수가 끝난 뒤 native image 메모리가 언제 해제될까?

**답:** 해당 Python wrapper와 다른 모든 참조가 종료되어 binding의 정리 callback이 실행되고 GObject 참조 수가 0이 될 때 해제된다. 명시적 메모리 예측이 필요하면 wrapper와 파생 객체의 소유권 관계를 확인한다.

## 용어

- **GObject**: GLib 기반 C 객체 시스템.
- **reference count**: 객체를 가리키는 소유/참조 수.
- **g_object_ref/unref**: native 객체 참조 수를 올리거나 내리는 함수.
- **signal**: 객체 사건을 callback으로 전달하는 이벤트 메커니즘.
- **GValue**: GLib에서 여러 런타임 타입 값을 전달하는 일반 컨테이너.
- **wrapper**: native 객체를 다른 언어 객체로 감싸는 바인딩 계층.

## 원문에서 확인한 범위

- [pyvips GObject 참조 관리·signal·GValue](https://lvynote.blog.csdn.net/article/details/148740486)
