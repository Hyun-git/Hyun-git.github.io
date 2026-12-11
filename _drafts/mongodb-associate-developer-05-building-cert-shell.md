---
title: "바이브로 시험 공부 사이트 만들어보기 -5: certshell.org 연결과 Google 색인"
layout: post
---

첫 배포 때는 Railway가 제공한 주소를 그대로 썼다. 사이트는 잘 열렸지만 주소만 봐서는 무슨 서비스인지 알기 어려웠다. 사람들이 기억하고 검색으로 찾을 수 있는 주소를 붙이고 싶어 <a href="https://certshell.org/">certshell.org</a>를 등록해 Railway 앱에 연결했다. 그다음에는 Google Search Console에서 공개 페이지가 검색에 어떻게 잡히는지 살펴봤다.

## 도메인 구매와 DNS 연결

도메인을 등록한 날은 2026년 11월 18일이었다. 확인서를 글에 넣으려고 보니 이름과 계정명, 주소, 거래 번호, 카드 정보와 금액이 함께 보였다. 이 정보들은 가리고 도메인 이름과 등록 날짜만 남겼다.

<figure class="study-screenshot">
  <img src="{{ '/assets/images/mongodb-cert-prep/06-domain-purchase-redacted.png' | relative_url }}" alt="개인 정보와 결제 금액이 가려진 certshell.org 도메인 구매 확인서" loading="lazy">
  <figcaption>주문 확인서에서 개인정보와 결제 내용을 가리고 certshell.org 등록 항목을 남겼다.</figcaption>
</figure>

Railway에는 앱 서비스와 MySQL 데이터베이스, 저장 볼륨을 연결해뒀다. 도메인을 추가하면 바로 열릴 줄 알았는데 첫 접속에서 <code>certshell.org</code>와 <code>www.certshell.org</code> 모두 <code>ERR_NAME_NOT_RESOLVED</code>가 나왔다. Railway에 주소를 등록하는 것만으로 끝나는 게 아니었다. 도메인 등록처의 DNS도 Railway가 안내한 값으로 연결해야 했다. 설정을 다시 맞춘 뒤에야 두 주소가 열렸다.

<div class="study-screenshot-gallery">
  <figure>
    <img src="{{ '/assets/images/mongodb-cert-prep/06-railway-topology.png' | relative_url }}" alt="Railway에서 MySQL과 저장 볼륨, certshell.org로 연결된 앱 서비스가 온라인인 구성도" loading="lazy">
    <figcaption>Railway 프로젝트에서 데이터베이스와 저장 볼륨, 웹 앱이 연결되어 있는 모습이다.</figcaption>
  </figure>
  <figure>
    <img src="{{ '/assets/images/mongodb-cert-prep/06-railway-deployment-redacted.png' | relative_url }}" alt="계정과 커밋 정보를 가린 certshell.org Railway 배포 성공 화면" loading="lazy">
    <figcaption>계정 사진과 커밋 내역을 가린 배포 캡처다. certshell.org에 연결된 서비스가 성공 상태인 부분을 남겼다.</figcaption>
  </figure>
</div>

도메인을 연결하고 나니 Google 로그인 설정도 다시 맞춰야 했다. 승인된 원본과 콜백 주소를 갱신하고, 콜백 경로를 <code>https://certshell.org/auth/google/callback</code>로 바꿨다. <code>www.certshell.org</code>로 접속하면 기본 주소인 <code>certshell.org</code>로 이동하게 했다. OAuth 비밀값과 데이터베이스 비밀번호는 코드에 넣지 않고 Railway 환경 변수에 뒀다.

## Search Console과 페이지 색인

도메인을 붙였다고 검색 결과에 바로 나오는 건 아니었다. 공개 학습 페이지를 검색 로봇이 찾을 수 있도록 <code>/sitemap.xml</code>을 만들고 <code>/robots.txt</code>에 사이트맵 위치를 적었다. 로그인과 API 경로는 크롤링 대상에서 빼고, 공개 학습 페이지의 대표 주소와 한국어·영어 페이지 관계도 맞췄다. 그 뒤 Google Search Console에서 색인 보고서를 열어봤다.

보고서를 캡처했을 때 색인된 페이지는 40개, 색인되지 않은 페이지는 35개였다. 미생성 사유도 7개 항목으로 나왔다. 숫자를 보니 사이트맵을 제출하는 것만으로는 모든 페이지가 색인되지 않는다는 걸 알 수 있었다. 이 수치가 검색 노출이나 광고 승인을 보장하는 것도 아니었다. 공개 페이지와 대표 주소를 정리한 뒤 남은 사유를 하나씩 살펴보는 중이었다.

