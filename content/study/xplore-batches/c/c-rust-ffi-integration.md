---
title: "C 저장소에 Rust 도구를 점진적으로 붙이기"
description: "MCUboot의 -sys crate와 FFI를 사례로 기존 C 핵심을 보존하며 Rust 테스트·시뮬레이터를 통합한다."
stage: c-rust-ffi-integration
order: 105
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["155424165"]
---

# C 저장소에 Rust 도구를 점진적으로 붙이기

C 코드를 한 번에 Rust로 다시 쓰지 않고 시뮬레이터·테스트 도구부터 Rust로 추가할 수 있다. 원문 MCUboot 사례는 부트로더 핵심은 C로 유지하고 bootsim과 mcuboot-sys crate를 workspace로 관리한다. build.rs의 cc crate는 C를 빌드하고 extern C 경계에서 Rust가 API를 호출한다.

## 학습 목표

- Rust workspace와 -sys crate의 역할을 설명한다.
- FFI 타입·소유권·오류 경계를 이해한다.
- 안정적인 C ABI를 유지하며 점진적으로 도입하는 이점을 평가한다.
- unsafe 전제와 재현 가능한 빌드를 준비한다.

## 구성 흐름

    Cargo workspace
      ├─ bootsim: 시뮬레이터·도구·테스트를 작성하는 Rust 계층
      └─ mcuboot-sys: C 빌드와 낮은 수준의 extern C 선언
           └─ 기존 MCUboot C 코드

-sys crate는 낮은 수준 binding을 두고 별도 safe wrapper는 포인터, 길이, 소유권, 오류 코드를 감춘다. 원문은 FFI 공동 빌드를 설명한다. 정확한 binding 생성 방식은 저장소 버전과 build.rs 구현에서 확인한다.

개념 예시에서 C ABI 함수를 부를 때는 unsafe 구간의 호출 전제를 확인한다. 실제 MCUboot 함수명을 예시로 가장하지 않는다. FFI에서는 repr(C), 헤더/선언 일치, 데이터 수명, thread safety, panic/exception 경계, allocator 소유권을 검토하고 모든 unsafe 구간의 전제를 문서화한다.

## 도구 계층부터 시작하는 이유

검증된 C 부트 로직은 유지하고 Rust의 Cargo 의존성 관리·테스트·모델링 능력을 시뮬레이터와 도구에 쓸 수 있다. 기존 코드와 검증 범위를 보존하면서 통합 위험을 낮춘다. 동시에 C/Rust 빌드 환경, dependency/license audit, cross compilation, linker 설정도 유지해야 한다.

## 실습과 답

Rust wrapper가 C 함수에 버퍼를 잠시 전달했는데 C가 포인터를 저장해 나중에 쓴다. 안전한가?

**답:** 아니다. Rust slice 수명이 끝난 뒤 C가 dangling pointer를 읽을 수 있다. 동기적으로 사용하고 보관하지 않는 계약이 확인되지 않으면 소유 버퍼·복사·명시적 해제 API를 설계한다.

## 용어

- **FFI**: 서로 다른 언어가 함수·자료를 교환하는 인터페이스.
- **C ABI**: C 호출 규약과 자료 배치의 호환 규칙.
- **-sys crate**: 외부 시스템 라이브러리를 낮은 수준으로 감싸는 Rust crate 관례.
- **workspace**: Cargo 패키지를 한 저장소에서 공동 관리하는 구성.
- **unsafe contract**: 안전성을 위해 caller가 지킬 전제 조건.

## 원문에서 확인한 범위

- [MCUboot 저장소의 C/Rust FFI 통합](https://lvynote.blog.csdn.net/article/details/155424165)
