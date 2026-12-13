---
title: Docker Compose·네트워크·데이터 저장
description: Compose 서비스 정의와 시작 순서, 컨테이너 네트워크, 볼륨·바인드 마운트·tmpfs를 안전하게 구성한다.
stage: docker-compose-network-storage
order: 217
kind: 원문 기반 심화 교재
publish: true
source_ids: [143838347, 143779801, 143770032]
coverage_status: authored_from_read_bodies
---

# Docker Compose·네트워크·데이터 저장

## Compose가 선언하는 것

Compose 파일은 함께 실행할 서비스, 이미지 또는 빌드 경로, 포트, 환경 설정, 볼륨, 네트워크를 선언한다. 예를 들어 웹 애플리케이션과 데이터베이스가 한 개발 환경을 이루면 각각의 서비스를 파일로 남겨 반복 가능한 시작·종료를 돕는다. 컨테이너 간 통신은 같은 사용자 정의 네트워크에 연결하고 서비스 이름을 주소로 사용한다.

```yaml
services:
  db:
    image: mysql:8.4
    environment:
      MYSQL_DATABASE: app
      MYSQL_USER: app
      MYSQL_PASSWORD: ${DB_PASSWORD:?set DB_PASSWORD}
      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD:?set DB_ROOT_PASSWORD}
    volumes:
      - db-data:/var/lib/mysql
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "127.0.0.1"]
      interval: 5s
      timeout: 3s
      retries: 10
  web:
    build: .
    ports:
      - "8080:80"
    depends_on:
      db:
        condition: service_healthy
volumes:
  db-data:
```

`depends_on`의 단순 의존 관계는 시작 시점 조정에 도움을 주지만, 애플리케이션 준비가 완료됐음을 항상 뜻하지는 않는다. healthcheck와 준비 상태 조건은 사용 중인 Compose 구현을 확인해 설정한다. 이미지 태그를 `latest`로 고정해도 재현성이 생기지 않는다. 비밀값은 커밋된 YAML에 넣지 않고 적절한 secret 관리 방법을 선택한다.

`docker compose up`은 필요한 리소스를 생성·시작하고, `start`는 이미 만들어진 정지 컨테이너를 다시 시작한다. `run`은 보통 한 번 실행할 명령용 컨테이너를 만들며, `down`은 프로젝트의 컨테이너와 네트워크를 내린다. `down --volumes`는 볼륨 데이터까지 지울 수 있으므로 데이터가 필요한 환경에서는 실행 전에 이름과 백업을 확인한다.

## 네트워크 종류와 선택

사용자 정의 bridge는 한 호스트의 컨테이너 연결에 일반적으로 사용되며 컨테이너는 같은 네트워크의 서비스 이름으로 서로 찾을 수 있다. 기본 bridge의 동작은 이름 해석 측면에서 다를 수 있으므로 새 애플리케이션에는 명시적인 사용자 정의 네트워크가 유용하다. host 네트워크는 호스트 네트워크 공간을 공유하고, none은 네트워크 연결을 제한한다. container 모드는 다른 컨테이너의 네트워크 네임스페이스를 공유하는 특수한 선택이다. overlay는 Docker Swarm 등 여러 노드 네트워크를 위한 기능이며 Kubernetes CNI와 같은 개념이라고 혼동하지 않는다.

```sh
docker network create app-net
docker run -d --name db --network app-net mysql:8.4
docker run --rm --network app-net busybox nslookup db
docker network inspect app-net
```

컨테이너 IP는 재생성·재연결 때 달라질 수 있으므로 설정에 고정하지 않는다. 호스트에서 컨테이너 서비스에 접근할 땐 필요한 포트만 게시한다. `docker network prune`은 미사용 네트워크를 지우므로 정리 대상 확인 후 실행한다.

## Volume, bind mount, tmpfs

Named volume은 Docker가 관리하는 저장 영역으로 컨테이너 생명주기와 데이터를 분리한다. Bind mount는 호스트의 지정 경로를 컨테이너 경로에 연결하여 개발 중 소스 공유 등에 쓸 수 있다. tmpfs는 메모리에 임시 데이터를 둔다(주로 Linux). 어떤 마운트든 컨테이너 안의 마운트 경로에 원래 있던 파일을 가릴 수 있다. 권한과 OS별 경로 동작도 점검해야 한다.

```sh
docker volume create app-data
docker run -d --name db -v app-data:/var/lib/mysql mysql:8.4
docker run --rm --mount type=bind,source="$PWD",target=/workspace node:22 ls /workspace
docker run --rm --tmpfs /tmp:rw,size=64m alpine sh -c 'df -h /tmp'
```

Volume만으로 백업이나 재해 복구가 자동 완성되지는 않는다. 백업은 별도로 만들고 복구 연습까지 해야 한다. 임시 파일의 손실을 허용할 때만 tmpfs를 쓰며, DB 자격 증명과 고객 데이터에 접근 가능한 호스트 경로를 무분별하게 bind mount하지 않는다.

## 실습·연습

Compose에서 웹·DB 두 서비스를 띄운 뒤 웹 컨테이너에서 `db` 이름으로 DB가 해석되는지 검사한다. DB 데이터를 named volume에 저장하고 컨테이너를 재생성한 뒤 데이터가 남는지 확인한다. 마지막으로 `down`과 `down --volumes`의 차이를 빈 테스트 데이터로 비교한다.

연습: 포트 `8080:80`은 어느 쪽 포트가 호스트 포트인지 설명하고, 소스 코드 개발에 bind mount를 쓰는 경우와 운영 DB에 named volume을 쓰는 경우를 구분하라.

정답: 왼쪽 `8080`은 호스트의 게시 포트이고 오른쪽 `80`은 컨테이너 포트다. bind mount는 호스트 파일 변경을 개발 컨테이너에 즉시 반영하기 쉬운 반면 호스트 경로·권한에 묶인다. named volume은 DB 파일을 컨테이너에서 분리해 수명주기를 관리하기에 적합하지만 별도 백업은 여전히 필요하다.

## 용어

- **Compose service**: 함께 실행하는 컨테이너의 구성 단위.
- **healthcheck**: 프로세스가 실제 준비됐는지 점검하는 검사.
- **bridge / overlay**: 단일 호스트 중심 네트워크 / 여러 노드 네트워크 기능.
- **Named volume / bind mount / tmpfs**: Docker 관리 데이터 / 호스트 경로 공유 / 메모리 임시 저장.
- **서비스 이름 DNS**: 같은 사용자 정의 네트워크에서 서비스 이름으로 대상을 찾는 방식.

## 원문

- [143838347 — Compose와 WordPress 구성](https://lvynote.blog.csdn.net/article/details/143838347)
- [143779801 — Docker 네트워크 유형과 명령](https://lvynote.blog.csdn.net/article/details/143779801)
- [143770032 — Volume·Bind·Tmpfs](https://lvynote.blog.csdn.net/article/details/143770032)
