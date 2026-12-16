# 블로그 AI 채팅 API

NestJS 기반의 읽기 전용 public chat API입니다. 승인된 공개 자료만 검색하며 질문과 대화 기록은 저장하지 않습니다. 선택적으로 pgvector를 사용해 공개 자료 임베딩을 보관할 수 있습니다.

## 로컬 실행

Node.js 20.11 이상이 필요합니다.

터미널 1에서 API를 시작합니다. `CHAT_PROVIDER`를 생략하면 `OPENAI_API_KEY`가 있을 때 OpenAI를, 키가 없거나 비어 있을 때 로컬 mock을 선택합니다.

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

브라우저에서 http://127.0.0.1:4000/chat 을 열고 MCP Sidechat, Farmeme 또는 공개 경력 페이지에 대해 물어봅니다. 자료에 없는 질문은 근거를 찾지 못했다고 답해야 합니다.

## 실제 OpenAI 모델 사용

실제 모델 호출을 사용하려면 OpenAI API key가 필요합니다. 기본 모델은 `gpt-6-luna`입니다. API key는 블로그 JavaScript에 넣지 않고, API 서버의 `chat-api/.env`에만 보관합니다. 이 파일은 Git에서 제외됩니다. 아래 명령은 블로그 저장소 루트에서 실행합니다.

~~~~sh
cd chat-api
cp .env.example .env
nano .env
~~~~

`.env`에서 `OPENAI_API_KEY=` 뒤에 본인의 키를 입력하고 `CHAT_PROVIDER=openai`로 둡니다. `OPENAI_MODEL`은 기본값을 사용하려면 `gpt-6-luna` 그대로 두면 됩니다. 저장한 뒤 같은 터미널에서 API를 시작합니다.

~~~~sh
npm run start:dev
~~~~

로컬에서 `CHAT_PROVIDER=mock`을 지정하면 키가 있어도 mock을 사용합니다. `CHAT_PROVIDER=openai`를 지정하고 키를 비워 두면 로컬에서는 mock으로 전환됩니다. 운영 환경에서 `PUBLIC_CHAT_ENABLED=true`로 공개 채팅을 켜려면 OpenAI 키가 필요합니다. 이때도 `CHAT_PROVIDER`는 생략할 수 있으며, 명시적으로 mock을 선택하면 시작 시 오류가 발생합니다. 셸에서 이미 설정한 환경 변수는 `.env` 값보다 우선합니다. OpenAI adapter는 응답 저장을 끄고, 검색된 공개 자료만 전달하며, web search나 tool call을 사용하지 않습니다.

### 선택적 의미 검색

기본 검색은 계속 공개 자료 키워드 검색을 먼저 사용합니다. 키워드 결과가 약할 때만 임베딩 기반 검색으로 보완하려면 `.env`에 `CHAT_SEMANTIC_FALLBACK=true`를 추가합니다. 이 설정에는 `OPENAI_API_KEY`가 필요하며, 질문과 `PUBLIC_KNOWLEDGE`의 이미 공개된 문서 텍스트만 OpenAI Embeddings API로 전달됩니다. 개인별 기여 질문은 임베딩으로 보내지 않고 기존 보호 규칙을 따릅니다. 로컬 파일, 초안, 채팅 기록을 임베딩 코퍼스로 읽지 않습니다.

모델은 `text-embedding-3-small`이며 벡터 차원은 1536입니다. `DATABASE_URL`이 비어 있으면 공개 corpus 임베딩을 프로세스 메모리에서 계산·캐시합니다. DB를 설정하면 아래 수동 reindex로 만든 벡터를 pgvector에서 검색합니다. cosine similarity 임계값 0.35는 초기값이므로 실제 질문 세트로 정밀도를 평가한 뒤 조정해야 합니다. 강한 키워드 근거가 있으면 임베딩 요청과 DB 조회를 생략합니다.

### pgvector와 관리자 API

