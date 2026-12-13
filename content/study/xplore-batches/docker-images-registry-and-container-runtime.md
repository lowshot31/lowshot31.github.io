---
title: Docker 컨테이너·이미지·Registry와 자원 진단
description: Namespace와 cgroups, 이미지 레이어·Registry, 컨테이너 수명주기·OOM·명령을 실습 기반으로 정리한다.
stage: docker-fundamentals
order: 216
kind: 원문 기반 심화 교재
publish: true
source_ids: [143661054, 143687863, 143742379, 143750480, 143752645]
coverage_status: authored_from_read_bodies
---

# Docker 컨테이너·이미지·Registry와 자원 진단

## 컨테이너 격리의 두 축

컨테이너는 호스트의 Linux 커널을 공유한다. Namespace는 프로세스·마운트·네트워크·사용자처럼 프로세스가 바라보는 자원 관점을 분리하고, cgroups는 CPU·메모리 등 자원 사용을 집계하거나 제한한다. VM은 가상화된 하드웨어 위에 별도 게스트 커널을 실행하므로 경계가 다르다. 컨테이너는 커널을 공유하므로 권한·커널 취약점·호스트 마운트를 함께 고려해야 한다.

개념을 직접 볼 때는 rootless 컨테이너나 일회용 VM에서 `unshare`·`mount`·cgroup 예제를 시험한다. 원문은 `/sys/fs/cgroup/cpu`와 `memory.limit_in_bytes` 등 cgroups v1 파일을 직접 만지는 절차를 보이지만, 많은 현재 시스템은 cgroups v2를 사용하고 경로·제어 방식이 다르다. 호스트의 cgroup 버전을 확인하지 않고 `echo` 명령을 실행하지 않는다. `stress`는 제한된 테스트 컨테이너에서만 실행하고 리소스 제한을 건다.

## 이미지, 레이어, 태그, Registry

이미지는 파일시스템 레이어와 메타데이터로 구성된 읽기 중심 템플릿이다. 컨테이너는 이미지에서 시작해 실행 상태와 writable layer를 가진다. Registry는 이미지 저장소이며 Repository는 이미지 이름 아래 여러 tag/digest를 담는다.

```sh
docker pull nginx:1.27
docker image ls nginx
docker image inspect nginx:1.27
docker image tag nginx:1.27 registry.example/team/nginx:1.27
docker image save -o nginx.tar registry.example/team/nginx:1.27
docker image load -i nginx.tar
```

