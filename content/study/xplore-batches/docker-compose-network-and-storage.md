---
title: Docker Compose 네트워크와 영속 저장소
description: "Compose 서비스 선언과 네트워크를 이해하고 MySQL 컨테이너를 바꾼 뒤에도 볼륨에 데이터가 남는지 확인한다."
stage: docker-compose
order: 217
kind: 원문 기반 심화 교재
publish: true
source_ids: [143838347, 143779801, 143770032]
coverage_status: authored_from_read_bodies
---

# Docker Compose 네트워크와 영속 저장소

## Compose가 관리하는 것

Compose YAML은 여러 컨테이너 서비스를 한 프로젝트로 정의한다. 서비스마다 이미지 또는 build 경로, 포트, 환경 변수, 볼륨, 네트워크, healthcheck를 기록하고 `docker compose up`으로 시작할 수 있다. 현재 Compose Specification에서는 과거 `version: "3.8"` 표기가 필수 버전 선언이 아니다. 사용 중인 Compose plugin이 지원하는 필드를 공식 문서와 대조한다.

`docker compose config`로 병합된 설정을 확인하고, `ps`, `logs`, `exec`로 관찰한다. `down`은 컨테이너와 Compose 네트워크를 제거하며, `down -v`는 볼륨도 지운다. 이름 없는 명령을 실행하기 전에 대상 project를 확인한다. `depends_on`은 시작 순서 의존성을 정할 수 있지만 서비스가 실제 요청을 처리할 준비가 됐다는 건강 상태를 자동 보장하지 않는다. 필요하면 healthcheck와 조건부 의존성을 사용한다.

## WordPress 실습에서 배우는 지속성

