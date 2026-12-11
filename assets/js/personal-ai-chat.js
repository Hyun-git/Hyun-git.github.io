(function () {
  "use strict";

  const root = document.querySelector("[data-personal-ai-chat]");
  if (!root) return;

  const controls = root.querySelector("[data-chat-form]");
  const input = root.querySelector("[data-chat-input]");
  const sendButton = root.querySelector("[data-chat-send]");
  const stopButton = root.querySelector("[data-chat-stop]");
  const messages = root.querySelector("[data-chat-messages]");
  const status = root.querySelector("[data-chat-status]");
  const suggestions = root.querySelectorAll("[data-chat-suggestion]");
  const maxQuestionLength = 1200;
  const maxHistoryMessages = 12;
  const publicBlogOrigin = "https://hyun-git.github.io";
  let history = [];
  let controller = null;
  let isBusy = false;

  function resolveApiBaseUrl() {
    const configured = (root.dataset.apiBaseUrl || "").trim();
    if (configured) return configured.replace(/\/+$/, "");

    const localHosts = new Set(["localhost", "127.0.0.1"]);
    if (localHosts.has(window.location.hostname)) {
      return "http://127.0.0.1:3001";
    }

    return "";
  }

  const apiBaseUrl = resolveApiBaseUrl();

  function setStatus(message, isError) {
    status.textContent = message;
    status.classList.toggle("personal-ai-chat__status--error", Boolean(isError));
  }

  function isGreetingQuestion(question) {
    return /^(?:안녕(?:하세요|하십니까)?|반가워(?:요)?|hello|hi|hey)[\s.!?~]*$/iu.test(question);
  }

  function updateControls() {
    sendButton.disabled = isBusy || !input.value.trim() || input.value.length > maxQuestionLength;
    input.disabled = isBusy;
    stopButton.hidden = !isBusy;
    root.setAttribute("aria-busy", String(isBusy));
  }

  function appendMessage(role, text, citations) {
    const article = document.createElement("article");
    article.className = "personal-ai-chat__message personal-ai-chat__message--" + role;

    const label = document.createElement("p");
    label.className = "personal-ai-chat__message-label";
    label.textContent = role === "user" ? "질문" : "답변";

    const body = document.createElement("p");
    body.className = "personal-ai-chat__message-text";
    body.textContent = text;

    article.append(label, body);

    if (Array.isArray(citations) && citations.length > 0) {
      const citationLabel = document.createElement("p");
      citationLabel.className = "personal-ai-chat__citations-label";
      citationLabel.textContent = "근거";

      const list = document.createElement("ul");
      list.className = "personal-ai-chat__citations";
      list.setAttribute("aria-label", "답변 근거");

      citations.forEach((citation) => {
        const safeCitation = validateCitation(citation);
        if (!safeCitation) return;

        const item = document.createElement("li");
        const link = document.createElement("a");
        link.href = safeCitation.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = safeCitation.locator
          ? safeCitation.title + " · " + safeCitation.locator
          : safeCitation.title;
        item.append(link);
        list.append(item);
      });

      if (list.childElementCount > 0) article.append(citationLabel, list);
    }

    messages.append(article);
    messages.scrollTop = messages.scrollHeight;
    return article;
  }

  function validateCitation(citation) {
    if (!citation || typeof citation !== "object") return null;
    if (typeof citation.title !== "string" || !citation.title.trim()) return null;
    if (typeof citation.url !== "string") return null;

    try {
      const url = new URL(citation.url);
      if (url.protocol !== "https:" || url.origin !== publicBlogOrigin) return null;

      return {
        title: citation.title.trim().slice(0, 160),
        locator: typeof citation.locator === "string" ? citation.locator.trim().slice(0, 180) : "",
        url: url.href,
      };
    } catch (_error) {
      return null;
    }
  }

  function addPendingMessage() {
    const article = document.createElement("article");
    article.className =
      "personal-ai-chat__message personal-ai-chat__message--assistant personal-ai-chat__message--pending";
    article.setAttribute("aria-label", "답변을 준비하고 있습니다");

    const label = document.createElement("p");
    label.className = "personal-ai-chat__message-label";
    label.textContent = "답변";

    const body = document.createElement("p");
    body.className = "personal-ai-chat__message-text";
    body.textContent = "자료를 확인하고 있어요…";

    article.append(label, body);
    messages.append(article);
    messages.scrollTop = messages.scrollHeight;
    return article;
  }

  async function sendQuestion(question) {
    const normalizedQuestion = question.trim();
    if (!normalizedQuestion || isBusy) return;
    if (normalizedQuestion.length > maxQuestionLength) {
      setStatus("질문은 1,200자 이내로 입력해 주세요.", true);
      return;
    }
    if (isGreetingQuestion(normalizedQuestion)) {
      appendMessage("user", normalizedQuestion);
      appendMessage(
        "assistant",
        "안녕하세요. 경력이나 프로젝트에서 궁금한 내용을 물어보세요."
      );
      input.value = "";
      setStatus("경력이나 프로젝트 내용을 질문해 주세요.");
      updateControls();
      input.focus();
      return;
    }
    if (!apiBaseUrl) {
      setStatus("채팅 서버가 아직 연결되지 않았습니다.", true);
      return;
    }

    isBusy = true;
    controller = new AbortController();
    appendMessage("user", normalizedQuestion);
    const pending = addPendingMessage();
    setStatus("답변을 기다리고 있어요.");
    updateControls();

    try {
      const response = await fetch(apiBaseUrl + "/api/v1/public/chat", {
        method: "POST",
        mode: "cors",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: normalizedQuestion,
          history: history.slice(-maxHistoryMessages),
        }),
        signal: controller.signal,
      });

      let payload;
      try {
        payload = await response.json();
      } catch (_error) {
        throw new Error("서버 응답을 읽지 못했습니다.");
      }

      if (!response.ok) {
        if (response.status === 429) throw new Error("요청이 잠시 많습니다. 잠시 후 다시 시도해 주세요.");
        if (response.status === 503) throw new Error("채팅 서버가 잠시 응답할 수 없습니다.");
        throw new Error("답변을 가져오지 못했습니다. 질문을 다시 보내 주세요.");
      }

      if (
        !payload ||
        typeof payload.answer !== "string" ||
        typeof payload.supported !== "boolean" ||
        !Array.isArray(payload.citations)
      ) {
        throw new Error("서버 응답 형식이 올바르지 않습니다.");
      }

      const citations = payload.citations.map(validateCitation).filter(Boolean);
      let answer = payload.answer.trim();
      let supported = payload.supported;

      if (supported && citations.length === 0) {
        answer = "답변에 연결할 수 있는 공개 근거를 확인하지 못했습니다.";
        supported = false;
      }
      if (!answer) {
        answer = "공개된 자료에서 확인할 근거를 찾지 못했습니다.";
        supported = false;
      }

      pending.remove();
      appendMessage("assistant", answer, supported ? citations : []);
      history.push(
        { role: "user", content: normalizedQuestion },
        { role: "assistant", content: answer },
      );
      history = history.slice(-maxHistoryMessages);
      input.value = "";
      setStatus(supported ? "공개 자료의 근거를 표시했습니다." : "자료에서 확인할 근거가 부족합니다.");
    } catch (error) {
      pending.remove();
      if (error.name === "AbortError") {
        setStatus("요청을 중지했습니다.");
      } else {
        appendMessage("assistant", error.message || "오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
        setStatus("질문은 입력창에 남아 있습니다. 다시 보내서 시도할 수 있어요.", true);
      }
    } finally {
      isBusy = false;
      controller = null;
      updateControls();
      input.focus();
    }
  }

  sendButton.addEventListener("click", () => {
    sendQuestion(input.value);
  });

  input.addEventListener("input", updateControls);
  input.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      sendQuestion(input.value);
    }
  });

  stopButton.addEventListener("click", () => {
    if (controller) controller.abort();
  });

  suggestions.forEach((button) => {
    button.addEventListener("click", () => {
      if (isBusy) return;
      input.value = button.dataset.chatSuggestion || "";
      updateControls();
      sendQuestion(input.value);
    });
  });

  if (!apiBaseUrl) {
    setStatus("채팅 서버 연결 전입니다. 로컬 개발 안내를 참고해 주세요.", true);
    controls.querySelectorAll("textarea, button").forEach((control) => {
      control.disabled = true;
    });
    suggestions.forEach((button) => {
      button.disabled = true;
    });
    return;
  }

  updateControls();
})();
