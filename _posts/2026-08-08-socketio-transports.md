---
title: "Socket.IO 핸드셰이크 지연과 WebSocket 전환"
layout: post
---

AI 사이드채팅 재연결 글에서는 마지막으로 받은 이벤트를 서버에 알려 중복 전송을 줄인 과정을 다뤘다. 이번 건은 이벤트를 어디까지 다시 받을지의 문제가 아니었다. 처음 연결할 때 Socket.IO의 polling 요청과 WebSocket 업그레이드 요청이 서로 다른 서버 인스턴스로 가면서 연결이 지연될 수 있는 구조를 살폈다.

문제가 된 클라이언트 코드는 <code>transports</code>를 지정하지 않았다.

    const socket = io('/agent', {
      withCredentials: true,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 10,
    });

Socket.IO v4의 기본 연결은 polling으로 시작한 뒤 WebSocket으로 업그레이드한다. polling을 쓰는 동안 같은 세션의 요청들이 같은 서버에 도달해야 한다. 다른 파드로 요청이 가면 서버가 세션을 찾지 못해 <code>Session ID unknown</code>이 날 수 있다.

![Polling 핸드셰이크 요청이 서로 다른 서버로 분산되는 흐름]({{ '/assets/images/socketio-handshake-fail.svg' | relative_url }})

## Redis adapter의 역할과 한계

서버에는 <code>@socket.io/redis-adapter</code>가 이미 붙어 있었다. 처음에는 이 어댑터가 파드 사이의 차이를 해결할 거라고 생각하기 쉬웠다. 하지만 어댑터가 전달하는 것은 인스턴스 사이의 이벤트 브로드캐스트다. polling 세션을 어느 서버가 보유하는지까지 공유하는 것은 아니었다.

개발 환경의 로드밸런서 쿠키 지속 시간은 60초였다. 연결이 그 시간 안에 업그레이드되지 않거나, 대상 파드가 사라지거나, 클라이언트가 쿠키를 보내지 않으면 요청이 다른 서버에 도달할 수 있었다. 쿠키를 통한 고정 연결을 기대하기 어려운 조건에서는, 파드가 N개일 때 균등 분산 기준 같은 파드에 다시 도착할 확률은 약 1/N이고 다른 파드에 갈 확률은 약 1-1/N이다. 이 값은 요청이 균등하게 분산된다는 가정에서만 성립한다.

- [Socket.IO: 여러 서버 사용하기](https://socket.io/docs/v4/using-multiple-nodes/)
- [Socket.IO 클라이언트 초기화](https://socket.io/docs/v4/client-initialization/)

## 세 클라이언트의 WebSocket 전환

처음엔 <code>/agent</code> 소켓만 확인하려 했다. 코드에서 <code>io()</code> 호출 지점을 더 찾아보니 협업 기능의 소켓과 여러 도메인에서 쓰는 공용 래퍼에도 기본 transport 설정이 있었다. 서버 간 연결 하나는 이미 WebSocket과 polling 순서를 명시해두고 있어 같은 문제와는 구분했다.

![transports 설정을 확인한 세 Socket.IO 연결 경로]({{ '/assets/images/socketio-three-sockets.svg' | relative_url }})

세 클라이언트 연결은 polling을 거치지 않도록 <code>transports: ['websocket']</code>로 바꿨다. 이 선택은 sticky session에 기대지 않아도 되는 대신, WebSocket이 막힌 프록시나 방화벽 환경에서 polling으로 이어갈 수 없다는 대가가 있다. 연결 실패가 조용히 묻히지 않도록 <code>connect_error</code>도 서버 로그로 보내기로 했다.

## 배포 후 점검할 연결 조건

이 변경이 모든 네트워크에서 더 낫다고 말할 수는 없다. 크로스 오리진 소켓에서 인증 쿠키가 제대로 붙는지, 로드밸런서의 idle timeout이 Socket.IO의 ping 주기보다 짧지 않은지 확인이 남았다. 배포 뒤에는 연결 경로별 실패율을 비교해야 WebSocket 전용 설정의 실제 이득과 손실을 알 수 있다.

이 부분은 [재연결 때 lastEventId를 전달한 글]({{ '/sidechat-reconnect.html' | relative_url }})과 같은 소켓 기능을 다루지만 해결 대상은 다르다. 그 글은 수신 이벤트의 이어받기, 이 글은 연결 핸드셰이크의 서버 고정 문제에 초점을 둔다.
