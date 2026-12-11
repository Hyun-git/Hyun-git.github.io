---
title: "바이브로 시험 공부 사이트 만들어보기 -2: MongoDB 문제 은행과 Railway 첫 배포"
layout: post
---

아이디어가 실제로 쓸 만한지는 직접 풀어봐야 알 것 같았다. 그래서 회차를 고르고 제한 시간 안에 문제를 푼 뒤 답과 해설을 보는 흐름부터 화면에 붙였다. 내가 먼저 한 회차를 끝까지 풀어볼 수 있는 작은 버전을 만드는 게 첫 목표였다.

## MongoDB 연습 문제 은행

문제 은행은 10회차로 나누고, 한 회차에 53문항씩 넣었다. 모두 530문항이다. 문항은 MongoDB 주제를 연습하려고 직접 만들었다. 공식 기출이나 실제 시험 문항을 복제하지 않고, 헷갈리기 쉬운 개념과 흔한 오해를 구분하는 데 초점을 뒀다.

전체 회차를 풀 수도 있고, 약한 주제만 골라 연습할 수도 있게 했다. 기본 시간 제한 외에 처음 공부하는 사람을 위한 넉넉한 시간도 고를 수 있다. 문제 순서도 섞을 수 있게 했다. 답의 위치를 외우기보다 내가 선택한 이유를 이해했는지 확인하고 싶었다.

<figure class="study-screenshot">
  <img src="{{ '/assets/images/mongodb-cert-prep/02-ten-round-practice-setup.png' | relative_url }}" alt="전체 문제와 10회차, 회차별 53문항을 선택하는 MongoDB 연습 설정 화면" loading="lazy">
  <figcaption>10회차 중 하나를 고르고 문제 수와 시간을 조절할 수 있도록 만든 설정 화면이다.</figcaption>
</figure>

화면을 직접 써보면서 문항 사이를 오가고 남은 시간을 확인하는 기능을 붙였다. 다시 볼 문제도 표시할 수 있게 했다. 제출 뒤에는 정답의 근거와 오답이 놓친 조건을 읽도록 했다. 배열 조건은 두 조건이 같은 배열 요소를 가리키는지, 인덱스 문제는 조회와 정렬에 쓰는 필드 순서가 맞는지 확인하게 했다.

<figure class="study-screenshot">
  <img src="{{ '/assets/images/mongodb-cert-prep/02-first-round-question.png' | relative_url }}" alt="MongoDB 문제 풀이 중 문항 이동과 객관식 답안 선택을 할 수 있는 화면" loading="lazy">
  <figcaption>회차를 시작하면 문항 사이를 이동하고 답을 고른 뒤 해설을 확인한다. 이 캡처는 제출하지 않은 QA 세션이다.</figcaption>
</figure>

<figure class="study-screenshot">
  <img src="{{ '/assets/images/mongodb-cert-prep/02-extended-time-setting.png' | relative_url }}" alt="회차를 선택한 뒤 135분 연장 시간 옵션을 고르는 연습 화면" loading="lazy">
  <figcaption>기본 시간 외에 연장 설정을 둘 수 있게 했다. 처음 개념을 익힐 때와 시험처럼 풀 때는 필요한 속도가 다르기 때문이다.</figcaption>
</figure>

<figure class="study-screenshot">
  <img src="{{ '/assets/images/mongodb-cert-prep/05-mobile-practice-home.png' | relative_url }}" alt="휴대전화에서 회차와 주제, 문항 수를 설정하는 초기 Cert Shell 화면" loading="lazy">
  <figcaption>초기 모바일 화면에서도 회차와 주제를 고를 수 있는지 확인했다. 이후 브랜드와 공통 메뉴를 정리하기 전 버전이다.</figcaption>
</figure>

## Railway 첫 배포

로컬에서 화면과 API를 연결하고 나니 다른 기기에서도 열어보고 싶었다. 그래서 첫 버전을 Railway에 배포했다. 도메인을 연결하기 전에는 Railway가 준 <code>mongo-cert-production.up.railway.app</code> 주소를 썼다. 주소가 길긴 했지만 집이나 다른 기기에서 바로 접속할 수 있었다. 개발 화면에서만 보던 기능이 공개 환경에서 열리니 그제야 서비스처럼 느껴졌다.

로컬에서는 Docker로 MySQL을 실행해 저장 흐름을 먼저 확인했다. 배포 환경에서는 Railway 앱과 데이터베이스를 연결했다. 비밀번호와 OAuth 값은 코드에 넣지 않고 환경 변수로 옮겼다. 가입 계정과 풀이 기록이 공개 주소에서도 저장되는지 마지막으로 살펴봤다.

## 공개 이후의 운영 과제

사이트가 열리고 나니 다음엔 사람들이 실제로 문제를 푸는지가 궁금해졌다. 검색으로 들어왔는지, 풀이를 시작했는지, 기록이 저장됐는지는 공개 주소만으로 알 수 없었다.

그래서 방문과 문제 풀이를 따로 볼 수 있는 관리자 화면을 만들기 시작했다. 접속만 있었는지, 문제를 시작한 사람이 있었는지부터 확인해보고 싶었다. 다음 글에는 그 과정을 적어본다.
