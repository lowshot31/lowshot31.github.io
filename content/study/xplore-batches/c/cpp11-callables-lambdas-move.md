---
title: "C++11의 호출 가능 객체와 값 이동: 람다, 가변 인자, 완벽 전달"
description: "람다와 std::function/std::bind, 가변 인자 템플릿, 이동 의미론을 한 흐름으로 익히고 작은 작업 큐를 구현합니다."
source_ids: ["141831721", "141871371", "141895959", "141902772"]
publish: true
coverage_status: authored_from_read_bodies
stage: cpp11-callables-lambdas-move
order: 49
kind: 원문 기반 심화 교재
---

# C++11의 호출 가능 객체와 값 이동

함수를 값처럼 저장하고 전달할 수 있으면 콜백, 작업 큐, 이벤트 처리기를 유연하게 만들 수 있습니다. C++11은 람다와 `std::function`, `std::bind`를 제공하고, 이동 의미론과 완벽 전달로 호출 객체나 데이터를 불필요하게 복사하지 않도록 합니다. 이 장에서는 각 기능을 따로 암기하는 대신, “호출할 작업을 만들고 저장한 뒤 실행한다”는 흐름으로 연결합니다.

## 학습 목표

- 람다의 캡처와 클로저 객체를 설명하고 값 캡처와 참조 캡처의 수명 차이를 판단한다.
- `std::function`으로 서로 다른 호출 가능 객체를 같은 타입으로 보관한다.
- `std::bind`와 플레이스홀더의 역할, 멤버 함수 바인딩의 주의점을 이해한다.
- 가변 인자 템플릿과 `std::forward`를 이용해 인자를 보존하며 전달한다.
- `std::move`가 실제 이동을 수행하는 함수가 아니라 값 범주를 바꾸는 캐스트임을 설명한다.
- `auto`, `decltype`, `nullptr`, 중괄호 초기화 등 C++11 문법을 안전하게 사용한다.

## 1. 람다: 필요한 곳에서 만드는 작은 함수 객체

람다는 함수 이름을 따로 선언하지 않고 호출 가능한 객체를 만드는 표기입니다. 컴파일러는 람다 식을 고유한 익명 클로저 타입의 객체로 바꿉니다. 따라서 서로 문장이 같아 보이는 람다 두 개도 서로 다른 타입입니다.

```cpp
#include <algorithm>
#include <iostream>
#include <vector>

int main() {
    std::vector<int> scores{72, 91, 84, 60};
    int cutoff = 80;

    const auto passed = std::count_if(
        scores.begin(), scores.end(),
        [cutoff](int score) { return score >= cutoff; });

    std::cout << passed << '\n'; // 2
}
```

기본 형태는 `[캡처](매개변수) { 본문 }`입니다. 캡처는 람다 본문에서 바깥 지역 변수를 어떻게 쓸지 정합니다.

| 표기 | 의미 | 주요 주의점 |
| --- | --- | --- |
| `[limit]` | `limit`을 복사 | 람다 생성 시점의 값을 보관 |
| `[&limit]` | `limit`을 참조 | 원본 변수가 람다보다 먼저 사라지면 위험 |
| `[=]` | 필요한 바깥 변수를 값으로 캡처 | 어떤 값이 보관되는지 코드에서 덜 드러남 |
| `[&]` | 필요한 바깥 변수를 참조로 캡처 | 람다의 보관 기간과 참조 대상 수명을 함께 확인 |
| `[this]` | 현재 객체를 가리키는 포인터 캡처 | 객체보다 람다가 오래 살아서는 안 됨 |

기본 캡처보다 필요한 이름을 명시하는 캡처가 검토하기 쉽습니다. 특히 콜백을 큐에 넣거나 다른 스레드에 넘기는 코드는 참조 캡처 변수가 언제까지 살아 있는지를 확인해야 합니다.

값 캡처는 람다 내부에서 복사본을 읽습니다. 수정 가능한 복사본이 필요할 때 `mutable`을 붙입니다.

```cpp
int initial = 3;
auto next = [initial]() mutable { return ++initial; };

// next()는 4를 반환하지만 바깥 initial은 여전히 3입니다.
```

