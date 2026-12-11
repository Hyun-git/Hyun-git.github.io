---
layout: default
title: 경력과 프로젝트 Q&A
permalink: /chat
custom_js:
  - personal-ai-chat
---

<section
  class="personal-ai-chat"
  data-personal-ai-chat
  data-api-base-url="{{ site.ai_chat_api_base_url | default: '' | escape }}"
  aria-labelledby="personal-ai-chat-title"
>
  <a class="back-link" href="/">← 홈</a>
  <header class="personal-ai-chat__header">
    <h1 id="personal-ai-chat-title">경력과 프로젝트 Q&amp;A</h1>
    <p class="personal-ai-chat__intro">
      이력서·MCP Sidechat·Farmeme 자료로 답하고, 근거 링크를 붙입니다.
    </p>
  </header>

  <p class="personal-ai-chat__privacy">
    질문과 최근 문맥은 AI 서비스로 전달됩니다. 대화는 서버에 저장하지 않고 탭을 닫으면 사라집니다.
  </p>

  <div class="personal-ai-chat__panel">
    <div class="personal-ai-chat__suggestions" role="group" aria-label="질문 예시">
      <p class="personal-ai-chat__suggestions-heading">질문 예시</p>
      <div class="personal-ai-chat__suggestions-list">
        <button
          type="button"
          data-chat-suggestion="제 경력과 기술 스택을 요약해줘"
        >
          <span class="personal-ai-chat__suggestion-number" aria-hidden="true">01</span>
          <span>제 경력과 기술 스택을 요약해줘</span>
          <span class="personal-ai-chat__suggestion-arrow" aria-hidden="true">↗</span>
        </button>
        <button
          type="button"
          data-chat-suggestion="AI 역량평가 시험 환경에서 맡은 일을 알려줘"
        >
          <span class="personal-ai-chat__suggestion-number" aria-hidden="true">02</span>
          <span>AI 역량평가 시험 환경에서 맡은 일</span>
          <span class="personal-ai-chat__suggestion-arrow" aria-hidden="true">↗</span>
        </button>
        <button
          type="button"
          data-chat-suggestion="MCP Sidechat에서 내가 구현한 기능은 뭐야?"
        >
          <span class="personal-ai-chat__suggestion-number" aria-hidden="true">03</span>
          <span>MCP Sidechat에서 맡은 기능</span>
          <span class="personal-ai-chat__suggestion-arrow" aria-hidden="true">↗</span>
        </button>
      </div>
    </div>

    <div
      class="personal-ai-chat__messages"
      data-chat-messages
      role="log"
      aria-live="polite"
      aria-relevant="additions"
      aria-label="대화"
      tabindex="0"
    >
      <article class="personal-ai-chat__message personal-ai-chat__message--assistant">
        <p class="personal-ai-chat__message-label">답변</p>
        <p class="personal-ai-chat__message-text">
          경력과 프로젝트에서 맡은 일을 질문해 주세요.
        </p>
      </article>
    </div>

    <div class="personal-ai-chat__form" data-chat-form>
      <label for="personal-ai-chat-question">질문</label>
      <textarea
        id="personal-ai-chat-question"
        data-chat-input
        name="question"
        rows="2"
        maxlength="1200"
        placeholder="예: MCP Sidechat에서 내가 맡은 기능은?"
        required
      ></textarea>
      <div class="personal-ai-chat__form-footer">
        <span class="personal-ai-chat__hint">최대 1,200자 · ⌘/Ctrl + Enter로 전송</span>
        <div class="personal-ai-chat__actions">
          <button type="button" data-chat-stop hidden>중지</button>
          <button type="button" data-chat-send>질문 보내기</button>
        </div>
      </div>
      <p class="personal-ai-chat__status" data-chat-status role="status" aria-live="polite"></p>
    </div>
  </div>

  <noscript>
    <p class="personal-ai-chat__error">채팅 기능을 사용하려면 JavaScript를 켜 주세요.</p>
  </noscript>
</section>
