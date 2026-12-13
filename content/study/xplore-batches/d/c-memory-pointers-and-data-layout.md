---
title: "C 메모리 모델: 포인터·수명·표현·구조체"
description: "스택 프레임부터 문자열·동적 메모리·정수/실수 표현과 구조체 정렬까지 예제로 점검한다."
stage: c-memory-pointers-and-data-layout
order: 115
kind: 원문 기반 실습 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["146281266", "138570193", "136834259", "136965040", "137048022", "137246202", "137275226", "137350203", "137438082"]
---

# C 메모리 모델: 포인터·수명·표현·구조체

이 장은 C 입문 원문 아홉 편의 내용을 안전 중심으로 재구성한다. 정의되지 않은 동작은 컴파일러·최적화 수준에 따라 결과가 달라질 수 있으므로 “내 컴퓨터에서 돌아간다”는 것이 올바름을 보장하지 않는다.

## 1. 호출 스택과 함수 프레임

함수 호출이 진행될 때 실행 환경은 매개변수, 반환 지점, 지역 변수, 저장할 레지스터 등 필요한 상태를 관리한다. 이를 설명하기 위해 스택 프레임이라는 모델을 쓴다. 함수가 반환하면 지역 변수의 수명은 끝나며 그 주소를 저장해 계속 사용하면 안 된다.

```c
int *bad(void) {
    int local = 7;
    return &local;  // 잘못됨: 반환 뒤 local의 수명은 끝난다.
}
```

실제 ABI에서 프레임 레이아웃과 스택 방향은 플랫폼·컴파일러에 달려 있다. C 표준 코드의 논리를 특정 CPU의 그림과 동일시하지 않는다.

## 2. 포인터·배열·문자열

포인터는 객체의 주소를 담는 값이며 `sizeof(pointer)`는 포인터 자체의 크기를 반환한다. 배열과 포인터는 식에서 자주 연결되지만 같은 형식은 아니다. 배열 이름이 포인터처럼 변환되는 여러 문맥이 있어도 `sizeof(array)`와 `sizeof(pointer)`의 결과는 다를 수 있다.

```c
int values[4] = {3, 5, 8, 13};
int *p = values;
size_t count = sizeof values / sizeof values[0];  // 배열 범위에서만 배열 전체 크기 계산
```

포인터 산술은 배열의 원소 범위 안과 one-past 포인터까지의 제한을 지켜야 한다. 널 종료 C 문자열은 유효한 버퍼 안의 `\0`을 찾아 읽는다. `strlen`은 종료 문자를 세지 않으며, 목적지 버퍼 크기를 모르는 `strcpy`·`strcat`은 쉽게 오버플로를 만든다. 입력 길이와 버퍼 용량을 함께 관리하고, 가능한 경우 길이 인자를 받는 안전한 API 또는 더 높은 수준의 문자열 추상화를 사용한다.

`memcpy`는 두 메모리 영역이 겹치면 사용할 수 없고, 겹침 가능성이 있으면 `memmove`를 선택한다. 둘 다 전달한 바이트 수가 유효한 읽기·쓰기 영역 안에 있어야 한다.

```c
char text[] = "hello";
memmove(text + 1, text, 4); // 겹치는 영역 이동: 결과는 "hhell"과 널 종료 유지
```

## 3. 동적 메모리와 소유권

`malloc`은 초기화되지 않은 저장 공간을 반환하거나 실패 시 `NULL`을 돌려준다. `calloc`은 바이트를 0으로 초기화하고, `realloc`은 블록 위치를 바꿀 수 있다. `free` 뒤에는 해당 블록을 읽거나 해제하면 안 된다. 대표 오류는 누수, 이중 해제, use-after-free, 범위 초과, NULL 역참조다.

```c
int *items = malloc(10 * sizeof *items);
if (items == NULL) return EXIT_FAILURE;

/* ... items[0]부터 items[9]까지만 사용 ... */
free(items);
items = NULL;  // 이 변수의 후속 오용을 줄이는 방어. 다른 별칭은 그대로 위험하다.
```

`realloc`은 임시 포인터로 받아야 실패 시 기존 블록을 잃지 않는다.

```c
int *grown = realloc(items, 20 * sizeof *items);
if (grown != NULL) items = grown;
```

유연 배열 멤버를 가진 구조체는 마지막 멤버를 동적 확장 배열로 두어 한 블록에 헤더와 원소를 함께 저장할 수 있다. 크기 계산의 오버플로와 할당 실패를 검사한다.

## 4. 정수·바이트 순서와 IEEE 754