데이터베이스를 쓰려면 `vector` 확장이 설치되어 활성화된 PostgreSQL을 준비하고 `.env`에 `DATABASE_URL`을 설정합니다. DB 사용자에게 `CREATE EXTENSION` 권한이 없으면 관리자가 미리 확장을 활성화해야 합니다. `DATABASE_SSL=true`는 DB 연결에 TLS가 필요한 경우에만 사용합니다. 마이그레이션은 자동 실행하지 않으며 운영자가 `npm run db:migrate`로 수동 실행합니다.

스키마를 최초 생성하거나 재확인할 때 다음 명령을 실행합니다. 이 명령은 `migrations/001_personal_chat_knowledge.sql`의 `IF NOT EXISTS` 마이그레이션만 실행합니다.

~~~~sh
npm run db:migrate
~~~~

관리 API는 공개 채팅 프로세스와 별도로 실행합니다. `.env`의 `ADMIN_API_TOKEN`에는 32자 이상의 임의 비밀값을 넣습니다. `ADMIN_PORT` 기본값은 3002입니다.

~~~~sh
npm run start:admin:dev
~~~~

관리 API는 `GET /health`와 `POST /api/v1/admin/knowledge/reindex`만 제공합니다. reindex 요청은 빈 본문만 받으며, 텍스트를 전달받지 않습니다. 서버 안의 `PUBLIC_KNOWLEDGE`에 등록된 공개 자료만 임베딩해 upsert합니다. 비공개 이력서 폴더, 초안, 채팅 기록은 읽지 않습니다. reindex는 공개 문서 텍스트를 OpenAI Embeddings API에 보내므로 API 키와 사용량이 필요합니다. DB 또는 키가 없으면 503으로 실패합니다.

아래 `curl`을 실행하는 터미널에도 `ADMIN_API_TOKEN`을 설정해야 합니다. 서버가 읽는 `.env` 값을 호출자 터미널에 자동으로 가져오지는 않습니다. 호출자 환경 변수에 `.env`의 같은 토큰을 export하거나 Authorization 헤더에 같은 값을 직접 넣습니다.

~~~~sh
curl -X POST http://127.0.0.1:3002/api/v1/admin/knowledge/reindex \
  -H "Authorization: Bearer $ADMIN_API_TOKEN" \\
  -H "Content-Type: application/json" \\
  --data '{}'
~~~~

upsert는 한 트랜잭션으로 처리하며 실패하면 전체 변경을 rollback합니다. `DATABASE_URL`이 설정된 공개 API는 키워드 결과가 약할 때 저장된 벡터를 조회합니다. 아직 색인되지 않았거나 DB 조회가 실패하면 의미 검색 결과를 근거로 사용하지 않고 기존 보류 응답을 유지합니다.

현재 공개 corpus는 문서 3개라 migration은 HNSW 인덱스를 만들지 않습니다. 데이터가 2,000개를 넘거나 예상 트래픽에서 exact cosine 조회 p95가 100ms를 넘으면, 먼저 실제 데이터로 HNSW recall·지연·메모리를 비교한 다음 인덱스를 별도 migration으로 검토합니다. 이 수치는 도입 검토 기준이며 성능 보장을 뜻하지 않습니다.

### Railway에 별도 서비스로 배포

기존 `mongo-cert` 서비스는 Cert Shell 운영 앱이므로 소스나 Root Directory를 바꾸지 않습니다. 새 배포는 다음 순서로 준비합니다. 첫 배포가 설정 누락 상태로 시작되지 않도록 소스 연결과 자동 배포를 마지막에 진행합니다.

1. Railway 프로젝트의 `production` 환경에 PostgreSQL을 추가하고 `vector` 확장이 사용 가능한지 확인합니다.
2. 공개 API와 관리자 API용 새 빈 앱 서비스를 각각 만듭니다. 두 서비스에 Root Directory `/chat-api`, 저장소 루트 기준 Watch Paths `chat-api/**`, Dockerfile, 시작 명령, healthcheck, 환경 변수를 먼저 지정합니다. 공개 API에만 Pre-deploy Command `node scripts/migrate.cjs`를 지정합니다.
3. 공개 API 서비스에 GitHub `Hyun-git/Hyun-git.github.io`를 연결해 첫 배포를 시작하고, migration 및 `/health` 성공을 확인합니다. 그런 다음 관리자 API 서비스에도 저장소를 연결해 배포하고 `/health`를 확인합니다.
4. 공개 API 도메인을 발급하고 블로그의 `ai_chat_api_base_url`을 설정해 블로그를 다시 배포합니다. 마지막으로 관리자 API 도메인을 발급하고 운영자 터미널에서 인증된 reindex 요청을 보냅니다.

