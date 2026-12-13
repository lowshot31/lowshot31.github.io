---
title: Git 저장소 올리기, 부분 체크아웃과 ignore 바로잡기
description: 원격 저장소 연결·느린 clone 진단·sparse checkout·이미 추적 중인 파일의 ignore 처리까지 실습한다.
stage: git-workflows
order: 204
kind: 원문 기반 심화 교재
publish: true
source_ids: [139204784, 155386895, 150533393, 150228596, 145677655, 145671497]
coverage_status: authored_from_read_bodies
---

# Git 저장소 올리기, 부분 체크아웃과 ignore 바로잡기

## 원격으로 첫 push 하기

로컬 디렉터리를 Git으로 관리할 때는 먼저 `.gitignore`를 준비하고, 커밋될 파일을 살핀 후 커밋한다. Git 기본 브랜치는 환경에 따라 `main` 또는 다른 이름일 수 있으므로 `master`를 가정하지 않는다.

```sh
cd my-project
git init
git status --short
git add .
git diff --cached --stat
git diff --cached
git commit -m "Initialize project"
git branch --show-current
git remote add origin https://example.com/owner/project.git
git push -u origin HEAD
```

`git diff --cached`로 민감 정보, 빌드 산출물, 개인 설정이 스테이징되지 않았는지 확인한다. `HEAD`를 원격에 밀면 현재 브랜치를 사용하므로 실제 원격 이름과 정책에 맞게 조정한다. SSH remote를 사용하면 공개키를 등록하고, 서버 호스트 키 지문을 신뢰 경로에서 확인한다.

## 충돌·인증 문제를 좁히기

먼저 현재 상태를 기록한다.

```sh
git status --short --branch
git remote -v
git branch --show-current
```

작업물이 있다면 안전하게 커밋하거나 stash를 만든 뒤 원격 변경을 통합한다. rebase를 선택했다면 충돌 파일을 해결하고 `git add`한 다음 `git rebase --continue`한다. `git stash pop` 이후 충돌이 발생할 수도 있으니 stash 내용을 적용하기 전에 변경 상태를 확인한다. 푸시 권한 오류는 URL·계정·SSH 키·토큰 권한을 점검한다. 기존 커밋을 무작정 `reset --hard` 또는 force push로 덮지 않는다.

서버가 재설치되어 알려진 호스트 키와 달라졌다는 경고가 나오면, 서버의 새 지문을 관리자 콘솔 등 신뢰할 수 있는 채널로 검증한 다음 해당 항목만 제거한다.

```sh
ssh-keygen -R server.example.com
```

검증 전에 경고를 무시하거나 키 파일 전체를 삭제하면 중간자 공격을 알아채기 어려워진다. 클라이언트 설정은 목적지별 `Host`, `HostName`, `User`, `IdentityFile`, `IdentitiesOnly yes`로 분리해 여러 키가 섞이는 문제를 줄일 수 있다.

## 저장소가 느릴 때

지연 문제를 네트워크·DNS·프록시·서버 응답·저장소 크기로 나눠 본다. 승인된 프록시가 있다면 현재 셸에서 임시 적용하고, 비밀 정보가 들어간 주소를 전역 Git 설정이나 스크립트에 남기지 않는다. 얕은 복제는 최근 기록만 받는 방법이다.

```sh
git clone --depth 1 --single-branch --branch main <repo-url>
```

나중에 전체 기록이 필요하면 다음을 시도할 수 있다.

```sh
git -C project fetch --unshallow
```

서버가 partial clone 필터를 지원하면 전체 디렉터리를 받아도 blob 다운로드를 미룰 수 있다.

```sh
git clone --filter=blob:none --sparse <repo-url>
cd project
git sparse-checkout init --cone
git sparse-checkout set docs/tutorial
```

Sparse checkout은 working tree에 나타나는 경로를 줄이고, `--filter=blob:none`은 사용하지 않는 파일 본문(blob) 다운로드를 늦춘다. 서버 지원과 작업 방식, submodule은 별도 점검한다. 프로젝트 일부를 타인에게 전달하려면 원본 ZIP이나 bundle처럼 기록 보존 범위를 명시하는 방법도 있지만, 산출물 출처와 저장소 정책을 확인한다.

## `.gitignore`를 뒤늦게 고쳤을 때

`.gitignore`는 아직 추적되지 않은 파일을 새로 추적하지 않도록 돕는다. 이미 커밋되어 인덱스에 등록된 경로를 과거로 되돌리지는 않는다.

```sh
printf '\n.env\n' >> .gitignore
git add -- .gitignore
git rm --cached .env
git status --short
git diff --cached --name-status
git diff --cached -- .gitignore
git commit -m "Stop tracking local environment file"
```

`--cached`는 로컬 파일을 디스크에서 삭제하지 않고 Git 인덱스에서만 제거한다. 디렉터리를 재귀적으로 처리하려면 경로를 정확히 확인하고 `git rm -r --cached <directory>`를 사용한다. 이미 비밀 값이 커밋에 들어갔다면 이후 커밋에서 삭제하는 것만으로 과거 기록의 유출이 해결되지 않는다. 자격 증명을 즉시 폐기·교체하고, 기록 정리가 필요하면 영향받는 사용자와 협의해 절차를 진행한다.

## 연습과 답

1. 큰 저장소의 최근 브랜치 한 개만 필요하다. 어떤 선택지를 쓸 수 있는가?
2. `.gitignore`에 `.env`를 추가했는데도 수정 파일로 보인다. 왜이며, 로컬 사본을 유지하려면?
3. SSH의 host key가 바뀌었다는 경고를 받았다. 바로 `ssh-keygen -R`을 해도 되는가?

**답** 1) `--depth 1 --single-branch`를 사용한다. 특정 경로만 필요하면 `--filter=blob:none --sparse`도 검토한다. 2) 이미 추적 중이기 때문이다. `.gitignore` 갱신을 스테이징하고 `git rm --cached .env`로 인덱스에서만 제거한 뒤 두 변경을 함께 커밋한다. 3) 먼저 새 지문을 신뢰 경로로 확인하고, 해당 호스트 키만 갱신한다.

## 용어

- **remote**: 원격 저장소의 별칭과 URL 설정.
- **shallow clone**: 제한된 과거 커밋 깊이만 복제한 저장소.
- **sparse checkout**: working tree에 일부 경로만 선택해 표시하는 기능.
- **인덱스(staging area)**: 다음 커밋에 포함할 변경을 기록하는 영역.
- **host key**: SSH 서버의 신원을 검증하는 공개키.

## 원문 출처

- [139204784 — Gitee 저장소 생성·업로드 흐름](https://lvynote.blog.csdn.net/article/details/139204784)
- [155386895 — 해외망에서 Gitee clone이 느릴 때의 선택지](https://lvynote.blog.csdn.net/article/details/155386895)
- [150533393 — GitHub 특정 하위 디렉터리만 checkout](https://lvynote.blog.csdn.net/article/details/150533393)
- [150228596 — SSH 키 재설정과 Git 충돌 처리](https://lvynote.blog.csdn.net/article/details/150228596)
- [145677655 — 커밋 이후 `.gitignore`를 수정하는 방법](https://lvynote.blog.csdn.net/article/details/145677655)
- [145671497 — Ubuntu 프로젝트 디렉터리를 Git 원격 저장소로 올리기](https://lvynote.blog.csdn.net/article/details/145671497)
