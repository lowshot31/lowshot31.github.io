---
title: 네트워크 연결 문제와 패키지 설치 진단
description: 포트 충돌, Windows 음성 입력과 사용자 프록시, Python 패키지 인덱스 문제를 안전하게 분리 진단한다.
stage: network-troubleshooting
order: 208
kind: 원문 기반 심화 교재
publish: true
source_ids: [150961694, 146897862, 146218153]
coverage_status: authored_from_read_bodies
---

# 네트워크 연결 문제와 패키지 설치 진단

## 포트가 이미 사용 중일 때

TUN 또는 프록시 프로그램이 시작되지 않는 흔한 이유는 설정한 로컬 포트를 다른 프로세스가 이미 사용 중인 경우다. Windows에서 먼저 해당 포트의 소유 PID를 찾는다.

```powershell
Get-NetTCPConnection -LocalPort 10808 -State Listen |
    Select-Object LocalAddress, LocalPort, OwningProcess
```

반환된 `OwningProcess` 번호를 `Get-Process -Id`에 넘겨 프로세스 이름과 경로를 확인한다. 이 명령은 지정한 로컬 TCP 포트에서 수신 대기 중인 소켓을 찾는다. UDP 프로그램이라면 `Get-NetUDPEndpoint -LocalPort 10808`로 확인한다. 충돌을 피하도록 서버와 클라이언트의 포트를 함께 변경한다. [Get-NetTCPConnection 문서](https://learn.microsoft.com/en-us/powershell/module/nettcpip/get-nettcpconnection)

## Windows 음성 입력과 프록시

원문은 Windows 11의 음성 입력 단축키(Win+H)가 사용자 프록시 설정을 켰을 때 실패하고 끄면 복구된 개인 환경의 관찰을 기록한다. 서비스 계정과 사용자 프록시의 차이, WebSocket/TLS 처리 등이 원인일 수 있다는 설명은 원문에서도 입증된 결론이 아니라 가설로 다뤄야 한다. 전역 프록시 레지스트리 값을 자동 전환하는 스크립트는 모든 앱의 네트워크 경로를 바꿀 수 있으므로 기본 해결책으로 쓰지 않는다.

문제를 재현할 때는 먼저 현재 설정을 기록하고, 프록시의 예외 목록·Windows 음성 입력·네트워크 정책을 하나씩 검사한다. 조직 장비라면 프록시를 임의로 끄기보다 IT 정책을 확인한다. 프록시를 켜거나 끄며 시험한 뒤에는 원래 상태로 복구한다.

## `pip`에서 uv 설치가 느릴 때

`pip install uv`가 느리면 네트워크 RTT, DNS, PyPI 미러, 프록시, TLS 인증서, 플랫폼별 wheel 유무를 나눠 확인한다. 원문은 여러 중국 미러와 `trusted-host` 설정을 언급하지만, 미러 속도·패키지 최신성은 시점에 따라 달라진다. 특히 `trusted-host`는 해당 호스트에 대한 TLS 검증을 약화할 수 있으므로 상시 우회 수단으로 사용하지 않는다.

먼저 일반 설치를 시도하고 실패 메시지에서 이름 해석·TLS·타임아웃·wheel 없음 중 무엇인지 구분한다. 조직에서 검증한 인덱스가 있다면 현재 명령에만 임시 지정하고 설치 후 일반 설정은 그대로 둔다. 인증서 오류는 시스템 시계·CA 저장소·TLS 프록시 인증서를 확인해 바로잡는다.

```sh
python -m pip --version
python -m pip install --upgrade pip
python -m pip install uv
```

설치 여부는 `uv --version`과 실제 실행 경로로 확인한다. 원문에 나온 버전 핀은 과거 시점의 예시이므로, 프로젝트 호환성이 요구하는 버전을 별도로 확인하지 않은 채 따라 하지 않는다.

## 연습과 답

1. 포트 10808 충돌을 발견했다. 첫 동작으로 PID를 강제 종료해도 될까?
2. 프록시를 끄면 음성 입력이 복구되지만 회사 장비다. 무엇을 확인해야 하는가?
3. 패키지 미러 인증서 오류에 `trusted-host`를 영구 추가하는 것이 좋은가?

**답:** 1) 아니다. PID의 프로세스·경로·용도를 확인하고 설정 충돌을 조정한다. 2) 조직 정책과 승인된 프록시 예외를 확인한다. 3) 아니다. TLS 검증 약화는 공급망 위험을 높인다. CA·시계·프록시 인증서를 바로잡고 검증된 인덱스를 사용한다.

## 용어

- **PID**: 실행 중 프로세스에 할당된 식별 번호.
- **포트 충돌**: 같은 주소·포트를 여러 프로그램이 동시에 바인딩하려는 상황.
- **프록시**: 클라이언트 요청을 대신 전달하는 중계 서버.
- **패키지 인덱스**: Python 배포 패키지의 메타데이터와 파일을 제공하는 저장소 API.
- **TLS 인증서 검증**: 서버 신원과 암호화 연결을 확인하는 과정.

## 원문 출처

- [150961694 — TUN 모드 로컬 포트 충돌](https://lvynote.blog.csdn.net/article/details/150961694)
- [146897862 — Windows 음성 입력과 사용자 프록시의 개인 사례](https://lvynote.blog.csdn.net/article/details/146897862)
- [146218153 — pip로 uv를 설치할 때 느린 문제와 미러 설정](https://lvynote.blog.csdn.net/article/details/146218153)
