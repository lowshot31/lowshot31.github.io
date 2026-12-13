---
title: "cpprestsdk JSON과 스트림으로 본문 처리하기"
description: "JSON 값의 파싱·구성·직렬화와 스트림 추상화를 HTTP 본문 처리에 연결한다."
stage: cpprestsdk-json-streams
order: 82
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["153839408", "153839493"]
---

# cpprestsdk JSON과 스트림으로 본문 처리하기

HTTP 본문을 JSON으로 다룰 때는 문자열 조작을 반복하기보다 `web::json::value`를 데이터 모델로 사용한다. 스트림은 본문이 어디에서 오고 어디로 나가는지를 추상화한다. 메모리 문자열, 파일, 비동기 네트워크 연결이 같은 입출력 개념을 공유하면 큰 데이터도 단계별로 처리할 수 있다.

## 학습 목표

- JSON 객체·배열·값을 파싱하고 안전하게 접근한다.
- 값을 구성한 뒤 직렬화해 요청 본문으로 보낸다.
- 스트림과 버퍼를 구별하고 파일/메모리/네트워크 처리를 연결한다.
- 비동기 스트림 작업의 완료 흐름을 설명한다.

## 1. JSON value로 읽고 만든다

`json::value::parse()`는 텍스트를 JSON 값으로 파싱한다. 객체의 필드는 키로 접근하고, 배열은 인덱스 또는 순회로 읽는다. 타입을 믿고 바로 변환하기보다 필드 존재와 타입을 확인해야 누락된 키나 예상 외 입력에서 안전하게 실패한다. 새 객체는 `json::value::object()`로 만들고, 배열은 `json::value::array()`로 만든다. `serialize()`는 JSON 텍스트로 바꾼다.

```cpp
#include <cpprest/json.h>
using namespace web;

json::value makeRequest(const utility::string_t& term) {
    auto body = json::value::object();
    body[U("query")] = json::value::string(term);
    body[U("limit")] = json::value::number(10);
    return body;
}

void inspect(const json::value& v) {
    if (v.is_object() && v.has_field(U("items"))) {
        const auto& items = v.at(U("items"));
        if (items.is_array()) {
            for (const auto& item : items.as_array()) {
                // item을 검증한 뒤 필요한 필드를 읽는다.
            }
        }
    }
}
```

HTTP 응답은 `extract_json()`으로 JSON 본문을 비동기 파싱할 수 있다. 요청에는 JSON 값을 본문으로 지정하고, 서버 계약에 맞는 `Content-Type: application/json`을 함께 설정한다. 파싱 오류와 HTTP 상태 오류는 구별해 사용자에게 의미 있는 실패를 돌려준다.

## 2. 스트림은 데이터 위치를 감춘다

입력 스트림은 읽을 수 있는 데이터의 원천이고, 출력 스트림은 쓸 수 있는 목적지다. 원문은 메모리 문자열 스트림과 파일 스트림, 스트림 버퍼의 비동기 읽기/쓰기를 설명한다. 예를 들어 메모리 기반 스트림을 사용하면 테스트에서 파일 시스템 없이 JSON 텍스트를 읽고 쓸 수 있다. 파일 기반 스트림을 연결하면 큰 파일을 모두 메모리에 복사하지 않고 일정한 단위로 처리할 수 있다.

```cpp
#include <cpprest/filestream.h>
#include <cpprest/json.h>
#include <cstdint>
#include <exception>
#include <memory>
#include <stdexcept>
#include <vector>
using namespace concurrency::streams;
using namespace web;

pplx::task<void> writeJsonFile(const utility::string_t& path) {
    auto value = json::value::object();
    value[U("ok")] = json::value::boolean(true);
    const auto text = utility::conversions::to_utf8string(value.serialize());
    const auto bytes = std::make_shared<std::vector<std::uint8_t>>(text.begin(), text.end());
    return fstream::open_ostream(path, std::ios::out | std::ios::binary | std::ios::trunc)
        .then([bytes](ostream stream) {
            return stream.streambuf().putn_nocopy(bytes->data(), bytes->size())
                .then([stream, bytes](pplx::task<std::size_t> written) {
                    std::exception_ptr failure;
                    try {
                        if (written.get() != bytes->size()) {
                            throw std::runtime_error("incomplete JSON write");
                        }
                    } catch (...) {
                        failure = std::current_exception();
                    }
                    return stream.close().then([failure](pplx::task<void> closed) {
                        if (failure) {
                            try { closed.get(); } catch (...) {}
                            std::rethrow_exception(failure);
                        }
                        closed.get();
                    });
                });
        });
}
```

예제는 UTF-8 바이트를 쓰고 완료 전까지 벡터를 유지한다. 작업 객체를 받는 continuation은 성공과 실패 모두에서 실행되어 파일을 닫는다. 여기서 `.get()`은 이미 끝난 작업의 결과나 오류를 확인한다. 파일을 열자마자 기존 내용을 잘라내므로 새 실습 경로를 지정한다. 운영에서 기존 파일을 보호하려면 임시 파일에 쓰고 성공적으로 닫은 후 교체한다.

## 함께 생각하기

- JSON을 문자열로 직접 이어 붙일 때 생기는 이스케이프 오류를 예로 들어 보라.
- 2GB 파일 처리에서 스트리밍이 전체 파일 메모리 적재보다 유리한 이유를 설명하라.

### 정답

- 문자열에 따옴표·역슬래시·개행 등이 포함되면 정확한 JSON escaping을 직접 구현해야 하며, 쉼표나 괄호도 빠뜨릴 수 있다. JSON value가 타입과 escaping을 맡게 한다.
- 스트리밍은 일정 크기의 버퍼만 유지하며 조각을 읽고 쓸 수 있어 최대 메모리 사용량을 데이터 전체 크기에 비례시키지 않는다.

## 용어 정리

- **JSON value**: JSON의 null, boolean, number, string, array, object를 표현하는 값 타입.
- **직렬화**: 메모리의 데이터 구조를 JSON 텍스트로 변환하는 과정.
- **스트림**: 데이터의 실제 위치와 무관하게 읽기/쓰기 작업을 제공하는 추상화.
- **stream buffer**: 스트림의 실제 바이트 이동을 수행하는 하위 계층.

## 원문에서 확인한 범위

- [cpprestsdk JSON](https://lvynote.blog.csdn.net/article/details/153839408)
- [cpprestsdk 스트림](https://lvynote.blog.csdn.net/article/details/153839493)