람다를 다른 함수에 전달할 때는 보통 `auto`로 실제 클로저 타입을 보관하면 됩니다. 타입을 지워야 하는 저장소나 인터페이스 경계에서는 `std::function`을 고려합니다.

## 2. `std::function`: 호출 가능 객체를 한 타입으로 보관하기

일반 함수 포인터, 함수 객체, 람다의 구체 타입은 서로 다릅니다. `std::function<R(Args...)>`은 이들을 공통 호출 시그니처로 감싸 저장합니다.

```cpp
#include <functional>
#include <iostream>
#include <map>
#include <string>

int main() {
    using Operation = std::function<int(int, int)>;
    std::map<std::string, Operation> operations;

    operations["add"] = [](int a, int b) { return a + b; };
    operations["max"] = [](int a, int b) { return a > b ? a : b; };

    const auto found = operations.find("add");
    if (found != operations.end()) {
        std::cout << found->second(7, 5) << '\n'; // 12
    }
}
```

`std::function<int(int, int)>`은 “정수 두 개를 받아 정수 하나를 돌려주는 것”을 보관한다는 계약입니다. 호출 연산자 `()`로 실행할 수 있고, 비어 있는지 확인할 수 있습니다.

```cpp
std::function<void()> callback;
if (callback) {
    callback();
}
callback = nullptr; // 비움
callback = {};      // 역시 빈 상태
```

값을 복사하거나 대입할 수 있어 컨테이너의 원소로 다루기 편합니다. 대신 타입 소거와 저장 관리 비용이 생길 수 있으며, 구체 타입을 유지하는 템플릿 방식보다 간접 호출 비용이 추가될 수 있습니다. 호출 타입이 컴파일 시점에 고정되어 있다면 먼저 템플릿이나 `auto`로 해결할 수 있는지 살펴보세요.

## 3. `std::bind`: 인자를 미리 채우거나 순서를 바꾸기

`std::bind`는 기존 호출 대상의 인자 일부를 고정하고 나머지는 플레이스홀더로 나중에 받는 호출 객체를 만듭니다. `_1`, `_2`는 만들어진 객체를 호출할 때 전달하는 첫 번째, 두 번째 인자를 뜻합니다.

```cpp
#include <functional>
#include <iostream>

int subtract(int left, int right) { return left - right; }

int main() {
    using namespace std::placeholders;
    auto subtract_from_10 = std::bind(subtract, 10, _1);
    std::cout << subtract_from_10(3) << '\n'; // 7

    auto reversed = std::bind(subtract, _2, _1);
    std::cout << reversed(3, 10) << '\n'; // 7
}
```

바인딩할 함수에 맞는 인자 순서를 읽기 어렵거나 캡처 규칙이 숨겨지면 간단한 람다가 더 분명합니다.

```cpp
auto subtract_from_10 = [](int value) { return subtract(10, value); };
```

멤버 함수는 일반 함수처럼 객체 없이 호출할 수 없으므로 객체도 함께 전달해야 합니다. `std::bind(&Type::method, object, _1)`처럼 멤버 함수 포인터를 사용합니다. 객체를 복사해 보관할지, 참조로 연결할지, 객체 수명보다 바인더가 오래 살아도 되는지 주의해야 합니다. 현대 코드에서는 명시적인 람다 캡처가 더 읽기 쉬운 경우가 많습니다.

## 4. 값 범주, 이동 생성, `std::move`

간단히 말해 이름이 붙은 객체를 가리키는 식은 대체로 lvalue이고, 임시 객체처럼 곧 수명이 끝날 수 있는 식은 rvalue입니다. 이동 생성자나 이동 대입 연산자는 rvalue로부터 자원 소유권을 넘겨받도록 정의할 수 있습니다.

```cpp
#include <iostream>
#include <string>
#include <utility>

int main() {
    std::string source = "large payload";
    std::string destination = std::move(source);
    std::cout << destination << '\n';
}
```

`std::move(source)`가 문자열의 버퍼를 직접 옮기는 것은 아닙니다. 표현식을 이동 가능한 값 범주로 캐스팅하고, 그 결과에 맞는 이동 생성자나 이동 대입 연산자가 선택될 기회를 줍니다. 실제 이동 여부와 비용은 해당 타입의 연산자 구현에 달려 있습니다. 이동된 객체는 유효하지만 값은 명세가 별도로 보장하지 않는 한 특정 문자열일 것이라고 기대하면 안 됩니다.

