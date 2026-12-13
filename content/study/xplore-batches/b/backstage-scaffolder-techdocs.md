---
title: Backstage로 표준 프로젝트를 만들고 문서를 배포하기
description: Scaffolder 템플릿의 입력·작업 단계로 서비스를 생성하고, TechDocs에서 저장소의 Markdown을 빌드해 카탈로그와 연결하는 흐름을 학습한다.
stage: backstage-scaffolder-techdocs
order: 96
kind: 원문 기반 심화 교재
publish: true
source_ids: [153273037, 153274819]
coverage_status: authored_from_read_bodies
---

# Backstage로 표준 프로젝트를 만들고 문서를 배포하기

이 장은 Backstage Scaffolder와 TechDocs에 관한 두 원문을 함께 읽고, 팀이 표준 서비스를 만들고 문서를 찾을 수 있도록 하는 흐름을 설명한다. Scaffolder는 템플릿에 따라 저장소와 파일을 생성하며, TechDocs는 서비스 저장소의 Markdown 문서를 빌드해 Backstage에서 제공한다. 원문에 나온 액션 이름과 설정은 Backstage 플러그인 버전에 따라 바뀔 수 있으므로 실제 설치 버전의 공식 문서를 확인한다.

## 1. 템플릿은 반복 가능한 프로젝트 생성 레시피다

매번 저장소를 복사해 시작하면 폴더 구조, 필수 설정, CI 파이프라인, 보안 기본값, 카탈로그 정보가 조금씩 달라질 수 있다. Scaffolder 템플릿은 이 과정을 선언적으로 정의한다.

- **parameters**: 생성할 이름, 소유 팀, 저장소 위치 등 사용자 입력을 설명한다.
- **steps**: 입력 검증 후 실행할 순서 있는 액션 목록이다.
- **skeleton**: 생성할 코드와 설정 파일의 골격이다.
- **output**: 생성 결과에 연결하는 저장소·카탈로그 링크다.

일반적인 실행 순서는 다음과 같다.

```text
템플릿 선택과 입력 폼 제출
        ↓ 입력 검증
코드 골격 가져오기 + 입력값 치환
        ↓
저장소 생성·코드 게시
        ↓
catalog-info.yaml을 카탈로그에 등록
        ↓
생성 결과 링크 반환
```

원문은 `fetch:template`, `publish:github`, `catalog:register` 예를 사용한다. 각 액션은 별도 권한과 자격 증명을 사용할 수 있으므로, 템플릿을 실행할 수 있는 사용자, Git 제공자 토큰 범위, 허용 호스트, 생성 저장소의 조직·기본 브랜치 정책을 제한해야 한다. 사용자 입력은 템플릿 파일이나 셸 명령에 그대로 삽입하기 전에 검증하고 이스케이프한다.

## 2. 입력과 결과값을 연결하는 최소 템플릿 예

다음 YAML은 구조를 보여주는 단순화한 예시다. 실제 버전의 Template schema, UI 필드, action ID 및 출력 형식은 검증된 프로젝트 문서에서 맞춘다.

```yaml
apiVersion: scaffolder.backstage.io/v1beta3
kind: Template
metadata:
  name: node-service
  title: Node.js 서비스 시작
spec:
  owner: group:default/platform
  type: service
  parameters:
    - title: 서비스 정보
      required: [name, owner, repoUrl]
      properties:
        name:
          title: 서비스 ID
          type: string
        owner:
          title: 담당 팀
          type: string
        repoUrl:
          title: 게시할 GitHub 저장소
          type: string
          ui:field: RepoUrlPicker
          ui:options:
            allowedHosts: [github.com]
  steps:
    - id: fetch
      name: 기본 파일 만들기
      action: fetch:template
      input:
        url: ./skeleton
        values:
          name: ${{ parameters.name }}
          owner: ${{ parameters.owner }}
    - id: publish
      name: 저장소 게시
      action: publish:github
      input:
        repoUrl: ${{ parameters.repoUrl }}
    - id: register
      name: 카탈로그 등록
      action: catalog:register
      input:
        repoContentsUrl: ${{ steps.publish.output.repoContentsUrl }}
        catalogInfoPath: /catalog-info.yaml
  output:
    links:
      - title: 저장소 보기
        url: ${{ steps.publish.output.remoteUrl }}
```

