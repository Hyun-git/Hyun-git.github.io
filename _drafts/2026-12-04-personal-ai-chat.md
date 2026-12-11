---
title: 블로그에 개인 AI 채팅 붙이기
layout: post
---

이력서와 프로젝트 내용을 블로그에 정리해두긴 했지만 필요한 내용을 확인할 때마다 페이지를 직접 찾아야 했다. 그래서 블로그에 공개해둔 자료로 답하는 채팅을 붙여보고 있다.

처음에는 질문을 보내도 “공개된 자료에서 확인할 근거를 찾지 못했습니다.”라는 답만 돌아왔다. `gdg`처럼 자료와 관계없는 질문에 이 답이 오는 건 맞는 동작이다. 그런데 이력에 관한 질문도 같은 답을 받으면 검색 단계에서 자료를 놓친 것인지, 답변 생성 단계에서 문제가 생긴 것인지 구분해야 했다.

현재 구조는 질문을 받으면 먼저 공개 자료를 검색하고, 찾은 자료만 답변 모델에 전달한다. 자료가 하나도 검색되지 않으면 모델을 호출하지 않고 근거가 없다고 답한다. 코드에 정리된 자료는 이력서, MCP Sidechat, Farmeme 세 건이고, 검색은 질문의 단어와 구문, 키워드가 맞는지 보는 방식이다. 그래서 표현을 조금 바꿔 물어보면 놓치는 경우가 생길 수 있다.

API 크레딧 문제도 따로 있었다. OpenAI 대시보드에는 성공한 요청이 잡히지 않았고, 직접 호출을 확인했을 때는 잔액 부족 오류가 났다. 크레딧을 충전한 다음 로컬 API에 간단한 요청을 보내니 응답이 왔고, 이력 질문에서는 답변과 이력서 출처도 함께 확인됐다. 검색 단계에서 멈춘 질문은 애초에 OpenAI까지 가지 않으니 API 사용량에 잡히지 않는다는 점도 알게 됐다. 비슷한 화면이 떠도 두 경우의 원인은 다를 수 있었다.

채팅 화면은 질문 예시와 출처 링크를 보여주는 형태로 다듬었다. API 키는 브라우저에 두지 않고 백엔드 환경변수에 둔다. 질문과 최근 대화는 답변을 만들기 위해 OpenAI API로 전송되지만 우리 서버가 대화 기록을 저장하지 않도록 했고 API 요청에도 `store: false`를 지정했다. 그래서 화면에도 질문이 AI 서비스로 전달된다는 안내를 넣었다.

검색 방식은 아직 바꾸지 않았다. 지금은 TypeScript 파일에 공개 자료를 직접 정리해두고 키워드 검색을 한다. 다음 단계로는 이력서나 프로젝트처럼 실제 공개된 파일에서 문서를 만들고, 키워드 검색과 의미 검색을 함께 쓰는 하이브리드 RAG를 현재 방식과 비교할 생각이다. 초안이나 비공개 파일은 검색 자료에 넣지 않는 쪽으로 계획했다.

질문을 빠르게 분류하는 방법도 궁금해서 Jev 같은 선택형 모델을 비교 목록에 넣었다. 다만 OpenAI API 키 하나만 쓰더라도 분류 요청을 답변 생성과 따로 보내면 요청이 하나 늘고 Jev는 별도 서비스 호출이 들어간다. 이름만 보고 빠르다고 정하기보다 같은 질문 묶음으로 검색 정확도와 전체 응답 시간을 재보는 편이 나을 것 같다.

지금 채팅은 로컬에서 확인하는 단계다. 우선 자주 물어볼 질문과 근거가 없는 질문을 정해 놓고 현재 검색이 어디까지 찾는지부터 살펴보려고 한다.

<!-- HUMANIZE-SUMMARY -->
route: light; genre: blog; finalizer: corrected. Original: 1,432 chars; final: see post-finalize gate. Gate change: see post-finalize gate. Grade: B; self-check: 6/6. Category: C-11 comma rhythm. Highlight: preserved claims, names, register, and uncertainty; narrowed the classifier latency statement to a separate call. Residual: ending_comma_rate remained above target after monolith pass.
<!-- /HUMANIZE-SUMMARY -->
