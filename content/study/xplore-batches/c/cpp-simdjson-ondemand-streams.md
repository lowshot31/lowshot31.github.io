---
title: "simdjson 온디맨드 파싱과 입력 수명"
description: "패딩된 입력, 파서 재사용, 결과 오류 처리, NDJSON 스트림까지 simdjson의 빠른 JSON 읽기를 안전하게 배운다."
stage: simdjson-ondemand-streams
order: 83
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["149299413", "149402757", "149478916", "149482450", "149486904", "149487838"]
---

# simdjson 온디맨드 파싱과 입력 수명

JSON 파서는 데이터 전체를 객체 트리로 만들거나, 필요한 필드에 도달할 때 순서대로 읽을 수 있다. simdjson의 On-Demand API는 두 번째 접근을 통해 불필요한 할당을 줄인다. 이 방식에서는 성능만큼 입력 버퍼와 파서의 수명을 정확히 관리하는 일이 중요하다. 이 장은 원문의 quick start, padding, On-Demand 객체, 오류 결과, 여러 JSON 문서 처리, CPU dispatch 설명을 하나의 안전한 사용 흐름으로 묶는다.

## 학습 목표

- DOM과 On-Demand 접근의 차이를 설명한다.
- SIMD 안전 경계를 위해 패딩된 입력을 쓰는 이유를 이해한다.
- `simdjson_result` 오류를 확인하고 빌린 문자열의 수명을 지킨다.
- NDJSON을 `document_stream`으로 순회한다.

## 1. DOM과 On-Demand 중 고른다

DOM 방식은 문서 전체를 구조화해 여러 번 조회하기 쉽지만, 전체 트리 표현과 할당이 든다. On-Demand는 파서가 입력을 순차적으로 소비하면서 필요한 값만 꺼낸다. 필드 접근 순서와 한 번 소비한 결과를 재사용할 수 있는지 API 규칙을 지켜야 한다. 파서는 반복해서 재사용할 수 있지만, 이전 문서의 참조를 다음 파싱 이후까지 보관하면 안 된다.

```cpp
#include "simdjson.h"
#include <iostream>

int main() {
    simdjson::ondemand::parser parser;
    simdjson::padded_string json;
    if (const auto error = simdjson::padded_string::load("event.json").get(json)) {
        std::cerr << "입력 파일 읽기 실패: " << error << '\n';
        return 1;
    }
    simdjson::ondemand::document doc;
    if (const auto error = parser.iterate(json).get(doc)) {
        std::cerr << "파싱 시작 실패: " << error << '\n';
        return 1;
    }

    auto event = doc["event"].get_string();
    if (event.error()) {
        std::cerr << "event 필드 읽기 실패: " << event.error() << '\n';
        return 1;
    }
    std::cout << event.value() << '\n';
}
```

API의 정확한 결과 타입과 `error()` 사용 형태는 simdjson 버전에 따라 일부 달라질 수 있다. 핵심은 필드 값이 예상한 타입인지 확인하고, 오류를 확인하기 전 무조건 변환하지 않는 것이다. 필요한 데이터를 장기 보관하려면 파서 입력에 기대는 view/string 참조를 소유 문자열로 복사한다.

## 2. SIMD 입력에는 여유 공간과 수명 규칙이 있다

SIMD 최적화는 벡터 폭 단위로 읽으면서 입력 끝을 지나 제한된 바이트를 확인할 수 있다. 그래서 일반 문자열 포인터를 그대로 넘기지 않고 라이브러리가 요구하는 padding을 확보해야 한다. 원문은 `padded_string`의 소유 버퍼와 `padded_string_view`의 비소유 view를 구분하며, padding 크기는 버전의 상수/문서 계약을 따라야 한다. 직접 고정 숫자를 복사해 가정하지 말고 공식 API의 패딩 도구를 쓴다.

```cpp
std::string raw = R"({"event":"opened"})";
auto padded = simdjson::padded_string(raw); // 소유하며 필요한 여유 공간 확보
simdjson::ondemand::document doc = parser.iterate(padded);
```

`padded_string_view`는 원본 메모리보다 오래 살아남지 않는다. 문서를 파싱하는 동안 입력 버퍼와 parser가 유효해야 한다. `_padded` 리터럴이나 패딩 함수도 입력의 실제 수명·복사 비용을 이해하고 선택한다.

## 3. 오류 결과와 CPU 지원

파싱 오류, 필드 없음, 타입 불일치, 잘못된 JSON은 구별 가능한 오류다. `simdjson_result<T>`는 값과 오류 코드를 함께 표현한다. API에서 제공하는 오류 확인 또는 예외 모드를 프로젝트 정책에 맞춰 일관되게 선택한다. CPU dispatch는 컴파일된 구현과 실행 환경의 지원 ISA를 확인해 적절한 구현을 고른다. 자동 선택을 우선하고, 특정 구현을 강제로 고르는 경우에는 배포 대상 CPU가 지원하는지 검증한다.

