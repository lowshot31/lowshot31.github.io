---
title: "Git 변경 검토에서 브랜치와 원격 배포까지"
description: "diff·복구·브랜치·태그·원격 저장소를 안전한 변경 흐름으로 묶고, 오래된 조언은 현재 Git 사용법과 구분한다."
stage: git-history-diff-and-remote-workflow
order: 118
kind: 원문 기반 심화 교재
publish: true
coverage_status: authored_from_read_bodies
source_ids:
  - 150615556
  - 150351879
  - 144833635
  - 144571981
  - 144471238
  - 144358195
sources_read:
  - "150615556"
  - "150351879"
  - "144833635"
  - "144571981"
  - "144471238"
  - "144358195"
---

# Git 변경 검토에서 브랜치와 원격 배포까지

## 이 장에서 배울 것

- 작업 트리·스테이징 영역·커밋을 구별하고 적절한 `git diff`를 선택한다.
- 파일 복구 명령과 커밋 되돌리기의 위험을 구분한다.
- 브랜치 병합·태그·원격 저장소를 작은 흐름으로 연결한다.
- 원문 속 오래된 명령과 부정확한 설명을 비판적으로 교정한다.

## 선행 지식

터미널에서 명령을 실행하고 Git 저장소가 무엇인지 아는 정도면 시작할 수 있다. 작업 트리는 현재 파일, 스테이징 영역은 다음 커밋 후보, 커밋은 저장된 스냅샷이라고 생각하자.

## 1. 커밋 전에 무엇이 달라졌는지 본다

`git diff`는 비교 대상에 따라 보여주는 변화가 달라진다.[^150351879]

| 명령 | 비교 대상 |
| --- | --- |
| `git diff` | 작업 트리와 스테이징 영역 |
| `git diff --cached` | 스테이징 영역과 현재 커밋 |
| `git diff HEAD` | 현재 커밋과 작업 트리 전체 변경 |
| `git diff A..B` | 두 커밋 또는 참조 간 변경 |
| `git diff --stat` | 파일별 변경량 요약 |
| `git diff -w` | 공백 차이를 무시한 비교 |

커밋 직전에 두 가지 검토를 한다. 첫째, `git diff --cached`로 실제 커밋될 내용을 확인한다. 둘째, `git diff`로 아직 stage하지 않은 변경을 확인한다. `-w`는 공백 차이를 숨겨 로직 검토에는 도움이 될 수 있지만, 들여쓰기나 포맷 변경이 중요한 파일에서는 단독 검토 수단으로 쓰지 않는다.

```bash
git status --short
git diff
git diff --cached
git diff --stat
```

## 2. 파일 복구와 커밋 되돌리기

원문은 `reset --soft`, `--mixed`, `--hard`, `checkout -- file`, `revert` 등을 소개한다.[^144358195] 다음은 핵심 차이다.

- `git restore <file>`: 작업 트리 파일을 복원한다. 기본적으로 스테이징되지 않은 수정 내용을 버릴 수 있으므로 먼저 diff를 본다.
- `git restore --staged <file>`: 스테이징만 취소한다. 작업 트리 내용은 유지한다.
- `git reset --soft HEAD~1`: 브랜치 포인터를 옮기되 변경 내용을 stage 상태로 남긴다.
- `git reset --mixed HEAD~1`: 커밋과 stage를 되돌리고 파일 수정은 작업 트리에 남긴다.
- `git reset --hard HEAD~1`: 커밋, stage, 작업 트리를 함께 옮긴다. 미보존 변경을 잃을 수 있다.
- `git revert <commit>`: 지정 커밋의 반대 변경을 새 커밋으로 만든다. 이미 공유한 이력을 되돌릴 때 적합한 선택지다.

원문의 `git checkout -- <file>`은 과거에 쓰던 파일 복구 방식이다. 현대 Git에서는 의도가 더 분명한 `git restore`를 우선 연습한다. `reset --hard`는 설명용으로만 실행하지 말고, 버릴 데이터가 없는지 확인한 뒤 사용한다.

## 3. 이름 바꾸기와 Git의 rename 추론

원문은 폴더 이름을 바꿀 때 `git mv`를 사용한 개인 사례를 설명한다.[^150615556] `git mv old new`는 이동을 편리하게 수행하고 인덱스를 갱신한다. 다만 Git 커밋은 파일 스냅샷을 저장하며 “rename” 자체를 별도 객체로 보관하지 않는다. Git은 이전 파일과 새 파일의 내용 유사도를 바탕으로 변경 이력을 rename으로 추정한다. 따라서 일반 파일 이동 후 `git add -A`를 해도 이력 추정이 가능하며, `git mv`만이 이력을 보존한다는 주장은 정확하지 않다.

```bash
git mv test muduo_test
git status --short
git diff --cached --summary
git diff --cached --find-renames
```

이동 뒤에는 경로에 의존하는 include, 빌드 설정, 테스트 설정을 함께 검색하고, 테스트를 실행한다.

## 4. 브랜치에서 안전하게 기능을 합친다

브랜치는 특정 커밋을 가리키는 이동 가능한 이름이다. 기능은 별도 브랜치에서 만들고, 변경을 합칠 때 충돌을 해결한다.[^144833635]

```bash
git switch -c feature/search
# 파일 편집, 테스트, 커밋
git switch main
git merge --no-ff feature/search
```