`const` 객체에 `std::move`를 적용해도 보통 이동 오버로드가 요구하는 비-const rvalue 참조에 맞지 않으므로 복사가 선택될 수 있습니다. 불필요한 `std::move`는 최적화나 반환값 생략을 방해할 수도 있으므로 의미가 분명한 소유권 전달 지점에만 사용하세요.

## 5. 전달 참조와 완벽 전달

함수 템플릿의 타입 추론 위치에 있는 `T&&`는 전달 참조(forwarding reference)로 동작할 수 있습니다. 이름 붙은 매개변수 `value`는 식으로 사용할 때 lvalue이므로, 원래 인자가 lvalue인지 rvalue인지 보존하려면 `std::forward<T>(value)`를 사용합니다.

```cpp
#include <iostream>
#include <string>
#include <utility>

void consume(const std::string&) { std::cout << "복사 가능한 경로\n"; }
void consume(std::string&&)      { std::cout << "이동 가능한 경로\n"; }

template <class T>
void relay(T&& value) {
    consume(std::forward<T>(value));
}

int main() {
    std::string name = "Ada";
    relay(name);                 // lvalue 경로
    relay(std::string("Lin"));  // rvalue 경로
}
```

`std::forward`는 `T`의 추론 결과를 바탕으로 호출자가 넘긴 값 범주를 보존합니다. 반면 `std::move`는 이름만 보고 무조건 rvalue로 캐스팅합니다. 일반적인 전달용 템플릿 매개변수에는 `std::forward<T>`를, 소유권을 넘기려는 명시적 지점에는 `std::move`를 사용합니다.

## 6. 가변 인자 템플릿으로 래퍼 만들기

가변 인자 템플릿은 타입과 값의 개수가 정해지지 않은 인자 묶음을 받습니다. `class... Args`는 타입 묶음, `Args...`는 그 묶음의 펼침(pack expansion)입니다. 인자 수는 `sizeof...(args)`로 얻습니다.

```cpp
#include <iostream>

void print_all() { std::cout << '\n'; } // 종료 오버로드

template <class First, class... Rest>
void print_all(const First& first, const Rest&... rest) {
    std::cout << first;
    if (sizeof...(rest) != 0) std::cout << ' ';
    print_all(rest...);
}

int main() {
    print_all("user", 42, 3.5); // user 42 3.5
}
```

재귀 전개 방식에서는 인자가 0개인 종료 조건이 필요합니다. 더 복잡한 제네릭 코드는 예외 안전성, 오버로드 해석, 각 인자의 전달 범주까지 설계해야 합니다. 같은 기능을 표준 라이브러리가 제공한다면 검증된 라이브러리를 우선 사용합니다.

가변 인자를 컨테이너 생성자까지 전달할 때는 완벽 전달을 사용하면 임시 객체를 중간에서 불필요하게 복사하는 일을 줄일 수 있습니다.

```cpp
#include <string>
#include <utility>
#include <vector>

struct User {
    User(std::string name, int level) : name(std::move(name)), level(level) {}
    std::string name;
    int level;
};

template <class... Args>
User& add_user(std::vector<User>& users, Args&&... args) {
    users.emplace_back(std::forward<Args>(args)...);
    return users.back();
}
```

`emplace_back`은 컨테이너 내부에서 원소를 생성하도록 인자를 전달합니다. `push_back(User(...))`보다 중간 임시 객체를 피할 수 있는 경우가 있지만, 항상 더 빠르다고 단정할 수는 없습니다. 코드의 가독성과 실제 타입 동작을 함께 보세요.

## 7. C++11 문법 도구 상자

### `auto`와 `decltype`

`auto`는 초기화 식으로부터 타입을 추론합니다. 긴 반복자 타입이나 람다의 익명 타입을 다룰 때 편리합니다.

```cpp
auto count = 3;              // int
const auto ratio = 0.5;      // const double
auto predicate = [](int x) { return x > 0; };
```