## 4. NDJSON은 문서 스트림으로 순회한다

한 줄에 JSON 문서 하나를 둔 NDJSON이나 여러 JSON 문서를 순차 처리하려면 `document_stream`/`iterate_many` 계열을 고려한다. 배치 크기는 처리량과 메모리에 영향을 주며 단일 문서를 담을 수 있어야 한다. 아래 64 KiB 예제는 문서별 크기가 이보다 충분히 작을 때 적용한다. 한도를 넘는 입력은 분리해서 처리하거나 크기 오류로 기록한다. 오래 보관할 값은 문서를 넘기기 전에 소유 타입으로 옮긴다.

```cpp
#include "simdjson.h"
#include <cstdint>
#include <iostream>
#include <vector>

int main() {
    simdjson::padded_string input;
    if (const auto error = simdjson::padded_string::load("events.ndjson").get(input)) {
        std::cerr << "파일 읽기 실패: " << error << '\n';
        return 1;
    }

    simdjson::ondemand::parser parser;
    simdjson::ondemand::document_stream stream;
    if (const auto error = parser.iterate_many(input, 64 * 1024).get(stream)) {
        std::cerr << "스트림 시작 실패: " << error << '\n';
        return 1;
    }

    std::vector<std::int64_t> ids;
    for (auto doc : stream) {
        if (const auto error = doc.error()) {
            std::cerr << "문서 읽기 실패: " << error << '\n';
            return 1;
        }
        std::int64_t id{};
        const auto error = doc["id"].get_int64().get(id);
        if (error == simdjson::NO_SUCH_FIELD || error == simdjson::INCORRECT_TYPE) {
            std::cerr << "id가 없거나 정수가 아닌 레코드 생략\n";
            continue;
        }
        if (error) {
            std::cerr << "id 읽기 중 배치 오류: " << error << '\n';
            return 1;
        }
        ids.push_back(id);
    }
    if (stream.truncated_bytes() != 0) {
        std::cerr << "입력 끝에 미처리 바이트: " << stream.truncated_bytes() << '\n';
        return 1;
    }

    for (const auto id : ids) {
        std::cout << id << '\n';
    }
}
```

이 예제는 필드 누락과 타입 불일치만 개별 레코드 오류로 넘긴다. 순회나 필드 읽기 중 다른 오류를 발견하거나 순회 후 미처리 바이트가 남으면 실패를 반환한다. 순회가 끝나고 검사를 통과할 때까지 ID 출력도 보류한다. On-Demand는 선택한 값의 접근 과정에서 오류를 발견하므로, 읽지 않은 필드까지 전체 JSON 유효성을 보증해야 한다면 별도로 전체 문서를 검증한다. [simdjson 문서 스트림](https://simdjson.org/api/4.6.4/md_doc_2basics.html)

## 연습과 답

1. On-Demand 문서에서 얻은 string view를 전역 캐시에 저장하면 위험한 이유는 무엇인가?
2. NDJSON 한 문서의 파싱 오류를 처리할 정책을 두 가지 제시하라.

**답:** 1) 입력 버퍼 또는 parser가 재사용·해제된 뒤에도 view가 남아 잘못된 메모리를 참조할 수 있다. 필요한 값은 소유 문자열로 복사한다. 2) 스트림 처리에서는 구조 오류가 나면 현재 배치를 실패 처리한다. 손상된 한 줄 뒤의 정상 줄도 읽어야 한다면 개행을 기준으로 먼저 나누고 각 줄을 별개의 JSON으로 파싱한다. 예를 들어 세 줄 중 둘째 줄만 손상된 경우 둘째 줄의 번호와 오류를 기록하고 셋째 줄을 새 파싱 작업으로 진행한다.

## 용어 정리

- **DOM**: JSON 문서 전체를 메모리 트리로 표현하는 모델.
- **On-Demand**: 필요한 값에 접근하며 입력을 순차 소비하는 파싱 방식.
- **Padding**: SIMD 파서가 안전하게 읽도록 입력 끝에 마련하는 여유 영역.
- **NDJSON**: 줄 단위로 JSON 문서를 이어 붙인 데이터 형식.
- **CPU dispatch**: 실행 CPU 기능에 맞는 최적 구현을 런타임에서 선택하는 방식.

## 원문에서 확인한 범위

- [simdjson 빠른 시작](https://lvynote.blog.csdn.net/article/details/149299413)
- [패딩된 입력](https://lvynote.blog.csdn.net/article/details/149402757)
- [On-Demand 파싱](https://lvynote.blog.csdn.net/article/details/149478916)
- [오류 처리](https://lvynote.blog.csdn.net/article/details/149482450)
- [문서 스트림](https://lvynote.blog.csdn.net/article/details/149486904)
- [CPU dispatch](https://lvynote.blog.csdn.net/article/details/149487838)
