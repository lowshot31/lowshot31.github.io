---
title: "fmt 내부 흐름 읽기: 목적지, 인자, 파서와 formatter"
description: "fmt의 출력 어댑터부터 인자 타입 지우기·포맷 문자열 파싱·사용자 타입 formatter까지 전체 흐름을 연결한다."
stage: cpp-fmt-end-to-end
order: 80
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["154077517", "154077833", "154078235", "154078549", "154408016", "154408546"]
---

# fmt 내부 흐름 읽기: 목적지, 인자, 파서와 formatter

`fmt`를 쓰면 문자열 자리표시자에 값과 포맷 옵션을 넣는다. 그 뒤 라이브러리는 데이터를 인자로 정리하고, 형식 문자열을 파싱하고, 각 값을 formatter로 텍스트화한 뒤 출력 목적지로 보낸다. 이 흐름을 알면 단순한 `print`부터 동적 인자 목록과 사용자 타입 확장까지 하나로 이해할 수 있다.

## 학습 목표

- `fmt::print`, `format`, `format_to`, `output_file`을 목적에 맞게 선택한다.
- 인자 패키지와 동적 인자 저장소의 복사·참조 수명을 이해한다.
- 자동/수동 인덱싱과 이름 인자의 파싱 규칙을 안다.
- `format_as`와 완전한 `formatter` 특수화를 구분한다.
- 라이브러리 내부 구현 설명과 공개 API를 분리한다.

## 1. 출력 어댑터: 포맷 결과를 어디로 보낼까

| API | 목적 |
| --- | --- |
| `fmt::print` / `fmt::println` | 콘솔 또는 파일 스트림에 출력 |
| `fmt::format` | 새 `std::string` 반환 |
| `fmt::format_to` | 지정한 출력 반복자에 작성 |
| `fmt::output_file` | 파일에 포맷 문자열 기록 |

```cpp
fmt::print("user={}, score={}\n", "Mina", 97);
std::string message = fmt::format("user={}, score={}", "Mina", 97);
fmt::format_to(std::back_inserter(message), "; status={}", "ok");
```

고정 크기 배열에 쓸 때는 제한 크기 API의 반환값으로 잘린 길이를 확인한다. 사용자 입력이 포맷 문자열 자체가 되는 경우 포맷 오류를 처리하고, 일반 텍스트 값은 인자로 전달한다.

## 2. 인자 저장과 type erasure

가변 인자 템플릿 API는 각 값의 타입을 보고 포맷에 필요한 형태로 정리한다. 내부의 `basic_format_arg`와 `basic_format_args`는 다양한 타입을 하나의 포맷 실행 인터페이스로 다루는 모델을 설명한다. 내부 저장이 union인지, 어떤 타입 태그를 쓰는지는 버전별 구현 세부사항일 수 있다.

인자 목록을 실행 중 조립해야 하면 `dynamic_format_arg_store`와 `vformat` 계열을 고려할 수 있다. 아래처럼 문자열 값을 복사하면 저장 시점의 문자열을 사용한다. `std::cref`로 문자열을 참조할 때는 포맷을 끝낼 때까지 객체와 버퍼를 모두 유효하게 유지하고, 등록 후 원본을 변경하지 않는다.

```cpp
#include <fmt/args.h>
#include <fmt/format.h>
#include <string>

fmt::dynamic_format_arg_store<fmt::format_context> args;
const std::string user = "Jin";
args.push_back(user);
const std::string result = fmt::vformat("Hello, {}", args); // Hello, Jin
```

동적 인자 저장소의 구체 API와 지원 타입은 fmt 버전에 따라 다를 수 있으므로 사용 중인 버전의 문서를 확인한다.

## 3. 파서와 format handler의 협력

형식 문자열 `Hello, {name}! score={:03d}`에는 일반 텍스트, 필드, 인자 식별자와 형식 옵션이 있다. 파서는 현재 위치와 자동 인자 번호를 추적하며 필드 구문을 해석한다. format handler는 텍스트를 출력하고, 해당 인자를 찾아 formatter를 호출한다.

- `{}`는 다음 위치 인자를 선택한다.
- `{0}` 같은 번호 필드와 `{name}` 같은 이름 인자를 사용할 수 있다.
- 자동 인덱스와 수동 번호 인덱스를 혼합하면 오류가 될 수 있다.
- `{:03d}`의 `03d`는 정수 표현의 폭·채움·진법 옵션이다.

포맷 문자열 리터럴은 컴파일 시점 검증으로 잘못된 형식 지정자를 일찍 찾을 수 있다. 런타임에 읽은 포맷 문자열은 실행 중 오류를 처리해야 한다.