표준화에서 가장 중요한 부분은 YAML 문법 자체보다 어떤 값을 받아 어떤 액션에 넘기는지 명확히 하는 것이다. 예제에서 `repoUrl`은 위의 `parameters` 선언에 함께 추가되어야 하고, `publish` 액션에서 요구하는 입력 구조와 출력 필드도 설치한 provider action에 맞아야 한다. 이를 생략한 채 예제를 그대로 붙여 넣으면 검증이 실패할 수 있다.

## 3. 템플릿은 서비스 디렉터리와 문서 주소까지 생성한다

코드 골격 안에는 서비스 식별자와 owner를 반영한 `catalog-info.yaml`을 포함한다. 생성 후 카탈로그에 등록되면 서비스가 검색되고, 다른 Backstage 기능이 이를 참조할 수 있다. 템플릿은 `mkdocs.yml`과 문서 디렉터리도 함께 만들어 TechDocs를 시작할 수 있게 한다.

```text
skeleton/
├─ catalog-info.yaml
├─ mkdocs.yml
└─ docs/
   ├─ index.md
   ├─ api.md
   └─ troubleshooting.md
```

이 연결은 새 프로젝트가 “저장소는 만들어졌지만 어디서 찾고 어떻게 사용하는지 모르는” 상태로 남지 않도록 돕는다. 다만 템플릿 생성과 카탈로그 등록이 성공했다고 해서 문서가 정확하거나 서비스가 운영 준비를 마쳤다는 뜻은 아니다. 팀은 생성 결과를 검토하고, 소유자·API·실행 절차·보안 설명을 실제 구현에 맞게 고쳐야 한다.

## 4. TechDocs는 저장소의 Markdown을 문서 사이트로 만든다

TechDocs는 문서를 소스 코드와 같은 저장소에서 Markdown으로 관리하고, MkDocs 설정 파일로 사이트 이름과 내비게이션을 구성하는 “문서 즉 코드” 접근이다. 카탈로그 엔티티에는 `backstage.io/techdocs-ref` 주석으로 문서 소스 위치를 연결할 수 있다.

```yaml
# catalog-info.yaml 일부
metadata:
  name: order-processing
  annotations:
    backstage.io/techdocs-ref: dir:.
```

```yaml
# mkdocs.yml 일부
site_name: 주문 처리 서비스 문서
nav:
  - 소개: index.md
  - API 참고: api.md
  - 문제 해결: troubleshooting.md
plugins:
  - techdocs-core
```

서비스 문서가 짧아도 시작 페이지, 사용 절차, API, 장애 대응을 분리해 찾기 쉽게 한다. 문서 파일의 제목과 `nav` 경로가 실제 파일 이름과 맞는지 확인한다.

## 5. 문서 빌드 방식과 저장소는 환경에 맞게 고른다

개발 중에는 Backstage 백엔드가 문서를 가져와 MkDocs를 실행하고 로컬 저장소에 결과를 쓸 수 있다. 운영 환경에서는 CI/CD에서 문서를 빌드하고, S3 같은 객체 저장소나 다른 지원 publisher로 정적 산출물을 배포하는 구성이 자주 쓰인다.

```text
개발용: Backstage backend가 원본 가져오기 → 빌드 → 로컬 저장
운영용: CI가 원본 빌드 → 객체 저장소에 게시 → Backstage가 읽어 제공
```

어느 구성에서도 TechDocs 프런트엔드는 문서 인덱스와 리더 화면을 제공하고, 백엔드는 정적 파일을 가져와 전달하는 역할을 한다. 운영 Publisher·인증·스토리지 접근은 실제 배포 요건에 맞춰 설정하고, 문서 갱신 시점과 캐시 무효화도 정한다. 저장소가 비공개라면 CI와 Backstage 서비스 계정 모두 필요한 권한만 받도록 한다.