태그는 사람이 이미지를 식별하기 위한 이름표다. `latest`와 `1.27` 모두 배포자가 다른 이미지로 옮길 수 있다. 같은 이미지가 필요한 배포는 사용한 레지스트리 다이제스트를 기록해 `이미지명@sha256:…`로 참조한다. 다중 플랫폼 이미지는 사용한 실행 플랫폼도 기록한다. `docker login`에는 대화식 입력이나 자격 증명 관리 도구를 사용한다. [Docker 이미지 다이제스트](https://docs.docker.com/dhi/explore/security-concepts/digests/)

`docker save/load`는 이미지 레이어와 태그를 묶어 오프라인 이동하는 데 적합하다. `docker export/import`는 컨테이너 파일시스템을 평탄화하므로 같은 이미지 백업이 아니다. 이미지 정리 명령은 사용 중인 공유 이미지에 영향이 없는지 먼저 확인한다.

## 컨테이너 수명주기와 관찰 명령

아래 블록은 Linux 컨테이너 모드의 Docker와 POSIX 셸을 사용한다. 새 실습 컨테이너의 ID로만 명령을 실행하고 호스트에 포트를 열지 않는다.

```sh
(
  set -e
  container_id=$(docker run --detach nginx:1.27)
  test -n "$container_id"
  docker ps --filter "id=$container_id"
  docker logs --tail 100 "$container_id"
  docker stats --no-stream "$container_id"
  docker top "$container_id"
  docker exec "$container_id" nginx -t
  docker stop "$container_id"
  docker rm "$container_id"
)
```

`run`은 생성과 시작을 결합하고, `create`는 시작 전 컨테이너를 만든다. `start`는 기존 컨테이너를 재시작한다. `stop`은 일반적으로 종료 신호를 보내고 대기하며, `kill`은 강제 신호를 보낼 수 있다. `rm`은 컨테이너 writable layer를 제거한다. 필요한 데이터는 볼륨에 둔다.

## OOM과 종료 상태

메모리 압박으로 커널이 일반 작업 프로세스만 종료한 경우에는 주 프로세스가 살아 있어 컨테이너 실행이 이어질 수 있다. 컨테이너의 주 프로세스가 종료되면 그 실행은 끝난다. 재시작 정책이 동작했다면 같은 컨테이너 ID에서 새 실행이 시작될 수 있다. `docker inspect`, `docker events`, 데몬과 커널 로그를 대조해 OOM 이벤트와 종료 시점, 재시작 횟수를 확인한다. [Docker 컨테이너 실행 문서](https://docs.docker.com/engine/containers/run/), [Docker 재시작 정책](https://docs.docker.com/engine/containers/start-containers-automatically/)

원문은 `--oom-kill-disable`을 설명하지만, 이를 무분별하게 설정하면 호스트 메모리 압박으로 다른 업무까지 위험해질 수 있다. 필요하면 명확한 memory limit와 함께 격리된 특수 사례에서만 적용한다. CPU·메모리 제한은 실측 부하와 cgroup 버전을 확인해 설정한다.

## Private Registry와 이미지 공유

이미지를 push하려면 대상 Registry 주소를 가진 tag가 필요하다.

```sh
docker tag busybox:1.36 registry.example/team/busybox:1.36
docker login registry.example
docker push registry.example/team/busybox:1.36
docker logout registry.example
```

Registry 접근 권한, 저장소 공개 여부, 토큰 유효 기간, 이미지 출처를 확인한다. 공개 여부를 private으로 만들었다고 하더라도 비밀 키를 이미지 레이어에 넣지 않는다. 개인 접근 토큰은 최소 권한으로 발급한다.

## 연습과 답

1. 태그를 새로 달았는데 이미지 ID가 같다. 복사가 된 것인가?
2. 컨테이너에서 OOM kill 이벤트가 발생했다. 실행이 계속됐는지 어떻게 확인할까?
3. cgroups v1 경로가 없을 때 같은 파일을 만들면 되는가?

**정답:** 1) 두 태그가 같은 이미지 콘텐츠를 가리킨다. 2) 일반 작업 프로세스만 종료됐다면 같은 실행이 계속될 수 있다. 주 프로세스가 종료되면 그 실행은 끝난다. 이벤트 이후 다시 실행 중이면 재시작 횟수와 시작 시각을 확인한다. 3) cgroups v2와 시스템 관리자의 제어 규칙을 확인한다.

## 용어

- **Namespace**: 프로세스가 보는 시스템 자원 범위를 격리하는 Linux 기능.
- **cgroups**: 프로세스 그룹의 CPU·메모리 등 자원 사용을 제어·집계하는 기능.
- **이미지 레이어**: 이미지 파일시스템을 여러 읽기 전용 변경 층으로 나눈 구조.
- **Registry/Repository/Tag**: 이미지 배포 서버 / 이미지 이름 묶음 / 사람이 지정한 버전 라벨.
- **OOM**: 메모리 할당이 불가능해 커널이 일부 프로세스를 종료하는 상황.

## 원문 출처

- [143661054 — Namespace·cgroups와 컨테이너 원리](https://lvynote.blog.csdn.net/article/details/143661054)
- [143687863 — Registry 구조와 pull/push/tag 기본 명령](https://lvynote.blog.csdn.net/article/details/143687863)
- [143742379 — Nginx/BusyBox Registry 실습](https://lvynote.blog.csdn.net/article/details/143742379)
- [143750480 — 이미지 레이어·save/load·tag·prune](https://lvynote.blog.csdn.net/article/details/143750480)
- [143752645 — 컨테이너 상태·OOM·관찰 명령](https://lvynote.blog.csdn.net/article/details/143752645)
