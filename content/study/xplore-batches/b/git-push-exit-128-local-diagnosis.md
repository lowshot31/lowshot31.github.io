---
title: git push가 exit 128로 멈출 때 확인할 것
description: Git의 오류 문구로 원격 설정과 인증 문제를 분류하고, 로컬 저장소로 원격 설정 누락을 재현한다.
stage: git-push-exit-128-local-diagnosis
order: 20901
kind: 원문 기반 심화 교재
publish: true
source_ids: [148193070]
coverage_status: all_sources_body_read_and_summarized
---

# git push가 exit 128로 멈출 때 확인할 것

원문은 IDE에서 Git 푸시가 코드 128로 실패했을 때 연결·인증·원격 저장소 설정·로컬 상태를 확인하는 흐름을 소개한다. 작성자는 메뉴에서 여러 정리 동작을 실행한 뒤 푸시에 성공했다고 기록했다. 어떤 설정이나 상태가 원인이었는지는 확인되지 않았다. 재시도 성공과 원인 규명을 구분하고, 이 장에서는 실패 문구로 범위를 좁힌 뒤 로컬에서 가설을 재현한다.

## 명령이 실패한 단계를 좁히기

IDE가 `git push failed (exit code 128)`만 띄웠다면 먼저 명령 출력에서 실제 오류 문구를 확인한다. 같은 종료 코드로도 원인이 다를 수 있으므로, 이후 조치는 오류가 난 단계에 맞춘다.

| 먼저 보이는 문구 | 확인할 내용 |
| --- | --- |
| `not a git repository` | 명령을 실행한 디렉터리가 프로젝트 안인지 확인한다. `git rev-parse --show-toplevel`로 실제 저장소 루트를 읽는다. |
| `No configured push destination` | `git remote`로 별칭 목록을 보고, 대상이 등록되어 있는지 확인한다. |
| `Permission denied (publickey)` | 올바른 SSH 서버·사용자인지, 사용 중인 공개 키가 내 계정에 등록되어 있는지 확인한다. |
| `non-fast-forward` | 원격 브랜치에 로컬에 없는 커밋이 있는지 확인하고 팀의 병합 절차를 따른다. 이 문구가 별도의 종료 코드와 함께 나타날 수도 있다. |

`git remote get-url --push origin`은 `origin`이 실제로 어느 주소에 전송하는지 보여 준다. 출력에 토큰이나 사용자 정보가 들어 있다면 공유하기 전에 가린다. `git push --dry-run origin HEAD`는 갱신을 보내지 않고 의도를 확인하는 방법이다. 실제 서버라면 원격 연결과 인증이 필요할 수 있다. [Git push 문서](https://git-scm.com/docs/git-push) · [Git remote 문서](https://git-scm.com/docs/git-remote) · [GitHub SSH 오류 안내](https://docs.github.com/en/authentication/troubleshooting-ssh/error-permission-denied-publickey)

## 실습 · 네트워크 없이 원격 설정 누락 재현

Python 3과 Git이 필요하다. 임시 디렉터리에 커밋 하나가 있는 저장소를 만들고, 아직 원격이 없는 상태에서 먼저 드라이런한다. 다음에는 디스크 안의 빈 저장소를 원격으로 등록해 같은 검사를 반복한다.

```python
import os
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

git_env = {key: value for key, value in os.environ.items()
           if not key.upper().startswith("GIT_")}
git_env.update({
    "LC_ALL": "C",
    "GIT_CONFIG_NOSYSTEM": "1",
    "GIT_CONFIG_GLOBAL": os.devnull,
})

with TemporaryDirectory() as folder:
    root = Path(folder)
    work = root / "work"
    remote = root / "remote.git"

    def git(*args, check=True):
        return subprocess.run(
            ["git", *args], cwd=root, env=git_env,
            text=True, capture_output=True, check=check,
        )

    git("init", "--template=", str(work))
    git_dir = git("-C", str(work), "rev-parse", "--absolute-git-dir")
    if Path(git_dir.stdout.strip()).resolve() != (work / ".git").resolve():
        raise RuntimeError("Git is not using the temporary repository")

    git("-C", str(work), "-c", "user.name=X-Plore",
        "-c", "user.email=lab@example.invalid", "-c", "commit.gpgsign=false",
        "commit", "--allow-empty", "-m", "Initial")
    failed = git("-C", str(work), "push", "--dry-run", check=False)
    print(f"원격 설정 전: exit {failed.returncode}")
    print(failed.stderr.splitlines()[0])
    assert failed.returncode != 0

    git("init", "--bare", "--template=", str(remote))
    git("-C", str(work), "remote", "add", "origin", str(remote))
    passed = git("-C", str(work), "push", "--dry-run", "origin", "HEAD:refs/heads/demo")
    print(f"원격 설정 후: exit {passed.returncode}")
    assert git("-C", str(remote), "show-ref", "--heads", check=False).stdout == ""
```

실습용 Git 프로세스에는 실행한 셸의 `GIT_*` 변수를 넘기지 않는다. 첫 커밋 전에 Git이 실제 사용하는 디렉터리도 검사한다. 원격이 없는 첫 실행은 `fatal: No configured push destination.`과 종료 코드 128을 보여 준다. 두 번째 실행 뒤 원격 브랜치는 비어 있다. 드라이런이 실행할 작업을 검사하고 실제 참조는 바꾸지 않았기 때문이다.

## 연습과 답

1. `origin`이 목록에 있고 오류가 `Permission denied (publickey)`라면 다음에 무엇을 확인하는가?
2. 드라이런에서 새 브랜치를 만들 수 있다고 나왔다. 원격에 커밋이 생겼다고 보아도 되는가?

1번은 SSH 주소의 서버와 사용자, 해당 계정에 연결된 공개 키를 확인한다. 2번은 주소와 브랜치 지정이 예상대로인지 확인한 단계다. 새 브랜치 존재 여부는 실제 전송이 승인되고 실행된 뒤 확인한다.

## 원문 출처와 범위

- [148193070 — git push 종료 코드 128 해결 글](https://lvynote.blog.csdn.net/article/details/148193070) — CSDN에서 문제 상황과 해결 절의 본문을 끝까지 확인했다. 원문의 개인 경험은 원인을 입증하지 않는다. 진단표와 로컬 실습은 공식 Git 문서를 참고해 별도로 만들었다.
