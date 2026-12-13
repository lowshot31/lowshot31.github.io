---
title: "cpprestsdk로 HTTP 비동기 클라이언트 만들기"
description: "URI 구성, HTTP 메시지, PPLX task 연쇄를 연결해 블로킹을 줄이는 클라이언트를 설계한다."
stage: cpprestsdk-http-async
order: 81
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["153072374", "153074820", "153075059", "153839025"]
---

# cpprestsdk로 HTTP 비동기 클라이언트 만들기

HTTP 클라이언트 코드는 주소를 문자열로 붙이고 `get()`을 호출하는 데서 끝나지 않는다. 입력값이 경로·쿼리 문맥에 맞게 인코딩되었는지, 요청과 응답의 헤더·본문이 어떤 타입으로 전달되는지, 비동기 결과의 오류를 어느 단계에서 처리할지 함께 설계해야 한다. 원문은 cpprestsdk의 `uri_builder`, HTTP 메시지와 `http_client`, PPLX의 `task`를 이 흐름으로 설명한다.

## 학습 목표

- URI 경로와 쿼리를 `uri_builder`로 구성한다.
- HTTP 요청·응답의 메서드, 헤더, 본문을 구분한다.
- `pplx::task`의 continuation을 이어 비동기 처리를 구성한다.
- `.get()`이 현재 스레드를 막는다는 점과 오류 전파를 설명한다.

## 1. URI는 문자열 이어 붙이기보다 구성 요소로 만든다

URI에는 scheme, host, path, query, fragment가 있다. 특히 사용자 입력을 URL에 넣을 때 예약 문자를 직접 이어 붙이면 `&`, `?`, `/`, 공백 등이 원래 의도와 다른 구분자로 해석될 수 있다. `uri_builder`는 path와 query를 각 문맥에 맞게 추가하고 인코딩한다. URI 객체는 만들어진 뒤 값처럼 전달하는 불변 표현으로 다루는 편이 안전하다.

```cpp
#include <cpprest/uri.h>
using namespace web;

uri searchUri(const utility::string_t& term, int page) {
    uri_builder builder(U("/v1/search"));
    builder.append_query(U("q"), term, true);
    builder.append_query(U("page"), page);
    return builder.to_uri();
}
```

실제 API의 문자열 타입은 cpprestsdk 설정과 플랫폼에 따라 `utility::string_t` 계열을 사용한다. 프로젝트의 빌드 설정과 맞는 접두 리터럴을 사용하고, 입력을 미리 URL 인코딩한 뒤 다시 builder에 넘겨 이중 인코딩하지 않는다.

## 2. 요청과 응답은 서로 다른 메시지 객체다

요청은 메서드·URI·헤더·본문으로 이뤄지고, 응답은 상태 코드·헤더·본문으로 읽는다. JSON 요청 본문에는 JSON `value`를 넣거나 JSON 직렬화 결과를 본문으로 설정할 수 있다. 본문 설정 함수가 길이 또는 콘텐츠 타입 헤더를 보완할 수 있지만, 실제 요청에서는 `Content-Type`과 서버가 기대하는 형식을 확인해야 한다. HTTP 헤더 이름은 대소문자를 구분하지 않는다.

```cpp
http_client client(U("https://api.example.test"));
http_request request(methods::POST);
request.set_request_uri(searchUri(U("database"), 2));
request.headers().add(U("Accept"), U("application/json"));
request.headers().add(U("Content-Type"), U("application/json; charset=utf-8"));
request.set_body(U("{\"query\":\"network\"}"));
```

`http_client`에는 서비스의 기본 URI를, 각 요청에는 그 기준의 경로와 쿼리를 넣는다. 위 예제의 기본 URI는 `https://api.example.test`, 상대 URI는 `/v1/search?q=database&page=2`, 최종 주소는 `https://api.example.test/v1/search?q=database&page=2`다. `client.request(request)`는 `pplx::task<http_response>`를 반환한다. 타임아웃은 클라이언트 설정에서 지정한다.

## 3. task 연쇄와 블로킹 경계를 구별한다

`then()`은 앞 단계가 완료된 뒤 이어서 실행할 작업을 등록한다. 응답 상태 확인, 본문 추출, 변환을 체인에 두면 호출 스레드를 기다리게 하지 않고 결과 흐름을 표현할 수 있다. 반대로 `.get()`은 결과가 준비될 때까지 현재 스레드를 막는다. 콘솔 프로그램의 최종 대기나 동기 인터페이스 경계에서는 쓸 수 있지만, 이벤트 루프나 UI 스레드에서 습관적으로 호출하면 응답성과 교착 위험이 나빠진다.

```cpp
#include <cpprest/http_client.h>
#include <cpprest/json.h>
#include <stdexcept>
using namespace web;
using namespace web::http;
using namespace web::http::client;

pplx::task<json::value> fetchJson(http_client& client, const uri& resource) {
    http_request req(methods::GET);
    req.set_request_uri(resource);
    req.headers().add(U("Accept"), U("application/json"));

    return client.request(req)
        .then([](http_response response) {
            if (response.status_code() < 200 || response.status_code() >= 300)
                throw std::runtime_error("HTTP status is not successful");
            return response.extract_json();
        });
}
```

호출자는 `fetchJson(client, searchUri(U("database"), 2))`처럼 1절의 상대 URI를 넣고, 작업이 끝날 때까지 클라이언트를 유지한다. 네트워크 오류, 비성공 HTTP 상태, JSON 파싱 실패는 서로 다른 종류이므로 서비스 계층에서 구분해 처리한다.

## 직접 해보기

1. 쿼리 값 `a&b=c`를 builder로 추가할 때 직접 문자열 연결보다 안전한 이유를 적는다.
2. 아래 코드에서 현재 스레드를 막는 호출을 표시하고, 가능한 비동기 대안을 설명한다.

```cpp
auto task = client.request(req);
auto jsonTask = task.then([](http_response r) { return r.extract_json(); });
auto value = jsonTask.get();
```

### 정답

1. `&`와 `=`가 쿼리 구분자로 오해되지 않도록 값 문맥에 맞춰 인코딩하기 때문이다.
2. 마지막 `.get()`이 완료까지 블로킹한다. 호출자가 task를 반환하거나 continuation을 더 연결해 결과를 비동기로 전달할 수 있다.

## 용어 정리

- **URI builder**: 경로와 쿼리 등 URI 구성 요소를 안전하게 조립하는 도구.
- **HTTP message**: 요청 또는 응답의 메서드/상태, 헤더, 본문을 담는 객체.
- **task**: 아직 끝나지 않은 계산의 결과와 완료·오류 흐름을 표현하는 비동기 객체.
- **continuation**: 앞선 task의 완료 뒤 실행될 후속 단계.

## 원문에서 확인한 범위

- [URI 및 uri_builder](https://lvynote.blog.csdn.net/article/details/153072374)
- [HTTP 메시지](https://lvynote.blog.csdn.net/article/details/153074820)
- [HTTP 클라이언트](https://lvynote.blog.csdn.net/article/details/153075059)
- [PPLX task](https://lvynote.blog.csdn.net/article/details/153839025)
