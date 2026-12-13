---
title: "C++ GoogleTest 입문: 테스트, 단언과 실행"
description: "C++ 테스트 프레임워크를 빌드하고 실패 단언의 차이, 테스트 케이스 구성과 CI 연결을 익힌다."
stage: cpp-google-test
order: 93
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["146916815"]
---

# C++ GoogleTest 입문: 테스트, 단언과 실행

GoogleTest는 C++ 코드를 위한 xUnit 계열 테스트 프레임워크다. 테스트 함수는 `TEST(suite, name)`으로 등록하고, 테스트 실행기가 자동 발견해 수행한다. 비교 단언은 기대값과 실제값을 비교하며, 실패했을 때 현재 테스트를 즉시 중단할지 다른 검증도 이어갈지 구분한다.

## 학습 목표

- 테스트 suite와 case를 선언한다.
- `ASSERT_*`와 `EXPECT_*`의 실행 차이를 설명한다.
- 동작을 여러 입력·경계·오류 조건으로 검증한다.
- 테스트 바이너리를 빌드 및 실행하고 CI에 연결한다.

## 시작하기

GoogleTest를 프로젝트 의존성에 포함한 뒤 테스트 대상 라이브러리와 테스트를 연결한다. 오래된 문서처럼 저장소를 직접 빌드해 정적 라이브러리를 복사할 수도 있지만, 유지보수 프로젝트는 CMake의 `FetchContent`, 패키지 매니저 또는 프로젝트가 이미 쓰는 의존성 관리 방식을 우선한다. C++ 표준과 GoogleTest 버전 호환성은 프로젝트 설정에서 확인한다.

```cpp
#include <gtest/gtest.h>

int add(int a, int b) { return a + b; }

TEST(AddTest, HandlesPositiveAndNegativeInputs) {
    EXPECT_EQ(add(2, 3), 5);
    EXPECT_EQ(add(-2, -1), -3);
    EXPECT_EQ(add(1, -3), -2);
}

int main(int argc, char** argv) {
    ::testing::InitGoogleTest(&argc, argv);
    return RUN_ALL_TESTS();
}
```

대부분의 프로젝트는 `gtest_main`을 링크해 직접 main을 작성하지 않는다. 예시는 테스트 등록과 runner 호출 원리를 보여준다. 실제 `add`가 오버플로 가능하다면 입력 범위와 자료형 계약을 먼저 정의해야 한다.

## ASSERT와 EXPECT

`EXPECT_EQ` 실패는 현재 테스트를 실패 처리하지만 다음 assertion도 실행한다. `ASSERT_EQ` 실패는 현재 테스트 함수만 즉시 중단한다. 이후 코드가 선행 조건에 의존하면 ASSERT로 잘못된 상태 접근을 막는다. 여러 독립 검증을 모아 진단하려면 EXPECT가 적절하다.

| 선택 | 적절한 상황 |
|---|---|
| `ASSERT_*` | 포인터/리소스 생성이 실패해 뒤 단계가 안전하지 않음 |
| `EXPECT_*` | 독립된 여러 속성에서 실패 정보를 한 번에 보고 싶음 |

테스트는 좋은 이름, 한 목적, 명확한 준비·실행·검증 흐름을 가진다. 특정 예시뿐 아니라 경계값과 실패 조건을 더한다. 시간·파일·네트워크 의존은 테스트마다 격리하고 정리한다.

## 실습과 답

`parse()`가 잘못된 입력에서 null을 반환한다. 거부 사례와 올바른 입력에서 크기가 3인 사례를 어떻게 검증하는가?

**답:** 거부 사례는 `EXPECT_EQ(obj, nullptr)`로 끝낸다. 올바른 입력을 검증하는 별도 사례에서는 `ASSERT_NE(obj, nullptr)`로 객체가 있을 때만 다음 줄을 실행하게 하고 `EXPECT_EQ(obj->size(), 3)`으로 크기를 확인한다. `EXPECT_NE`를 사용하면 비교 실패 후에도 다음 줄이 실행된다.

## 용어

- **test suite**: 관련 테스트 케이스를 묶는 이름 공간/그룹.
- **test case**: 하나의 독립 동작 검증 단위.
- **assertion**: 기대 조건과 실제 결과를 비교하는 검증 문장.
- **테스트 runner**: 테스트 탐색·실행·결과 출력을 담당하는 도구.

## 원문에서 확인한 범위

- [GoogleTest 설치, TEST, ASSERT/EXPECT](https://lvynote.blog.csdn.net/article/details/146916815)