부호 있는 정수는 일반적으로 2의 보수로 표현되지만, 바이트 순서(endian)는 바이트가 메모리에 놓이는 순서다. 리틀 엔디언과 빅 엔디언 차이는 멀티바이트 값을 파일·네트워크에 그대로 덤프할 때 관찰된다. 직렬화 형식은 호스트 메모리 표현을 그대로 저장하지 말고 바이트 순서를 명시한다.

IEEE 754 부동소수점 수는 부호, 지수, 가수(significand) 필드를 이용한다. 정규화된 표현 외에 0, subnormal, infinity, NaN 등 특수값이 있다. 소수는 이진수로 정확히 표현되지 않을 수 있다.

```c
double total = 0.1 + 0.2;
printf("%.17g\n", total); // 0.3과 정확히 같다고 단정할 수 없다.
```

실수 비교는 도메인에 적절한 절대·상대 오차를 정하고 단위 테스트해야 한다. 금액처럼 정확성이 요구되는 값은 정수 최소 단위나 십진 고정소수 표현을 고려한다.

## 5. 구조체·공용체·열거형

구조체는 멤버를 함께 묶지만 패딩·정렬 때문에 `sizeof(struct)`가 멤버 크기 합과 같지 않을 수 있다. 멤버 순서를 바꾸면 패딩이 달라질 수 있으나 ABI와 외부 파일 형식은 별도로 관리해야 한다. 자기 참조 구조체는 자기 자신을 값으로 포함할 수 없고 포인터로 연결한다.

```c
struct Node {
    int value;
    struct Node *next;
};
```

공용체(union)의 멤버는 같은 저장 공간을 공유한다. 한 시점에 유효한 멤버에 맞춰 사용하도록 태그 필드를 함께 두는 방식이 안전하다. 열거형은 이름 있는 정수 상수 집합으로 상태를 표현한다.

```c
typedef enum { VALUE_INT, VALUE_FLOAT } ValueKind;
typedef struct {
    ValueKind kind;
    union { int i; float f; } as;
} Value;
```

비트필드는 구현·ABI 의존성이 있으므로 외부 데이터 포맷에 직접 의존하지 않는다.

## 6. 연습과 해설

**문제 1.** 함수 안의 지역 변수 주소를 반환하면 왜 위험한가?

**답.** 함수 반환과 함께 해당 지역 변수의 수명이 끝난다. 반환한 포인터는 유효 객체를 가리킨다는 보장이 없고 역참조는 정의되지 않은 동작이다.

**문제 2.** `memcpy(dst, src, n)`에서 두 영역이 겹칠 수 있다. 어떤 함수를 선택하고 무엇을 확인하는가?

**답.** `memmove`를 사용한다. 양쪽 주소 범위와 `n`이 실제 객체 경계 안에 있는지 확인한다.

**문제 3.** 아래에서 구조체 크기를 멤버 크기의 합으로 추정하면 안 되는 이유는?

```c
struct Sample { char tag; int value; };
```

**답.** `int` 정렬을 위해 패딩이 들어갈 수 있고 끝에도 정렬 패딩이 붙을 수 있다. 해당 구현의 `sizeof`와 `offsetof`로 확인한다.

## 핵심 용어

- **수명**: 객체가 유효하게 존재하는 기간.
- **dangling pointer**: 수명이 끝났거나 해제된 객체를 가리키는 포인터.
- **정의되지 않은 동작**: 표준이 결과를 보장하지 않는 프로그램 실행.
- **패딩**: 정렬·ABI를 위해 구조체 필드 사이 또는 끝에 추가되는 바이트.
- **태그드 유니온**: 별도 태그 값으로 공용체의 현재 유효한 멤버를 표시하는 표현.

## 출처

- [146281266 — 데이터 저장 방식과 IEEE 754](https://lvynote.blog.csdn.net/article/details/146281266)
- [138570193 — 함수 호출의 스택 프레임](https://lvynote.blog.csdn.net/article/details/138570193)
- [136834259 — C와 포인터 정리](https://lvynote.blog.csdn.net/article/details/136834259)
- [136965040 — 문자열 함수 사용법과 직접 구현](https://lvynote.blog.csdn.net/article/details/136965040)
- [137048022 — C의 메모리 조작 함수](https://lvynote.blog.csdn.net/article/details/137048022)
- [137246202 — 데이터가 메모리에 저장되는 방식](https://lvynote.blog.csdn.net/article/details/137246202)
- [137275226 — C의 구조체](https://lvynote.blog.csdn.net/article/details/137275226)
- [137350203 — 공용체와 열거형](https://lvynote.blog.csdn.net/article/details/137350203)
- [137438082 — 동적 메모리 관리](https://lvynote.blog.csdn.net/article/details/137438082)