## 6. 생성 작업과 문서 사이트의 종단 간 검토

새 `email-notification` 서비스를 만든다면 템플릿에서 이름과 담당 팀을 받는다. 골격 파일에서 이를 `catalog-info.yaml`, 코드 설정, 문서 시작 페이지에 치환한다. 게시 액션이 저장소를 만들고, 카탈로그 등록이 엔티티를 추가한다. TechDocs 참조와 `mkdocs.yml`이 올바르면 문서가 빌드되어 서비스 카탈로그의 문서 탭에서 열린다.

이 흐름을 운영 전에 다음 순서로 확인한다.

1. 필수 입력값과 허용 가능한 이름·저장소 형식을 검증한다.
2. 템플릿 산출물에 기본 테스트·보안 설정·owner가 포함되는지 확인한다.
3. 게시 액션이 최소 권한으로 동작하고 시크릿이 결과 로그에 노출되지 않는지 확인한다.
4. `catalog-info.yaml`의 owner와 문서 참조가 유효한지 확인한다.
5. MkDocs 내비게이션이 존재하는 문서 파일과 일치하는지 확인한다.
6. TechDocs에서 렌더링과 링크를 확인하고 업데이트 절차를 정한다.

## 연습 문제

1. Scaffolder 템플릿의 `parameters`와 `steps`는 각각 무엇을 정의하는가?
2. `catalog:register` 작업을 `publish` 뒤에 두는 일반적인 이유를 설명하라.
3. `backstage.io/techdocs-ref: dir:.`는 무엇을 가리키는가?
4. 개발 환경의 로컬 문서 빌드와 운영용 외부 빌드의 차이를 말하고, 운영 환경에서 검토할 항목을 하나 적어라.

### 정답 및 해설

1. `parameters`는 사용자가 제공할 입력과 폼을, `steps`는 입력을 사용해 생성·게시·등록하는 작업 순서를 정의한다.
2. 새 저장소와 `catalog-info.yaml`이 게시된 뒤 그 위치를 카탈로그에 등록해야 처리기가 실제 파일을 읽을 수 있기 때문이다.
3. 해당 엔티티의 `catalog-info.yaml`을 기준으로 같은 디렉터리의 문서 소스를 찾는다는 뜻이다. 실제 문서 위치가 다르면 올바른 상대 경로를 설정한다.
4. 로컬 빌드는 개발 시 Backstage가 원본을 가져와 직접 빌드하고, 외부 방식은 CI가 미리 빌드해 객체 저장소 등에 게시한다. 운영에서는 스토리지 권한, 비공개 저장소 접근, 갱신·캐시 정책 등을 확인한다.

## 용어 정리

- **Scaffolder**: 입력된 매개변수와 정의된 액션으로 새 소프트웨어 프로젝트를 생성하는 Backstage 기능.
- **Template**: 입력 필드, 작업 단계, 결과 링크를 정의한 YAML 엔티티.
- **Skeleton**: 생성할 코드와 설정의 기본 파일 구조.
- **Action**: 템플릿의 한 단계에서 실행되는 작업.
- **TechDocs**: 저장소의 Markdown 문서를 빌드해 Backstage에서 찾아 읽도록 제공하는 문서 기능.
- **MkDocs**: Markdown 문서를 정적 사이트로 변환하는 생성기.
- **Publisher**: 생성된 문서 정적 파일을 저장·제공 위치에 게시하는 구성요소.
- **문서 즉 코드**: 문서의 원본·리뷰·변경 이력을 코드와 함께 버전 관리하는 방식.
- **카탈로그 엔티티**: 서비스·API·팀과 같은 자산의 식별과 관계를 담은 등록 단위.

## 원문 자료

- [Backstage Scaffolder와 Node.js 서비스 템플릿](https://lvynote.blog.csdn.net/article/details/153273037) (ID: `153273037`)
- [Backstage TechDocs와 문서 즉 코드](https://lvynote.blog.csdn.net/article/details/153274819) (ID: `153274819`)