## 4. 사용자 타입: format_as 또는 formatter

사용자 타입을 이미 포맷할 수 있는 단순 타입으로 변환하면 충분한 경우, fmt 버전이 지원한다면 `format_as`를 사용할 수 있다. 여러 필드를 조합하거나 사용자 정의 포맷 문법을 제공하려면 `fmt::formatter<T>` 특수화를 구현한다.

```cpp
namespace chess {
enum class Piece { pawn = 1, knight, bishop, rook, queen, king };

auto format_as(Piece piece) {
    return static_cast<int>(piece);
}
}
```

간단한 enum 정수 출력에는 변환 함수가 직관적이다. `Point{2,5}`를 `(2, 5)`로 출력하고 정렬 옵션까지 지원하려면 formatter가 적절하다. `parse`는 타입별 옵션을 읽고, `format`은 텍스트를 쓴다. 실제 컴파일에 필요한 시그니처는 fmt 릴리스에 맞춘다.

## 5. 전체 파이프라인

```text
호출 인자 수집
  → argument view 구성
  → 형식 문자열 파싱 및 필드별 인자 선택
  → 해당 타입의 formatter 실행
  → 출력 버퍼에 텍스트 기록
  → print/file/format_to 목적지로 전달
```

출력 버퍼의 고정 용량, 재할당 방식과 appender 구조는 최적화 구현이다. 공개 API를 사용하고 실제 처리량을 측정한다.

## 실습: 이름 인자로 보고서 만들기

이름과 점수를 동적으로 받아 `name: 097` 형식의 한 줄을 만든다.

### 풀이 방향

1. `{name}`와 `{score:03d}`에 대응하는 명명 인자를 추가한다.
2. 점수는 정수 formatter를 사용한다.
3. 참조 저장을 택했다면 포맷이 끝날 때까지 대상 객체를 유지한다.
4. 설치된 fmt 버전의 `dynamic_format_arg_store`, `fmt::arg`, `vformat` 문법으로 컴파일해 확인한다.

## 확인 문제

1. 결과 문자열을 반환하는 API는 무엇인가?
2. `format_to`는 결과를 어느 대상으로 쓰는가?
3. 참조 인자를 동적 저장소에 넣을 때 핵심 위험은 무엇인가?
4. 단순 enum 변환과 사용자 정의 포맷 규칙은 각각 어떤 확장 방법에 적합한가?
5. 버퍼의 내부 기본 크기를 공개 계약으로 기대해도 되는가?

### 정답

1. `fmt::format`이다.
2. 호출자가 제공한 출력 반복자다.
3. 포맷 시점까지 대상 객체가 살아 있어야 한다.
4. 단순 변환은 `format_as`, 세부 문법은 `formatter<T>` 특수화가 적합하다.
5. 아니다. 버전별 구현 세부사항일 수 있다.

## 용어 정리

- **출력 어댑터**: 포맷 텍스트를 콘솔·파일·메모리 등에 보내는 API.
- **type erasure**: 다양한 구체 타입을 공통 런타임 인터페이스로 다루는 기법.
- **동적 인자 저장소**: 실행 중 수집한 포맷 인자 목록을 저장하는 도구.
- **parse context**: 형식 문자열의 파싱 위치와 인덱스 상태.
- **format handler**: 파싱 결과를 실제 출력 동작으로 연결하는 역할.
- **format_as**: 사용자 타입을 다른 포맷 가능한 타입으로 변환하는 방법.

## 출처

- [fmt 전체 개요](https://lvynote.blog.csdn.net/article/details/154077517) — 검증, API와 구현 개요를 직접 읽었다.
- [fmt I/O adapters](https://lvynote.blog.csdn.net/article/details/154077833) — print, format_to, output_file의 목적지를 직접 읽었다.
- [fmt argument model](https://lvynote.blog.csdn.net/article/details/154078235) — 동적 인자, 참조와 명명 인자를 직접 읽었다.
- [fmt parser/handler](https://lvynote.blog.csdn.net/article/details/154078549) — 인덱스와 parser·handler 역할을 직접 읽었다.
- [fmt formatter와 format_as](https://lvynote.blog.csdn.net/article/details/154408016) — 사용자 타입 특수화와 변환 함수를 직접 읽었다.
- [fmt output buffer/appender](https://lvynote.blog.csdn.net/article/details/154408546) — format_to와 버퍼의 목적 및 구현 예시를 직접 읽었다.
- 버퍼 수치·내부 구조와 코드 시그니처는 버전 의존 사항으로 표시했다.