새 앱 서비스의 Root Directory와 Watch Paths 설정은 [Railway 모노레포 Root Directory 안내](https://docs.railway.com/deployments/monorepo)를 참고합니다.

`chat-api/Dockerfile`을 빌더로 사용합니다. 이 Dockerfile은 Node 24에서 TypeScript 개발 의존성을 포함해 컴파일한 뒤 개발 의존성을 제거하고, 런타임 이미지에 `dist`, 운영 의존성, `scripts`, `migrations`만 복사합니다. Railway 설정은 새 서비스마다 대시보드에서 지정합니다. Config-as-Code는 deprecated 상태이며 새 서비스에서 사용할 수 없으므로 `railway.toml`이나 `railway.json`을 추가하지 않습니다. 기존 Config-as-Code 파일의 종료 시점과 대체 방안은 [Railway Config-as-Code 안내](https://docs.railway.com/config-as-code)를 확인합니다.

| 서비스 | Root Directory | Start Command | Healthcheck |
|---|---|---|---|
| 공개 API | `/chat-api` | `npm run start` | `/health` |
| 관리자 API | `/chat-api` | `npm run start:admin` | `/health` |

두 서비스 모두 같은 Dockerfile을 사용하고, Railway의 `PORT` 환경 변수를 받습니다. 관리자 서비스에서는 `ADMIN_PORT`를 설정하지 않아야 Railway가 제공한 `PORT`를 사용합니다. Railway의 Pre-deploy Command는 빌드 이후, 서비스 시작 전에 실행되며 실패하면 배포가 진행되지 않습니다. 따라서 첫 배포 전에 PostgreSQL과 `vector` 확장, 양쪽 서비스 변수, 시작/healthcheck 설정을 마쳐야 합니다. 마이그레이션 명령은 공개 API 서비스 한 곳에만 지정하고 두 서비스가 동시에 실행하지 않도록 합니다. [Pre-deploy Command 동작](https://docs.railway.com/deployments/pre-deploy-command)

Railway PostgreSQL은 pgvector의 `vector` 확장을 제공합니다. 데이터베이스 서비스에서 확장을 활성화한 뒤, 두 API 서비스의 `DATABASE_URL`에 PostgreSQL 서비스의 비공개 연결 변수를 참조합니다. 예를 들어 DB 서비스 이름이 `Postgres`이면 `DATABASE_URL=${{Postgres.DATABASE_URL}}`로 설정합니다. 공개 `DATABASE_PUBLIC_URL`은 사용하지 않습니다. 현재 migration은 `CREATE EXTENSION IF NOT EXISTS vector`와 `vector(1536)` 컬럼을 만들며, 임베딩 재색인은 관리 API의 인증된 요청으로 별도 실행합니다. [Railway PostgreSQL과 확장](https://docs.railway.com/databases/postgresql), [Railway 서비스 변수 참조](https://docs.railway.com/variables/reference)를 참고합니다.

공개 API 서비스에는 `OPENAI_API_KEY`, `PUBLIC_CHAT_ENABLED=true`, `CHAT_SEMANTIC_FALLBACK=true`, `DATABASE_URL=${{Postgres.DATABASE_URL}}`를 설정합니다. 관리자 API 서비스에는 `OPENAI_API_KEY`, `ADMIN_API_TOKEN`(32자 이상), 같은 `DATABASE_URL`을 설정합니다. `ADMIN_API_TOKEN`은 관리자 서비스에만 넣고 브라우저 코드에는 넣지 않습니다. GitHub push 자동 배포는 서비스별로 독립 실행되므로, 첫 배포 전에 PostgreSQL과 `vector` 확장 준비 및 모든 API 설정을 끝내고, 공개 API의 migration 성공을 확인한 다음 관리자 API를 확인합니다. [서비스 배포 순서 규칙](https://docs.railway.com/deployments/deployment-actions)

공개 API의 Railway 도메인이 생성되면 블로그 저장소 루트의 `_config.yml`에서 비어 있는 `ai_chat_api_base_url`을 다음처럼 설정합니다. 도메인만 실제 생성된 값으로 바꾸고, 블로그를 다시 빌드해 배포해야 `/chat`이 운영 API를 호출합니다.

~~~~yaml
ai_chat_api_base_url: "https://<public-api-domain>"
~~~~

관리 API에서 reindex를 호출하려면 운영자 컴퓨터의 `curl`이 접근할 수 있도록 관리자 서비스에도 Railway 공개 도메인을 생성합니다. 공개 도메인이 있어도 reindex 경로는 Bearer 토큰으로만 인증합니다. 토큰은 관리자 서비스 변수와 운영자 터미널에만 두고 브라우저, `_config.yml`, JavaScript에 넣지 않습니다. 데이터베이스 마이그레이션이 성공하고 관리자 서비스가 준비된 뒤 운영자 터미널에서 호출합니다.

~~~~sh
curl -X POST "https://<admin-api-domain>/api/v1/admin/knowledge/reindex" \
  -H "Authorization: Bearer $ADMIN_API_TOKEN" \
  -H "Content-Type: application/json" \
  --data '{}'
~~~~

요청 제한은 프로세스 메모리의 고정 윈도우(기본 10분에 10회)입니다. 따라서 처음에는 API를 1 replica로 운영해야 제한이 한 프로세스에서 일관됩니다. replica를 늘리면 각 프로세스가 별도 카운터를 가지므로 사용자별 총 허용량이 늘어날 수 있습니다. 다중 replica가 필요해지면 공유 DB나 Redis 기반 limiter로 바꾸고 나서 확장합니다.

비용은 정확한 월별 예상치를 여기서 단정하지 않습니다. 2026-12-16 대시보드 확인 당시 Usage 화면이 `Failed to fetch`로 실패해 현재 사용량을 읽지 못했습니다. Railway Hobby는 월 US$5의 최소 요금에 US$5의 사용량이 포함되며, 사용량이 이를 넘으면 초과분이 청구됩니다. 이는 이 API의 실제 예상 비용이 아닙니다. [Railway 요금 청구 안내](https://docs.railway.com/pricing/understanding-your-bill)에서 현재 청구 기준을 확인하세요.

이 배포 구성은 제안된 별도 서비스 설정을 설명하며, Railway에 서비스를 추가하거나 DB를 만들거나 배포했다는 뜻은 아닙니다.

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
| CHAT_PROVIDER | openai with a nonblank key, otherwise mock | Explicit values are mock and openai. Public chat in production requires OpenAI. |
| OPENAI_API_KEY | unset | Enables OpenAI when CHAT_PROVIDER is omitted. Required for public chat in production. |
| OPENAI_MODEL | gpt-6-luna | OpenAI Responses API model ID |
| CHAT_SEMANTIC_FALLBACK | false | Enable weak-keyword fallback using `text-embedding-3-small`; requires OPENAI_API_KEY |
| DATABASE_URL | unset | Optional PostgreSQL connection string. With semantic fallback enabled, pgvector is used when configured; otherwise vectors stay in memory. |
| DATABASE_SSL | false | Enable certificate-verified TLS for PostgreSQL connections. |
| CHAT_ALLOWED_ORIGINS | localhost origins in development; blog origin in production | Exact comma-separated Origin allowlist |
| PUBLIC_CHAT_ENABLED | on locally, off in production | Kill switch; set true in Railway to enable |
| CHAT_RATE_LIMIT_WINDOW_MS | 600000 | In-memory limit window |
| CHAT_RATE_LIMIT_MAX | 10 | Requests allowed per client per window |
| ADMIN_API_TOKEN | unset | Required by the separate admin process; must contain at least 32 characters. |
| ADMIN_PORT | 3002 | Local admin listener; Railway's `PORT` is used if `ADMIN_PORT` is unset. |

Browser CORS uses only CHAT_ALLOWED_ORIGINS. Requests without an Origin are still subject to rate limits and the kill switch.

## Checks

~~~~sh
npm test
npm run build
~~~~