`decltype(expression)`은 표현식의 타입을 가져옵니다. `auto`처럼 값의 `const`나 참조를 무조건 제거하는 규칙이 아니므로, 타입을 그대로 이어야 할 때 유용합니다.

```cpp
int value = 1;
decltype(value) copied = 2;   // int
decltype((value)) alias = value; // int&: 괄호 안의 식은 lvalue
```

### 중괄호 초기화와 `nullptr`

중괄호 초기화는 축소 변환을 막아 실수 가능성을 줄입니다.

```cpp
int ok{3};
// int bad{3.14}; // 오류: double에서 int로 축소 변환
```

다만 `std::initializer_list` 생성자 오버로드가 우선 선택되는 상황이 있어, 컨테이너 생성자의 인자 의미가 괄호와 다를 수 있습니다. 중괄호를 쓸 때는 의도한 오버로드가 선택되는지 살펴보세요.

널 포인터는 정수 상수 `0`이나 구현별 `NULL` 매크로보다 타입이 분명한 `nullptr`로 표현합니다. 오버로드가 있는 함수에서 포인터 인자를 명확히 지정하는 데 특히 유용합니다.

### C++11 표준 컨테이너와 범위 기반 반복

`std::array`는 크기가 타입에 포함되는 고정 크기 배열이고, `std::forward_list`는 단방향 연결 리스트입니다. `std::unordered_map`과 `std::unordered_set`은 해시 기반 컨테이너로 평균적인 검색이 빠르지만, 순회 순서는 정해져 있지 않으며 충돌이 많으면 최악의 성능이 나빠질 수 있습니다.

```cpp
#include <iostream>
#include <unordered_map>

int main() {
    std::unordered_map<std::string, int> visits{{"home", 4}, {"docs", 7}};
    for (const auto& entry : visits) {
        std::cout << entry.first << ": " << entry.second << '\n';
    }
}
```

순회 결과의 정렬이 필요하면 `std::map`을 선택하거나 별도 정렬을 해야 합니다. 해시 컨테이너의 우연한 출력 순서에 의존하지 마세요. `override`는 부모 가상 함수 재정의 의도를 검사하고, `final`은 재정의나 상속을 막는 의도를 나타냅니다.

## 8. 종합 예제: 콜백을 보관하는 간단한 작업 큐

아래 예제는 서로 다른 람다를 `std::function`으로 저장하고, 인자를 가진 작업을 값 캡처로 안전하게 예약합니다. 실제 비동기 스케줄러가 아니라 호출 객체 저장과 실행 흐름을 학습하기 위한 작은 예입니다.

```cpp
#include <functional>
#include <iostream>
#include <string>
#include <utility>
#include <vector>

class TaskQueue {
public:
    template <class F>
    void add(F&& task) {
        tasks_.emplace_back(std::forward<F>(task));
    }

    void run_all() {
        std::vector<std::function<void()>> ready;
        ready.swap(tasks_);
        for (auto& task : ready) task();
    }

private:
    std::vector<std::function<void()>> tasks_;
};

int main() {
    TaskQueue queue;
    std::string label = "배포";
    int build = 17;

    queue.add([label, build] {
        std::cout << label << " 빌드 " << build << " 완료\n";
    });
    queue.add([] { std::cout << "정리 작업 완료\n"; });
    queue.run_all();
}
```

이 예제에서 `add`의 `F&&`는 전달 참조로 동작합니다. `std::forward<F>`로 람다를 `std::function<void()>`에 전달하고 필요한 값을 복사해 저장합니다. 현재 작업을 지역 벡터로 옮긴 뒤 순회하므로 콜백이 큐에 추가한 작업은 다음 `run_all()`에서 실행됩니다. 이 예제는 단일 스레드 흐름이며, 작업이 예외를 던지면 현재 배치의 실행을 중단합니다.

## 9. 연습 문제

### 문제 1: 캡처 방식

다음 람다가 참조 캡처를 사용하면 어떤 수명 문제가 생길 수 있나요? 더 안전한 캡처를 작성하세요.

```cpp
std::function<int()> make_reader() {
    int value = 5;
    return [&value] { return value; };
}
```

### 문제 2: `move`와 `forward`