원문은 WordPress와 MySQL을 Compose로 구성하고 WordPress가 DB healthcheck 통과 뒤 시작되도록 하는 예를 보여 준다. 앱에는 전용 DB 계정을 주고, 앱 접속과 DB 초기화에 필요한 비밀은 서비스별로 전달한다. 아래 실습은 DB 하나로 준비 상태와 볼륨 보존을 확인한다. [Compose 시작 순서](https://docs.docker.com/compose/how-tos/startup-order/)

## 네트워크 모드의 선택

- **bridge**: 한 Docker 호스트에서 컨테이너를 분리된 가상 네트워크로 연결한다. 사용자 정의 bridge는 서비스/컨테이너 이름 DNS를 제공할 수 있다.
- **host**: Linux에서 컨테이너가 호스트 네트워크 네임스페이스를 공유한다. 격리가 약해지고 포트 충돌이 생길 수 있다.
- **container**: 다른 컨테이너와 네트워크 네임스페이스를 공유해 localhost로 접근한다.
- **none**: 네트워크 연결을 제공하지 않는다.
- **overlay**: 여러 Docker daemon/Swarm 환경에서 오버레이 연결을 구성한다. 일반 Compose bridge와 Kubernetes CNI를 혼동하지 않는다.

포트 게시 `127.0.0.1:8080:80`은 로컬 개발용으로 호스트 루프백에 제한한다. `8080:80`만 쓰면 모든 호스트 인터페이스로 공개될 수 있다. 실제 운영에서는 방화벽과 ingress/reverse proxy 정책을 고려한다. 원문은 기본 bridge와 사용자 bridge DNS 차이를 설명하지만 Docker 버전과 네트워크 구성에 따라 상세 동작을 확인한다.

## 세 가지 저장소 방식

| 종류 | 데이터 위치/수명 | 적합한 용도 | 주의점 |
|---|---|---|---|
| named volume | Docker가 관리하는 호스트 저장소 | DB 데이터, 애플리케이션 상태 | 컨테이너 삭제와 별개지만 백업은 별도 |
| bind mount | 명시한 호스트 경로 | 개발 소스 공유, 특정 경로의 설정 | 경로·권한 의존, 컨테이너 경로를 가릴 수 있음 |
| tmpfs | 메모리 기반 임시 파일 시스템 | 짧은 수명의 민감 임시 데이터 | 컨테이너 중지 시 사라지며 Linux 제한 |

bind mount는 컨테이너 이미지 안의 기존 경로를 덮는다. 호스트에서 빈 디렉터리를 마운트하면 이미지 내 기본 HTML이 보이지 않을 수 있다. volume은 컨테이너 삭제 뒤에도 남지만 동일한 host에 있는 로컬 볼륨만으로 서버 장애 복구가 보장되지는 않는다. 백업·복구 훈련과 원격 저장 정책을 별도로 세운다.

## 실습 · MySQL 컨테이너 교체 전후에 같은 행 조회하기

Linux 컨테이너를 실행할 수 있는 Docker Engine, `up --wait`를 지원하는 Docker Compose v2, POSIX 셸과 OpenSSL을 사용한다. 빈 실습 디렉터리에 다음 내용을 `compose.yaml`로 저장한다. MySQL 서버의 포트는 호스트에 공개하지 않는다.

```yaml
services:
  db:
    image: mysql:8.4
    environment:
      MYSQL_ROOT_PASSWORD_FILE: /run/secrets/mysql_root
      MYSQL_DATABASE: xplore_demo
    secrets: [mysql_root]
    volumes:
      - db-data:/var/lib/mysql
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "--host=127.0.0.1", "--silent"]
      interval: 5s
      timeout: 3s
      retries: 30
      start_period: 30s

secrets:
  mysql_root:
    file: ./root-password.txt
volumes:
  db-data:
```

아래 블록은 덮어쓰지 않고 새 암호 파일을 만들고 실습 전용 이름을 생성한다. 두 MySQL 암호 프롬프트에 `root-password.txt`의 값을 입력한다. `mysqladmin ping`은 TCP 서버가 기동했는지 확인하고, 인증과 데이터 접근은 각각의 SQL 명령으로 확인한다.

```sh
(
  set -eu
  (umask 077; set -C; openssl rand -hex 24 > root-password.txt)
  suffix=$(openssl rand -hex 6)
  test -n "$suffix"
  project="xplore-db-$suffix"
  printf '실습 프로젝트: %s\n' "$project"

  docker compose -p "$project" up -d --wait --wait-timeout 240 db
  docker compose -p "$project" exec db mysql --user=root --password xplore_demo \
    -e "CREATE TABLE notes (id INT PRIMARY KEY, title VARCHAR(40)); INSERT INTO notes VALUES (1, 'Volume saved');"

  docker compose -p "$project" up -d --force-recreate --wait --wait-timeout 240 db
  docker compose -p "$project" exec db mysql --user=root --password xplore_demo \
    -e "SELECT id, title FROM notes;"
  docker compose -p "$project" down
)
```

두 번째 SQL에서 `1 | Volume saved` 행이 보이면 새 DB 컨테이너가 같은 이름의 볼륨을 읽은 것이다. 실습의 `down`은 DB 컨테이너와 프로젝트 기본 네트워크를 제거한다. `db-data` 볼륨에는 데이터가 남으며 `docker volume ls`로 확인할 수 있다. [Compose down 옵션](https://docs.docker.com/reference/cli/docker/compose/down/) · [MySQL 이미지 초기화와 데이터 보관](https://hub.docker.com/_/mysql)

## 연습과 답

1. 컨테이너를 삭제해도 데이터베이스 파일을 남기려면 어느 저장 방식이 맞는가?
2. `depends_on: db`가 곧 DB 접속 준비를 의미하는가?
3. 이미지 속 웹 파일이 bind mount 이후 보이지 않는다. 가능한 이유는?

**정답:** 1) named volume이나 검토된 bind mount를 쓴다. 백업도 따로 만든다. 2) 아니다. 프로세스 시작과 준비 상태는 다르다. healthcheck를 사용한다. 3) 호스트 디렉터리가 컨테이너 경로의 기존 내용을 가린 것일 수 있다.

## 용어

- **Compose project**: 관련 서비스·네트워크·볼륨을 한 단위로 관리하는 묶음.
- **Healthcheck**: 서비스가 실제로 정상 응답 가능한지 확인하는 검사.
- **Port publishing**: 컨테이너 포트를 호스트 인터페이스/포트에 연결하는 것.
- **Mount**: 호스트 또는 메모리 경로를 컨테이너의 파일시스템 위치에 붙이는 것.
- **Overlay network**: 여러 Docker host 사이의 가상 네트워크.

## 원문 출처

- [143838347 — Compose 파일·명령과 WordPress/MySQL 실습](https://lvynote.blog.csdn.net/article/details/143838347)
- [143779801 — Docker 네트워크 드라이버와 브리지 DNS 실험](https://lvynote.blog.csdn.net/article/details/143779801)
- [143770032 — Volume·Bind·Tmpfs와 MySQL 데이터 보존](https://lvynote.blog.csdn.net/article/details/143770032)
