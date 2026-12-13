---
title: Laravel Breeze로 인증 흐름과 UI 설치 구조 익히기
description: Breeze의 설치 선택이 스택별 파일·의존성 배치로 이어지는 흐름부터 로그인 화면, 라우트, 요청 검증, 세션 처리를 연결해 학습한다.
stage: laravel-breeze-auth-scaffolding
order: 98
kind: 원문 기반 심화 교재
publish: true
source_ids: [150699914, 150700144, 150701343, 150701486, 150701538]
coverage_status: authored_from_read_bodies
---

# Laravel Breeze로 인증 흐름과 UI 설치 구조 익히기

Laravel Breeze는 로그인 기능을 숨겨진 서비스로 제공하기보다, 인증에 필요한 라우트·컨트롤러·요청 검증·화면 코드를 애플리케이션에 복사해 개발자가 수정할 수 있게 해주는 스타터 키트다. 이 장은 설치 선택이 어떤 파일을 구성하고, 사용자가 로그인 폼을 제출했을 때 어떤 경로로 처리되는지를 연결한다. 예시 경로와 파일 구성은 Laravel/Breeze 버전과 선택한 스택에 따라 달라질 수 있으므로 현재 프로젝트의 설치 결과를 확인해야 한다.

## 1. 설치 명령은 기술 스택 선택기다

`php artisan breeze:install`은 공통 작업을 한 번 실행하는 명령이 아니다. Blade, Livewire, Inertia 기반 React/Vue, API 전용 중 선택한 스택에 맞는 설치 함수를 호출하고, 그 함수가 필요한 의존성과 stub 파일만 배치한다.

- Blade는 서버 렌더링 템플릿(`.blade.php`)과 Alpine 같은 프런트엔드 보조 도구를 사용한다.
- Inertia React/Vue는 PHP 라우트와 컨트롤러를 유지하면서 JSX 또는 Vue 페이지를 연결한다.
- Livewire는 PHP 중심의 동적 UI 구성요소와 Blade 화면을 사용한다.
- API 전용 선택은 화면 파일 없이 인증용 백엔드 구성을 설치한다.

Breeze의 구현은 `InstallCommand`가 스택 입력을 읽고, trait의 스택별 메서드에 작업을 위임하는 구조로 설명된다. 예를 들면 Blade 설치 메서드는 Node 패키지 목록을 갱신하고, 컨트롤러·뷰·Blade 컴포넌트 stub을 프로젝트 디렉터리에 복사하며, Tailwind/Vite 설정 파일을 배치한다. Inertia Vue 설치 메서드는 Inertia Laravel, Sanctum, Ziggy 같은 Composer 패키지와 Vue/Inertia/Vite 플러그인 의존성을 설정하고, `resources/js/Pages` 및 `Layouts`의 Vue 파일을 복사한다. 즉, 스택은 화면 기술만 고르는 옵션이 아니라 설치 산출물 전체를 결정한다.

```text
php artisan breeze:install
# 대화형 선택: 예) Blade, 다크 모드 여부, 테스트 프레임워크

npm install
npm run dev
php artisan migrate
```

설치 후 위 단계는 프런트엔드 의존성을 준비하고 개발 빌드를 구동한 다음, 인증 기능에 필요한 데이터베이스 변경을 적용한다. 기존 앱에 설치한다면 변경 파일을 확인하고, 이미 존재하는 `package.json`, 라우트, CSS 설정과 충돌하는지 검토한다.

## 2. stub 복사와 스택별 의존성을 읽는다

stub은 설치 시 복사할 미리 준비된 템플릿이다. 원문은 `stubs/default` 및 `stubs/inertia-vue` 같은 스택별 원본 디렉터리와 `copyDirectory`, `copy` 사용을 소개한다. 이를 통해 기능을 새 프로젝트에 맞춰 생성하고, 범용 설치가 불필요한 프런트엔드 코드를 한꺼번에 포함하지 않도록 한다.

