---
title: "C++ std::string 실전: 용량, 검색, 수정과 안전한 입력"
description: "string의 크기와 용량, 반복자와 검색·수정 API, 정수 변환 및 줄 단위 입력을 예제로 정리한다."
stage: cpp-string-api-encoding
order: 63
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids: ["138376613", "138758068"]
---

# C++ std::string 실전: 용량, 검색, 수정과 안전한 입력

`std::string`은 문자 배열의 길이와 메모리 관리를 맡아주는 표준 문자열 타입이다. API를 사용할 때는 현재 문자 길이와 확보한 용량을 구분하고, 문자열 인덱스가 범위를 벗어나지 않게 해야 한다. CSDN 원문은 string의 구성·반복·수정뿐 아니라 입력과 변환, URL 파싱 연습까지 다룬다.

## 학습 목표

- `size()`와 `capacity()`의 차이를 이해한다.
- 반복자, 검색과 부분 문자열 API를 조합한다.
- `getline`으로 공백을 포함한 한 줄을 입력받는다.
- `find` 결과를 `npos`와 비교하고 숫자 변환의 실패 가능성을 고려한다.
- UTF-8 한글 문자열에서 바이트 수와 문자 수를 혼동하지 않는다.

## 1. 길이와 용량

- `size()` 또는 `length()`는 현재 문자열의 문자 요소 수를 반환한다.
- `capacity()`는 재할당 없이 담을 수 있도록 확보된 용량을 나타낸다.
- `reserve(n)`은 용량을 미리 확보하려는 요청이다.
- `resize(n)`은 문자열의 길이 자체를 바꾼다.
- `clear()`는 문자를 지우지만 구현에 따라 용량은 유지될 수 있다.

```cpp
#include <iostream>
#include <string>

int main() {
    std::string text;
    text.reserve(64);          // 여유 용량 요청
    text = "hello";
    std::cout << text.size() << ' ' << text.capacity() << '\n';
    text.resize(3);            // 실제 문자열은 "hel"
}
```

용량을 미리 정하면 반복적인 추가 과정에서 재할당을 줄일 수 있다. `reserve`는 길이를 늘리지 않으며, `resize`는 길이를 변경한다.

## 2. 검색·부분 문자열·수정

`find`는 검색 위치를 반환하고 못 찾으면 `std::string::npos`를 반환한다. 검색 결과를 부호 없는 정수 인덱스처럼 다루기 전에 실패인지 확인한다. `substr(pos, count)`는 지정 범위의 복사 문자열을 만든다. `insert`, `erase`, `replace`, `append`는 문자열을 수정한다. 수정으로 재할당이 발생하면 기존 반복자나 포인터가 무효화될 수 있으므로 수정 전 위치를 보관할 때 주의한다.

```cpp
std::string path = "/study/cpp/string";
auto slash = path.find_last_of('/');
if (slash != std::string::npos) {
    std::string file = path.substr(slash + 1); // string
    path.replace(slash + 1, std::string::npos, "api");
}
```

문자열 내 구분자를 찾고 경계를 나누는 방식은 URL이나 경로의 단순 파싱 연습에 쓸 수 있다. 실제 URL 규격은 인코딩과 쿼리 규칙이 있으므로, 복잡한 처리는 URL 전용 파서를 사용한다.

## 3. 입력과 정수 변환

`std::cin >> value`는 기본적으로 공백에서 입력을 끊는다. 공백을 포함한 문장을 받으려면 `std::getline`을 쓴다. 앞서 `operator>>`를 사용했다면 입력 버퍼의 줄바꿈을 소비해야 빈 문자열이 곧바로 읽히는 상황을 피할 수 있다.

```cpp
#include <iostream>
#include <limits>
#include <string>

int main() {
    int menu;
    std::cin >> menu;
    std::cin.ignore(std::numeric_limits<std::streamsize>::max(), '\n');
    std::string sentence;
    std::getline(std::cin, sentence);
}
```

`std::to_string(42)`는 숫자를 문자열로 바꾸는 방법이다. 정수만 받는 입력이라면 `std::stoi(text, &pos)`의 예외와 `pos == text.size()`를 모두 확인한다. C++17의 `std::from_chars`는 결과의 `ec`가 성공이고 `ptr`가 입력의 끝일 때 전체 정수가 처리된 것이다. 예를 들어 `12kg`는 앞의 12만 해석할 수 있으므로 정수 전용 입력에서는 거부한다.

## 4. UTF-8 주의점

`std::string`은 바이트 시퀀스를 저장한다. 소스와 런타임이 UTF-8이면 한글 한 글자가 여러 바이트를 차지할 수 있으므로 `size()`는 사람이 세는 글자 수가 아니다. `substr`도 바이트 경계를 자를 수 있다. 사용자에게 보이는 문자 단위 편집에는 유니코드 코드 포인트나 grapheme cluster를 처리하는 라이브러리가 필요할 수 있다.

## 실습: URL 쿼리의 단순 키 추출

`https://example.test/search?q=cpp&page=2`에서 `q` 값 `cpp`를 추출해 보자. 여기서는 기본적인 구분자 찾기 연습만 한다.

### 풀이

```cpp
#include <string>

std::string queryValue(const std::string& url, const std::string& key) {
    const std::string marker = key + "=";
    auto start = url.find(marker);
    if (start == std::string::npos) return {};
    start += marker.size();
    auto end = url.find('&', start);
    return url.substr(start, end == std::string::npos ? end : end - start);
}
```

실제 URL에서는 퍼센트 인코딩, 같은 키 반복, `#fragment`, 키 이름 충돌 등을 고려해야 한다. 이 코드는 학습용 단순 사례다.

## 확인 문제

1. `reserve(100)`은 현재 문자열 길이를 100으로 만드는가?
2. `find`가 검색 실패를 어떻게 알리는가?
3. UTF-8 한글 문자열에서 `size()`가 글자 수와 같지 않을 수 있는 이유는 무엇인가?
4. 공백이 들어가는 한 줄을 읽는 함수는 무엇인가?

### 정답

1. 아니다. 재할당을 줄이기 위한 용량 확보 요청이다.
2. `std::string::npos`를 반환한다.
3. 한 글자가 여러 UTF-8 바이트로 인코딩될 수 있기 때문이다.
4. `std::getline`이다.

## 용어 정리

- **길이(size)**: 현재 들어 있는 문자 요소 수.
- **용량(capacity)**: 재할당 없이 담을 수 있는 저장 용량.
- **반복자 무효화**: 재할당 등으로 기존 반복자가 더 이상 유효한 요소를 가리키지 않는 현상.
- **npos**: 문자열 검색 실패를 나타내는 특수 값.
- **UTF-8**: 유니코드 문자를 1~4바이트 시퀀스로 인코딩하는 형식.

## 출처

- [STL과 string 클래스 — 버전, 구성 요소, 생성, 연산과 활용](https://lvynote.blog.csdn.net/article/details/138376613) — STL/string 개요, 용량, 반복과 수정, 문자열 처리 예제를 직접 읽었다.
- [C++ string의 자주 쓰는 함수와 연습 문제](https://lvynote.blog.csdn.net/article/details/138758068) — 검색, 변환, 줄 입력과 연습 문맥을 직접 읽었다.
- 설명·예제는 원문을 복사하지 않고 학습용으로 다시 작성했다.