현재 `main`의 끝 커밋이 `feature/search`의 끝 커밋의 조상이면, 기본 fast-forward 병합은 `main` 포인터를 `feature/search`까지 앞으로 옮긴다. 위 예시의 `--no-ff`는 포인터만 이동할 수 있는 경우에도 병합 커밋을 만들어 기능 브랜치의 경계를 남긴다. 어느 방식을 쓸지는 저장소 팀 정책에 따른다. [git merge 공식 문서](https://git-scm.com/docs/git-merge#Documentation/git-merge.txt---ff)

충돌 시 `<<<<<<<`, `=======`, `>>>>>>>` 구간을 읽고 최종 의도에 맞는 코드를 작성한 뒤 마커를 제거한다. 해당 파일을 stage하고 테스트한 다음 병합을 완료한다. 단순히 마커를 지우는 것만으로 해결된 것은 아니다.

## 5. 태그로 릴리스 커밋을 가리킨다

태그는 커밋에 사람이 읽기 쉬운 버전 이름을 붙인다.[^144571981]

```bash
git tag -a v1.2.0 -m "Release 1.2.0"
git show v1.2.0
git push origin v1.2.0
```

주석 태그는 만든 사람·날짜·메시지를 포함하는 객체를 만들고, lightweight 태그는 커밋을 직접 가리키는 간단한 참조다. 릴리스 기록에는 보통 주석 태그가 유용하다. 원문은 단일 태그 push, 전체 태그 push, 로컬/원격 삭제를 다룬다. 삭제는 CI와 릴리스 자동화에 영향을 줄 수 있으므로 공유 전후의 결과를 확인한다.

## 6. 원격 저장소와 인증

원격은 로컬 저장소와 연결된 다른 Git 저장소다. `origin`은 clone 시 만들어지는 흔한 원격 별칭일 뿐 필수 이름은 아니다.[^144471238]

```bash
git remote -v
git fetch origin
git switch -c feature/docs origin/main
git push -u origin feature/docs
```

`fetch`는 원격 참조를 갱신하고 작업 트리 파일을 자동 병합하지 않는다. `pull`은 fetch 뒤 현재 브랜치에 통합하는 동작이며 설정에 따라 merge 또는 rebase를 사용할 수 있다. 원문의 “push할 때마다 계정 비밀번호를 넣는다”는 설명은 오늘날 보편적인 안내가 아니다. HTTPS에서는 credential manager나 토큰을 쓸 수 있고, SSH 키도 선택지다. 토큰·개인키는 저장소에 커밋하지 않는다.

`.gitignore`는 아직 추적되지 않은 파일의 추가를 막는 규칙이다. 이미 추적 중인 파일을 무시하려면 별도 조치가 필요하다. `.env`나 비밀 키를 실수로 커밋했다면 ignore 추가만으로 기존 이력이 사라지지 않는다.

## 7. 실습: 변경을 릴리스까지 이동시키기

1. `feature/guide` 브랜치를 만든다.
2. Markdown 파일 하나를 수정해 stage한다.
3. `git diff --cached`와 `git status`를 검토한다.
4. 커밋을 만들고 브랜치를 원격으로 push한다.
5. 병합 뒤 버전 태그를 만들고 `git show`로 확인한다.
6. 잘못된 변경을 공유했다면 `revert`로 취소 커밋을 만든다.

### 확인 문제와 답

1. `git diff`만 봤는데 staged 변경이 보이지 않을 수 있는 이유는? — 기본 `git diff`는 작업 트리와 stage를 비교하므로 stage된 내용은 `git diff --cached`로 확인한다.
2. `git mv`를 쓰지 않으면 Git이 파일 이동을 모르는가? — 파일 스냅샷 간 유사도로 rename을 추정하므로 `git mv`는 편의 도구이며 필수는 아니다.
3. 이미 원격에 공유한 커밋을 되돌릴 때 `reset --hard` 대신 무엇을 고려할까? — 기존 이력을 유지하며 반대 변경 커밋을 만드는 `git revert`.

## 출처와 범위

- [150615556 — `git mv`와 폴더 이동](https://lvynote.blog.csdn.net/article/details/150615556)
- [150351879 — `git diff` 비교](https://lvynote.blog.csdn.net/article/details/150351879)
- [144833635 — 브랜치와 병합](https://lvynote.blog.csdn.net/article/details/144833635)
- [144571981 — 태그](https://lvynote.blog.csdn.net/article/details/144571981)
- [144471238 — 원격 저장소·SSH·ignore](https://lvynote.blog.csdn.net/article/details/144471238)
- [144358195 — Git 기초·reset·HEAD](https://lvynote.blog.csdn.net/article/details/144358195)

각 원문은 CSDN의 CC BY-SA 4.0 저작권 표기를 확인했다. 개념을 한국어로 다시 설명하고 안전상 보완을 더했으며, 명령 예시는 학습용으로 재구성했다. 원문의 특정 브랜치 이름·인증 흐름은 시기와 저장소 정책에 따라 달라질 수 있다.

[^150615556]: [원문 150615556](https://lvynote.blog.csdn.net/article/details/150615556)
[^150351879]: [원문 150351879](https://lvynote.blog.csdn.net/article/details/150351879)
[^144833635]: [원문 144833635](https://lvynote.blog.csdn.net/article/details/144833635)
[^144571981]: [원문 144571981](https://lvynote.blog.csdn.net/article/details/144571981)
[^144471238]: [원문 144471238](https://lvynote.blog.csdn.net/article/details/144471238)
[^144358195]: [원문 144358195](https://lvynote.blog.csdn.net/article/details/144358195)