```php
// 개념을 설명하기 위해 축약한 예시: 실제 메서드명은 설치된 Breeze 버전에서 확인
trait InstallsBladeStack
{
    protected function installBladeStack(): void
    {
        $this->updateNodePackages(fn (array $packages) => [
            'alpinejs' => '^3.4.2',
        ] + $packages);

        (new Filesystem)->copyDirectory(
            __DIR__.'/../../stubs/default/resources/views',
            resource_path('views'),
        );
    }
}
```

`updateNodePackages`는 프런트엔드 의존성 목록을 합치는 역할, 파일 시스템 복사는 화면과 컨트롤러 템플릿을 프로젝트로 가져오는 역할이다. 실무에서는 설치 명령 실행 뒤 `git diff`, `composer.json`, `package.json`, `resources/`, `routes/`를 함께 확인하면 어떤 선택이 어떤 변경을 만들었는지 추적하기 쉽다. 이 코드 조각은 구조를 설명하는 새 예시이며 원문의 코드를 그대로 복제한 것이 아니다.

## 3. 로그인 화면에서 요청까지 이어 붙인다

Breeze 화면은 로그인·가입·비밀번호 재설정·이메일 인증·프로필 관리 등 인증에 필요한 폼을 제공한다. Blade 스택에서는 `resources/views` 아래의 Blade 템플릿과 `<x-app-layout>`, `<x-guest-layout>` 같은 컴포넌트를 사용한다. 보호된 앱 화면은 App 레이아웃, 로그인 같은 공개 화면은 Guest 레이아웃으로 감싼다. 레이아웃 컴포넌트의 슬롯은 페이지 본문이 삽입될 위치이며, 헤더와 내비게이션 같은 반복 UI를 한곳에서 관리하게 해준다.

로그인 요청의 개념적인 순서는 다음과 같다.

```text
GET /login  -> 폼을 보여주는 create 액션 (guest 미들웨어)
POST /login -> LoginRequest 검증 및 인증 시도
성공         -> 세션 ID 재생성 -> 원래 가려던 페이지 또는 대시보드로 이동
실패         -> 검증 오류를 화면에 표시
```

원문에서 소개한 `routes/auth.php`에는 URL과 컨트롤러 메서드의 연결이 있고, `AuthenticatedSessionController`는 화면을 반환하는 `create`와 제출을 처리하는 `store`를 맡는다. `store(LoginRequest $request)`처럼 Form Request를 주입하면 컨트롤러에 도달하기 전에 요청 권한·입력 검증·인증 시도를 별도 클래스로 정리할 수 있다. 로그인 요청 객체는 이메일/비밀번호 검증, 인증 실패 제한, `Auth::attempt`를 처리하며, 컨트롤러는 성공 뒤 세션을 재생성하고 리다이렉트를 수행한다.

```php
// 학습용 흐름 예시: 실제 프로젝트 클래스와 반환 타입에 맞춰 조정
public function store(LoginRequest $request)
{
    $request->authenticate();
    $request->session()->regenerate();

    return redirect()->intended('/dashboard');
}
```

세션 재생성은 로그인 전 세션 식별자를 계속 쓰지 않도록 바꾸는 보안 조치다. `intended` 리다이렉트는 인증이 필요해 로그인으로 보내졌던 사용자를 로그인 성공 후 원래 목적지로 돌려보낸다. 성공 URL을 무조건 고정하기 전에 앱의 접근 제어 의도에 맞는지 확인한다.

## 4. 폼과 컨트롤러의 책임을 나눈다

폼은 사용자 입력을 받고, 라우트는 URL을 액션에 연결하며, Form Request는 입력의 유효성과 인증을 검사하고, 컨트롤러는 성공·실패 뒤의 애플리케이션 흐름을 조정한다. 이 역할을 한 메서드에 모두 넣으면 폼 수정과 정책 변경의 영향 범위를 구분하기 어렵다.

Blade 폼에서는 `@csrf`로 CSRF 토큰을 포함하고, `x-input-label`, `x-text-input`, `x-input-error`, 기본 버튼 같은 재사용 컴포넌트를 이용해 입력/오류 표시를 통일할 수 있다. React/Vue/Inertia 스택에서는 이에 대응하는 페이지 및 레이아웃 컴포넌트를 사용하므로, Blade 태그를 그대로 가져다 쓸 수는 없다.

