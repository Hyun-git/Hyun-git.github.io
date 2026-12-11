---
title: "바이브로 시험 공부 사이트 만들어보기 -4: 로그인과 오답 복습으로 이어지는 학습"
layout: post
---

관리자 화면에서 방문과 풀이 흐름을 보기 시작하니 가입을 언제 요청할지 고민됐다. 처음 온 사람에게 바로 가입부터 요구하기보다, 문제를 먼저 풀어보고 기록을 이어갈 때 로그인하게 하면 어떨까 싶었다. 그래서 Google 로그인을 붙이고 비회원 체험과 계정 학습을 나눴다.

## 비회원 1회차 체험

첫 회차는 로그인 없이 문제를 풀고 제출할 수 있도록 열었다. 두 번째 회차부터는 로그인해야 풀 수 있다. 처음 온 사람은 문제와 해설을 먼저 경험하고, 회차 기록이나 오답 복습처럼 계정에 이어지는 기능은 가입한 뒤 쓰도록 나눴다.

Google OAuth를 연결하고 가입 계정과 세션, 학습 이력을 데이터베이스에 저장했다. 그런데 직접 화면을 옮겨 다니다 보니 로그인한 뒤 탭을 바꾸면 로그아웃된 것처럼 보이는 일이 있었다. 페이지마다 로그인 버튼 위치도 달랐다. 인증 상태와 내비게이션을 공통으로 맞춘 뒤 여러 화면을 오가며 계정 상태가 유지되는지 확인했다.

<figure class="study-screenshot">
  <img src="{{ '/assets/images/mongodb-cert-prep/02-first-round-question.png' | relative_url }}" alt="비회원으로 MongoDB 1회차 문제를 풀고 문항 사이를 이동하는 화면" loading="lazy">
  <figcaption>첫 회차는 가입 전에 문제 풀이 흐름을 경험할 수 있도록 열었다. 다음 회차부터는 기록을 계정에 이어간다.</figcaption>
</figure>

## 오답 복습과 학습 메모

시험을 풀다 보면 다시 보고 싶은 문항이 생긴다. 그래서 문제를 표시해뒀다가 나중에 찾을 수 있게 했다. 제출 뒤에도 정답만 보여주지 않고 선택지마다 놓친 조건을 확인하도록 했다. 틀린 문제는 계정의 오답 목록에 모으고 짧은 메모와 다시 풀 시점을 남길 수 있게 했다.

예를 들어 <code>$gte</code> 문제라면 기준값과 같은 값도 결과에 들어가는지 적어둘 수 있다. 배열 조건은 여러 조건이 같은 요소에 적용되는지, 복합 인덱스는 필터와 정렬 필드의 순서가 맞는지 다시 확인하는 식이다. 긴 해설을 베껴 적기보다 다음 풀이에서 먼저 볼 기준을 남기도록 했다.

<div class="study-screenshot-gallery">
  <figure>
    <img src="{{ '/assets/images/mongodb-cert-prep/04-question-review-flag.png' | relative_url }}" alt="문제 이동 표에서 다시 볼 문항에 복습 표시를 한 화면" loading="lazy">
    <figcaption>시험 도중 표시해 둔 문항을 문제 이동 표에서 다시 찾을 수 있다.</figcaption>
  </figure>
  <figure>
    <img src="{{ '/assets/images/mongodb-cert-prep/04-review-steps-and-weekly-plan.png' | relative_url }}" alt="틀린 이유를 메모하고 일정에 따라 다시 푸는 복습 안내" loading="lazy">
    <figcaption>오답을 저장해두는 데서 멈추지 않고, 다음 풀이 시점과 공부 주제로 이어지는 순서를 안내한다.</figcaption>
  </figure>
</div>

## 계정에 이어지는 학습 기능

로그인을 붙이고 나니 회차별 풀이 이력과 오답을 계정에 이어둘 수 있었다. 여기에 하루 한 세션을 푸는 오늘의 챌린지와 영어 시험 지문 읽기 연습도 더했다. 문제에서 만난 MongoDB 주제는 개념 라이브러리에서 읽고 쿼리 실습실에서 직접 실행해볼 수 있게 했다.

긴 모의고사를 시작하기 부담스러운 날에는 짧은 챌린지부터 풀 수 있다. 영어 지문 읽기는 MongoDB 지식과 별도로 질문 문장을 읽는 연습이다. 저장한 문항도 다음 방문 때 다시 열어볼 수 있다. 공부를 한 번 풀고 끝내지 않도록 기능들을 이어 붙였다.

## 공통 사이드바와 화면 상태

기능을 더하다 보니 페이지마다 따로 있던 HTML 화면과 메뉴가 조금씩 달라졌다. 그래서 학습 화면을 React 컴포넌트로 묶고 주요 경로에서 같은 사이드바를 쓰도록 정리했다. 데스크톱에서는 왼쪽에 메뉴를 두고 모바일에서는 버튼으로 드로어를 열게 했다. 문제 연습, 개념 라이브러리, 실습실, 새 소식을 같은 메뉴에서 찾을 수 있게 했다.

현재 페이지는 메뉴에서 강조하고 계정·언어·테마 설정은 사이드바 아래에 모았다. 브라우저에서 탭을 옮겨 로그인 상태가 풀려 보이는지, 언어가 바뀌는지, 모바일 메뉴가 화면을 가리는지 직접 확인했다. 이 과정에서 이동 경로와 드롭다운 포커스 순서도 고쳤다.

<div class="study-screenshot-gallery">
  <figure>
    <img src="{{ '/assets/images/mongodb-cert-prep/06-sidebar-desktop-qa.png' | relative_url }}" alt="현재 페이지가 강조된 데스크톱 MongoDB 학습 안내와 Cert Shell 공통 사이드바" loading="lazy">
    <figcaption>데스크톱 화면에서 현재 페이지와 학습 메뉴를 함께 확인한 QA 캡처다.</figcaption>
  </figure>
  <figure>
    <img src="{{ '/assets/images/mongodb-cert-prep/06-sidebar-mobile-qa.png' | relative_url }}" alt="메뉴 버튼으로 연 모바일 학습 메뉴와 언어 선택" loading="lazy">
    <figcaption>모바일 드로어가 작은 화면에서 열리고 닫히는지, 언어 선택이 겹치지 않는지 확인했다. 계정은 QA용 샘플이다.</figcaption>
  </figure>
</div>

로그인을 붙이며 기대한 건 가입 숫자보다 공부 기록을 이어가는 일이었다. 풀던 문제와 오답 메모가 다음 방문에도 남아 있으면 다시 시작하기가 조금 편해질 것 같았다. 다음 글에는 Railway 주소에 도메인을 연결하고 Google 검색에서 공개 학습 페이지를 찾도록 정리한 과정을 적어본다.
