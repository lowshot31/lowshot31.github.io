---
title: Linux 원격 데스크톱과 운영 진단
description: CPU·메모리·네트워크 병목을 나눠 측정하고 XRDP·VNC를 제한된 네트워크에서 안전하게 구성한다.
stage: linux-operations
order: 205
kind: 원문 기반 심화 교재
publish: true
source_ids: [150700199, 150472421, 150451676, 150220928, 150157531, 150155738, 149936963]
coverage_status: authored_from_read_bodies
---

# Linux 원격 데스크톱과 운영 진단

## 먼저 관측하고, 원인을 좁힌다

원격 화면이 느리다고 곧바로 TCP 버퍼를 늘리거나 암호화를 낮추면 원인을 가리고 보안도 약해질 수 있다. CPU 포화, 메모리 압박, 네트워크 지연·손실, 데스크톱 세션, 디스플레이 압축을 나눠 본다.

```sh
top
free -h
vmstat 1
ip -s link
```

`top`의 CPU idle과 프로세스별 사용률, `free -h`의 `available`, `vmstat`의 실행 대기·스왑·I/O를 함께 본다. Linux는 여유 메모리를 캐시로 활용하므로 `free` 열만 보고 부족을 단정하지 않는다. `lscpu`는 CPU 토폴로지 정보를 보여 주며 실시간 사용률 지표를 대체하지 않는다.

## XRDP·VNC의 사용 조건

원문은 Ubuntu에서 XFCE+XRDP 또는 GNOME+VNC를 설치하고 세션 시작 스크립트를 조정하는 예를 보여 준다. 패키지 이름과 로그인 동작은 Ubuntu 릴리스·데스크톱·XRDP/VNC 구현별로 다르므로, 현재 배포판 공식 문서를 기준으로 설치한다. `startwm.sh`나 사용자 `.xsession`을 수정하기 전 원본을 백업하고, 데스크톱 세션과 서비스 로그를 확인한다.

VNC는 기본 구성에서 평문 또는 약한 인증으로 외부에 직접 열어서는 안 된다. 방화벽에서 포트를 제한하고 VPN 또는 SSH 터널을 사용한다. XRDP의 3389 포트도 인터넷 전체에 공개하지 말고 허용된 출발지로 좁힌다. 프로세스가 이상하다고 출처 모르는 PID를 `kill -9`로 종료하는 대신, `systemctl status`, `ps`, 로그를 보고 서비스 관리자 명령으로 정상 종료한다.

원격 X11 포워딩 경고는 그래픽 앱 전달 기능 관련 경고다. SSH 터미널이나 파일 탐색 자체가 꼭 X11에 의존하는 것은 아니다. GUI가 필요 없으면 클라이언트의 X11 요청을 끄고, 필요한 경우에만 서버의 `X11Forwarding`, `xauth` 등 구성을 확인한다. `ssh -Y`는 신뢰된 X11 클라이언트 범위를 넓히므로 막연히 우회 옵션으로 쓰지 않는다.

## 네트워크 튜닝은 가설을 검증한 뒤에

원문은 `tcp_send_buffer_bytes`와 `net.core.wmem_max` 조정을 제안하지만, 이 숫자가 모든 연결에 개선을 준다는 근거는 제시되지 않는다. 서버에 값을 영구 반영하기 전에 현재 값과 재현 절차를 기록하고, 지연·손실·CPU·화면 품질을 같은 조건으로 비교한다.

```sh
sysctl net.core.wmem_max
ss -ti
```

임시 적용을 하더라도 변경 전 값을 저장하고 한 번에 하나의 변수만 바꾼다. 원격 접속을 끊을 수 있는 설정 변경은 복구 콘솔이나 롤백 계획을 준비한다. 암호화 수준을 낮춰 속도를 얻으려는 방식은 보안 위험이 있으므로 피한다.

## 관리자 접근 실수 바로잡기

원문 중 일부는 SSH의 `PermitRootLogin yes`, `UsePAM no`, PAM 파일 수정을 제안한다. 이는 보안상 권장할 수 없는 절차다. 직접 root SSH를 열거나 인증 모듈을 무작정 바꾸지 않는다. 일반 계정으로 접속한 뒤 필요한 작업에만 `sudo`를 사용한다.

```sh
sudo systemctl status xrdp
sudo journalctl -u xrdp --since "10 minutes ago"
```

`su` 인증이 실패한다고 root 비밀번호를 무작정 재설정하지 말고, 계정 권한·PAM 정책·로그인을 점검한다. 다중 사용자 서버에서는 관리자 승인된 변경 절차를 따른다.

## 연습과 답

1. 메모리의 `free` 숫자가 작지만 `available`이 충분하다. 즉시 메모리를 늘려야 하는가?
2. XRDP가 느린 상황에서 가장 먼저 바꿀 항목은 TCP 버퍼인가, 측정할 지표인가?
3. GUI가 필요 없는 SSH 세션에 X11 forwarding 경고가 표시된다. 무엇을 점검할까?

**답:** 1) 아니다. 캐시 사용과 실제 여유를 함께 보고, 스왑·OOM·프로세스 동작을 확인한다. 2) CPU·메모리·네트워크·로그 기준선을 먼저 측정한다. 3) 클라이언트가 X11을 요청하지 않도록 설정하고 서버의 X11 기능은 필요한 경우에만 구성한다.

## 용어

- **XRDP**: RDP 클라이언트가 Linux 데스크톱 세션에 접속하도록 돕는 서버 구현.
- **VNC**: 화면 프레임과 입력을 원격 전달하는 원격 데스크톱 방식.
- **available memory**: 캐시 회수 등을 고려해 새로운 작업에 쓸 수 있다고 커널이 추정하는 메모리.
- **X11 forwarding**: SSH 연결을 통해 원격 GUI 앱 표시를 전달하는 기능.
- **롤백**: 문제가 생기면 설정·서비스를 이전 상태로 복원하는 계획.

## 원문 출처

- [150700199 — Linux CPU·메모리 사용량 확인](https://lvynote.blog.csdn.net/article/details/150700199)
- [150472421 — XRDP 지연 진단과 스크립트 제안](https://lvynote.blog.csdn.net/article/details/150472421)
- [150451676 — Ubuntu 원격 데스크톱 지연과 sysctl 제안](https://lvynote.blog.csdn.net/article/details/150451676)
- [150220928 — Ubuntu XRDP와 XFCE 세션](https://lvynote.blog.csdn.net/article/details/150220928)
- [150157531 — Ubuntu VNC와 GNOME 세션](https://lvynote.blog.csdn.net/article/details/150157531)
- [150155738 — `su` 인증·SSH fingerprint 문제](https://lvynote.blog.csdn.net/article/details/150155738)
- [149936963 — SSH X11 forwarding 경고](https://lvynote.blog.csdn.net/article/details/149936963)
