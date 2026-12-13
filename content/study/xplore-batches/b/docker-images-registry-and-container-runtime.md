---
title: Docker 이미지·레지스트리·컨테이너 런타임
description: 이미지 계층과 저장·배포, Registry 인증, 컨테이너 격리와 자원 제어의 관계를 실습으로 익힌다.
stage: docker-image-registry-runtime
order: 216
kind: 원문 기반 심화 교재
publish: true
source_ids: [143661054, 143687863, 143742379, 143750480, 143752645]
coverage_status: authored_from_read_bodies
---

# Docker 이미지·레지스트리·컨테이너 런타임

## 이미지와 컨테이너를 구분한다

이미지는 실행 파일과 라이브러리, 기본 파일시스템, 설정을 계층으로 담은 템플릿이다. 컨테이너를 만들면 이미지 위에 쓰기 가능한 계층이 붙는다. 같은 이미지로 여러 컨테이너를 만들 수 있지만 컨테이너마다 프로세스와 쓰기 계층은 따로 존재한다. 영속 데이터는 컨테이너의 임시 쓰기 계층에만 두지 말고 볼륨 등으로 분리한다.

Docker CLI는 데몬에 이미지 빌드·가져오기·컨테이너 실행 등을 요청한다. OCI는 이미지와 런타임 생태계의 상호운용 기준을 제공하며, 실제 구성에서는 Docker Engine, containerd, runc 등이 각기 다른 계층의 일을 맡을 수 있다. Namespace는 프로세스·네트워크 등의 보이는 범위를 나누고 cgroups는 CPU·메모리 같은 자원 사용량을 관리한다. 이는 커널을 공유하는 격리이므로 VM과 동일한 경계라고 보아서는 안 된다.

## 이미지 계층과 명령

`docker image history`는 이미지 빌드 계층을 살피고 `inspect`는 태그·플랫폼·메타데이터 등 상세 정보를 조회한다. `tag`는 기존 이미지에 다른 이름을 붙이며 `pull`과 `push`는 레지스트리에서 가져오거나 올린다. `save`/`load`는 이미지 계층을 아카이브로 옮길 때 사용하고, `export`/`import`는 컨테이너 파일시스템을 평탄한 tar로 내보내거나 이미지로 가져온다. 두 쌍은 목적과 보존 정보가 같지 않다.

```sh
docker image ls
docker image inspect example/api:1.2
docker image history example/api:1.2
docker image save -o api-image.tar example/api:1.2
# 오프라인 전달 뒤
docker image load -i api-image.tar
```

태그는 사람이 붙이는 변경 가능한 이름이다. 배포 재현성이 중요하면 승인한 레지스트리와 이미지의 출처를 확인하고 digest를 기록할 수 있다. Digest는 특정 콘텐츠 식별자이지 제작자나 공급망의 신뢰성을 증명하지 않는다.

## Registry와 Repository

Registry는 이미지 저장·전달 서비스이고 repository는 관련 이미지 이름의 공간이며 tag는 그 안에서 버전이나 변형을 구분하는 이름이다. Docker Hub, 사내 Harbor/Nexus 등 구현은 인증·접근 정책·저장소 운영 방식이 다르다. 검색 결과나 미러 주소만 보고 이미지를 신뢰하지 말고 소유자, 서명·검증 정책, 취약점 관리와 접근 권한을 확인한다.

```sh
docker login registry.example.internal
docker pull registry.example.internal/team/api:1.2
docker tag registry.example.internal/team/api:1.2 registry.example.internal/team/api:1.3
docker push registry.example.internal/team/api:1.3
docker logout registry.example.internal
```

비밀번호를 명령 인자에 직접 넣으면 셸 기록이나 프로세스 목록에 노출될 수 있다. 대화형 로그인을 사용하고 환경에 맞는 credential helper와 최소 권한 토큰을 설정한다. 레지스트리를 외부에 열 경우 TLS, 인증, 방화벽과 저장소 쓰기 권한을 함께 구성한다.

## 컨테이너 수명주기와 OOM

`create`는 컨테이너 설정을 만들고, `start`는 이를 실행한다. `run`은 생성과 시작을 묶은 명령이다. `ps`, `logs`, `exec`, `inspect`, `stats`는 상태·출력·프로세스·설정·자원 관찰에 쓴다. `stop`은 기본적으로 종료 신호를 보내 유예 시간을 주고 `kill`은 더 즉시 종료 신호를 전달한다. `rm`은 컨테이너를 제거하며 `prune`은 조건에 맞는 리소스를 정리하므로 대상과 영향 범위를 먼저 확인한다.

메모리 한도를 넘는 상황에서 커널 OOM killer는 프로세스를 종료할 수 있다. 컨테이너 안의 PID 1이 끝나면 컨테이너도 종료될 수 있지만, 모든 메모리 한도 초과가 똑같이 컨테이너 전체를 즉시 닫는다고 단정하면 안 된다. `--oom-kill-disable`은 한도 없이 호스트 위험을 키울 수 있으므로 운영에서 무심코 설정하지 않는다.

```sh
docker run -d --name api --memory=512m --cpus=1.5 example/api:1.2
docker stats api
docker logs --tail=100 api
docker inspect api
docker stop api
```

## 실습과 점검

작은 로컬 이미지를 빌드하고 `history`로 계층을 본 뒤 `save`/`load`로 다른 디렉터리에 전달해 보자. 이어서 테스트 레지스트리에 로그인해 pull/push를 수행하고, 각 단계에서 이미지 이름·태그·digest를 기록한다. 실제 배포 전에는 출처와 권한을 확인한다.

연습: `docker export`와 `docker save`가 동등하지 않은 이유를 적고, 비밀번호를 `docker login -p ...` 인자로 주지 말아야 하는 이유를 설명하라.

정답: export는 특정 컨테이너 파일시스템을 내보내고 이미지의 계층·메타데이터를 그대로 보존하지 않는다. save는 이미지 계층과 태그 정보를 아카이브해 이미지 이동에 사용한다. 명령행 인자는 셸 기록이나 프로세스 정보에 남을 수 있어 인증정보 노출 위험이 있다.

## 용어

- **이미지 계층**: 이미지 빌드 단계가 쌓여 구성된 파일시스템 조각.
- **컨테이너**: 이미지에서 만들어져 격리된 프로세스를 실행하는 인스턴스.
- **Registry / Repository / Tag**: 이미지를 저장하는 서비스 / 이미지 이름 공간 / 버전 식별 이름.
- **Digest**: 콘텐츠를 식별하는 해시 값. 신뢰 보증서와는 다르다.
- **Namespace / cgroups**: 커널 자원·이름 공간 분리 / 자원 사용량 제어 기능.

## 원문

- [143661054 — 컨테이너 기술 발전·Namespace·Cgroup](https://lvynote.blog.csdn.net/article/details/143661054)
- [143687863 — Registry와 기본 이미지 명령](https://lvynote.blog.csdn.net/article/details/143687863)
- [143742379 — Registry 실습과 명령](https://lvynote.blog.csdn.net/article/details/143742379)
- [143750480 — 이미지 명령과 이미지 이동](https://lvynote.blog.csdn.net/article/details/143750480)
- [143752645 — 컨테이너 수명주기·자원 제한](https://lvynote.blog.csdn.net/article/details/143752645)