## 5. 실습: 로그인 경로를 추적한다

새 Laravel 개발 환경에서 Breeze를 설치했다고 가정한다. 다음 점검을 수행한다.

1. 설치 과정에서 선택한 스택을 기록하고 `composer.json`, `package.json`, `resources/`의 변경을 확인한다.
2. `/login`의 GET/POST 라우트를 찾아 각각 어떤 액션을 호출하는지 적는다.
3. 폼에 CSRF 토큰이 포함됐는지 확인하고, 로그인 요청의 유효성 검사 위치를 찾는다.
4. 인증 실패가 어떻게 오류 메시지로 돌아오는지 확인한다.
5. 로그인 성공 후 세션 재생성과 intended redirect가 일어나는 위치를 확인한다.

### 연습 문제

1. API 전용 스택 선택 시 Blade 로그인 화면 stub까지 복사하지 않는 이유는 무엇인가?
2. GET `/login`과 POST `/login`의 역할을 구분하라.
3. 인증 성공 뒤 세션을 재생성하는 이유와 intended redirect의 목적을 설명하라.
4. Blade 화면을 Inertia Vue 스택에 그대로 복사하면 문제가 되는 이유를 한 가지 이상 적어라.

### 답과 확인 기준

1. API 전용 선택은 프런트엔드 화면 없이 백엔드 인증 구성을 제공하므로 불필요한 UI와 의존성을 추가하지 않기 위해서다.
2. GET은 로그인 폼을 표시하고, POST는 입력을 검증하고 인증을 시도한다.
3. 세션 재생성은 인증 전후 세션 식별자를 갱신하는 보안 조치다. intended redirect는 인증 때문에 막혔던 원래 목적지로 성공 후 돌아가게 한다.
4. Blade 템플릿과 Vue 컴포넌트는 렌더링 모델과 파일 형식, 빌드 의존성이 다르다. Vue 스택에는 해당 페이지 및 레이아웃 stub과 관련 패키지를 사용해야 한다.

## 핵심 용어

- **스타터 키트**: 기본 기능과 파일 구성을 프로젝트에 제공하는 출발점.
- **stub**: 설치 시 복사해 실제 프로젝트의 코드로 삼는 템플릿 파일 묶음.
- **trait**: PHP 클래스에 재사용 메서드를 구성하는 언어 기능. Breeze에서는 스택별 설치 작업을 나누는 구현으로 소개된다.
- **Form Request**: 요청 입력 검증과 권한 확인을 컨트롤러 밖에서 정리하는 Laravel 요청 클래스.
- **Inertia**: 서버 측 라우팅과 프런트엔드 페이지 컴포넌트를 연결하는 방식.
- **CSRF 토큰**: 외부 사이트가 사용자의 의도 없이 폼 요청을 위조하는 것을 막기 위해 요청에 포함하는 검증 값.
- **intended redirect**: 인증 전 사용자가 접근하려던 보호된 경로로 인증 성공 후 되돌리는 이동.

## 읽은 원문

- [Breeze 설치 명령과 선택지 (ID 150699914)](https://lvynote.blog.csdn.net/article/details/150699914)
- [인증 및 프로필 화면 (ID 150700144)](https://lvynote.blog.csdn.net/article/details/150700144)
- [인증 라우트와 백엔드 요청 처리 (ID 150701343)](https://lvynote.blog.csdn.net/article/details/150701343)
- [애플리케이션 레이아웃 (ID 150701486)](https://lvynote.blog.csdn.net/article/details/150701486)
- [기술 스택별 설치 로직 (ID 150701538)](https://lvynote.blog.csdn.net/article/details/150701538)

원문은 특정 구현과 용어를 다룬 학습 자료로 참고했고, 이 장은 흐름을 한국어로 재구성하고 독립적인 예시와 연습 문제를 추가했다. 설치 패키지 버전이나 파일 경로는 사용하는 Breeze/Laravel 버전에서 다시 확인한다.