<figure class="study-screenshot">
  <img src="{{ '/assets/images/mongodb-cert-prep/06-search-console-indexing.png' | relative_url }}" alt="certshell.org Google Search Console 페이지 색인 보고서의 색인 생성 40개와 미생성 35개" loading="lazy">
  <figcaption>Google Search Console에 저장된 당시 보고서다. 색인 생성 40개, 미생성 35개와 7개의 사유가 표시되어 있었다.</figcaption>
</figure>

## 애드센스 반려와 콘텐츠 보강

처음부터 광고 수익에 대한 기대도 있었는데, 애드센스 심사에서 “가치가 별로 없는 콘텐츠”라는 이유로 반려됐다. 기능이나 URL을 더 만드는 것만으로는 부족했다. 검색으로 들어온 사람이 로그인 없이 읽고 참고할 만한 독창적인 설명과 풀이가 필요했다.

그때부터 개념 라이브러리와 학습 글을 다시 살펴봤다. CRUD 쿼리의 필터와 정렬, 배열 조건의 <code>$elemMatch</code>, Node.js 드라이버의 연결과 커서, 복합 인덱스, 데이터 모델링과 배포 개념을 실제 사례와 함께 풀어 쓰기 시작했다. 정답만 적기보다 오답이 그럴듯해 보이는 이유와 실전에서 놓치기 쉬운 조건도 같이 적었다.

<div class="study-screenshot-gallery">
  <figure>
    <img src="{{ '/assets/images/mongodb-cert-prep/05-concept-library-case.png' | relative_url }}" alt="MongoDB 개념 라이브러리의 결제 주문 사례와 흔한 오답, 안전한 updateMany 설명" loading="lazy">
    <figcaption>짧은 용어 설명 대신 결제 주문이라는 상황에 쿼리를 적용하고, 흔한 오답이 놓친 조건을 설명했다.</figcaption>
  </figure>
  <figure>
    <img src="{{ '/assets/images/mongodb-cert-prep/05-public-study-guide-example.png' | relative_url }}" alt="로그인하지 않고 읽을 수 있는 MongoDB CRUD 가이드의 countDocuments와 updateMany 예제" loading="lazy">
    <figcaption>공개 가이드에서 쿼리, 결과 확인, 재시도 시 주의할 점을 함께 읽을 수 있다.</figcaption>
  </figure>
</div>

## 도메인 연결 이후의 운영

도메인과 사이트맵을 준비했다고 방문자가 바로 늘지는 않았다. 색인과 광고 심사에는 시간이 걸렸고, 페이지가 색인돼도 누군가 문제를 풀 거라는 보장은 없었다. 방문 로그와 풀이 통계를 보면서 공개 설명과 시작 화면을 계속 고쳐야 했다.

돌아보니 시험 공부를 하다 만든 페이지가 Railway에 올라가고, 방문과 풀이를 보는 관리자 화면과 로그인·복습 기능이 붙고, 마지막에는 도메인과 색인까지 살펴보게 됐다. 광고 수익이나 시험 합격을 보장하는 이야기는 아니다. 공부에 필요해서 시작한 도구를 공개하고 부족한 부분을 발견할 때마다 손본 기록으로 남겨두려 한다.

## 개발·운영에 사용한 도구

기능을 만들고 배포하는 동안 손이 간 도구도 함께 적어둔다.

| 도구 | 사용한 곳 |
| --- | --- |
| Codex | 요구사항을 나누고 화면과 기능을 구현하며 원고와 코드를 정리했다. |
| React와 Vite | 학습 화면과 공통 사이드바를 컴포넌트로 정리했다. |
| Node.js와 MySQL | 웹 서버와 API, 사용자 및 학습 기록을 처리했다. |
| Docker | 로컬에서 MySQL을 실행하고 저장 흐름을 확인했다. |
| Git과 GitHub | 변경 이력을 관리하고 코드를 원격 저장소에 올렸다. |
| Railway | 앱과 데이터베이스를 배포하고 도메인을 연결했다. |
| Google OAuth | Google 계정 로그인을 도메인에 맞춰 설정했다. |
| Google Search Console | 공개 페이지의 색인 현황을 확인했다. |
| Orca 브라우저 | 데스크톱·모바일에서 화면과 주요 학습 흐름을 QA했다. |