`relay(T&& value)`의 본문에서 `consume(value)` 대신 `consume(std::forward<T>(value))`를 사용하는 이유를 설명하세요. 여기서 `std::move(value)`를 쓰면 무엇이 달라지나요?

### 문제 3: 바인더를 람다로 바꾸기

`std::bind(scale, 3, _1)`과 같은 동작을 하는 람다를 작성하세요. `scale(a, b)`는 `a * b`를 반환한다고 가정합니다.

### 문제 4: 해시 컨테이너

`unordered_map`의 순회 출력이 실행마다 달라질 수 있는 이유와 키 순서가 필요한 경우의 선택을 말해보세요.

### 정답 및 해설

1. `make_reader`가 반환된 뒤 지역 변수 `value`는 수명이 끝나므로 참조 캡처는 댕글링 참조가 됩니다. `[value] { return value; }`로 복사 캡처하면 이 예제에서는 안전합니다.
2. `value`는 이름이 붙은 표현식이라 본문에서 lvalue로 취급됩니다. `std::forward<T>`는 호출자가 전달한 lvalue/rvalue 구분을 보존합니다. `std::move`는 lvalue로 전달된 경우에도 무조건 이동 가능한 범주로 바꾸므로, 일반 전달 함수의 의미를 보존하지 않습니다.
3. `auto times_three = [](int value) { return 3 * value; };`입니다. 고정 인자와 나머지 인자가 드러나므로 호출 의도가 읽기 쉽습니다.
4. 해시 컨테이너는 해시 버킷 기반이라 원소의 정렬 순서를 약속하지 않습니다. 정렬된 키 순회가 필요하면 `std::map`을 사용하거나 키를 별도로 모아 정렬합니다.

## 용어 사전

- **호출 가능 객체(callable):** 함수 호출 문법으로 실행할 수 있는 함수, 함수 객체, 람다 등.
- **클로저(closure):** 람다 식과 캡처한 상태를 담는 익명 함수 객체.
- **캡처(capture):** 람다 바깥 변수를 복사하거나 참조로 가져오는 규칙.
- **타입 소거(type erasure):** 구체 타입을 감추고 공통 인터페이스 뒤에 보관하는 기법. `std::function`이 이를 활용합니다.
- **플레이스홀더(placeholder):** `std::bind` 결과가 나중 호출에서 받을 인자의 위치 표식.
- **lvalue / rvalue:** 식의 값 범주. 대략 이름이 있는 객체 식과 임시 객체 식을 구분하는 데 출발점으로 사용합니다.
- **이동 의미론(move semantics):** 복사 대신 자원 소유권을 옮기는 연산을 제공하는 타입 설계 방식.
- **전달 참조(forwarding reference):** 타입 추론 문맥의 `T&&`가 lvalue/rvalue 인자를 모두 받아 그 구분을 보존할 수 있는 매개변수 형태.
- **완벽 전달(perfect forwarding):** `std::forward<T>`로 호출자의 인자 타입과 값 범주를 가능한 한 보존하여 전달하는 방식.
- **팩 확장(pack expansion):** 가변 인자 템플릿의 타입/값 묶음을 실제 매개변수 목록이나 표현식으로 펼치는 것.
- **축소 변환(narrowing conversion):** 표현 가능한 값이나 정밀도가 줄 수 있는 변환. 중괄호 초기화는 많은 축소 변환을 거부합니다.

## 원문 참고

아래 자료의 본문을 확인해 개념 범위와 예제를 대조한 뒤, 한국어 학습 흐름으로 재구성했습니다. 문장은 옮겨 적지 않고 독립적인 설명과 예제를 작성했습니다.

- 자료 141831721 — [C++11 문법과 표준 라이브러리 정리](https://lvynote.blog.csdn.net/article/details/141831721)
- 자료 141871371 — [이동 의미론과 람다 표현식](https://lvynote.blog.csdn.net/article/details/141871371)
- 자료 141895959 — [람다, 가변 인자 템플릿과 이동 관련 정리](https://lvynote.blog.csdn.net/article/details/141895959)
- 자료 141902772 — [`std::function`과 `std::bind`](https://lvynote.blog.csdn.net/article/details/141902772)
