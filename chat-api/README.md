# 블로그 AI 채팅 API

NestJS 기반의 읽기 전용 public chat API입니다. 승인된 공개 자료만 검색하며 DB나 대화 저장은 사용하지 않습니다.

## 로컬 실행

Node.js 20.11 이상이 필요합니다.

터미널 1에서 API를 시작합니다. OPENAI_API_KEY가 없으면 deterministic mock, 있으면 OpenAI provider를 사용합니다.

~~~~sh
cd chat-api
npm install
npm run start:dev
~~~~

API는 http://127.0.0.1:3001 에서 실행됩니다.

터미널 2에서 블로그 저장소 루트에서 Jekyll을 시작합니다.

~~~~sh
bundle install
bundle exec jekyll serve --host 127.0.0.1
~~~~

Jekyll 의존성이 이미 설치되어 있으면 `bundle install` 단계는 생략할 수 있습니다.

브라우저에서 http://127.0.0.1:4000/chat 을 열고 MCP Sidechat 또는 Farmeme에 대해 물어봅니다. 자료에 없는 질문은 근거를 찾지 못했다고 답해야 합니다.

## 로컬 OpenAI 설정

`chat-api/.env.example`을 복사해 `chat-api/.env`를 만들고 `OPENAI_API_KEY`에 key를 입력합니다. `.env`는 Git에서 제외되며, API 시작 스크립트가 이 파일을 읽습니다. OpenAI key가 있으면 OpenAI provider를 사용하고, key가 없으면 mock provider로 동작합니다. `CHAT_PROVIDER`를 지정하면 provider를 직접 선택할 수 있습니다.

~~~~sh
cd chat-api
cp .env.example .env
npm run start:dev
~~~~

기본 모델은 저가형 `gpt-6-luna`입니다. 필요하면 `.env`의 `OPENAI_MODEL`에서 바꿀 수 있습니다. API key는 블로그 JavaScript에 넣지 않습니다. OpenAI adapter는 응답 저장을 끄고, 공개 자료만 전달하며, web search나 tool call을 사용하지 않습니다.

## Routes

- GET /health
- POST /api/v1/public/chat

Request:

~~~~json
{
  "question": "Farmeme에서 이미지 처리에 어떤 기술을 사용했어?",
  "history": []
}
~~~~

Response:

~~~~json
{
  "answer": "…",
  "citations": [
    {
      "id": "farmeme",
      "title": "Farmeme",
      "url": "https://hyun-git.github.io/projects/farmeme",
      "locator": "Project Overview · Key Technical Points · Technical Challenges"
    }
  ],
  "supported": true
}
~~~~

## Configuration

| Variable | Default | Description |
|---|---|---|
| PORT | 3001 | Listen port; Railway provides this in production |
| CHAT_PROVIDER | openai when OPENAI_API_KEY is set, otherwise mock | mock or openai; explicit value overrides automatic selection |
| OPENAI_API_KEY | unset | Required for OpenAI provider |
| OPENAI_MODEL | gpt-6-luna | Model ID used by OpenAI provider |
| CHAT_ALLOWED_ORIGINS | localhost origins in development; blog origin in production | Exact comma-separated Origin allowlist |
| PUBLIC_CHAT_ENABLED | on locally, off in production | Kill switch; set true in Railway to enable |
| CHAT_RATE_LIMIT_WINDOW_MS | 600000 | In-memory limit window |
| CHAT_RATE_LIMIT_MAX | 10 | Requests allowed per client per window |

Browser CORS uses only CHAT_ALLOWED_ORIGINS. Requests without an Origin are still subject to rate limits and the kill switch.

## Checks

~~~~sh
npm test
npm run build
~~~~
