import { Module } from "@nestjs/common";
import { ChatController } from "./chat.controller";
import { ChatService } from "./chat.service";
import { HealthController } from "./health.controller";
import {
  ANSWER_PROVIDER,
  MockAnswerProvider,
  OpenAiAnswerProvider
} from "./providers";
import { InMemoryRateLimiter } from "./rate-limiter";
import { OpenAiEmbeddingProvider } from "./embeddings";
import { HybridKnowledgeRetriever, KNOWLEDGE_RETRIEVER } from "./retrieval";
import {
  createPgPool,
  DATABASE_POOL,
  KnowledgeSqlPool,
  POSTGRES_KNOWLEDGE_STORE,
  PostgresKnowledgeStore
} from "./postgres-knowledge";

export function createAnswerProvider(env: NodeJS.ProcessEnv) {
  const hasKey = Boolean(env.OPENAI_API_KEY?.trim());
  const provider = (env.CHAT_PROVIDER ?? (hasKey ? "openai" : "mock")).toLowerCase();
  const publicProductionChat = env.NODE_ENV === "production" && env.PUBLIC_CHAT_ENABLED?.toLocaleLowerCase() === "true";
  if (provider !== "mock" && provider !== "openai") {
    throw new Error("CHAT_PROVIDER must be mock or openai.");
  }
  if (provider === "openai" && hasKey) return new OpenAiAnswerProvider();
  if (publicProductionChat) {
    if (!hasKey) throw new Error("OPENAI_API_KEY is required when public chat is enabled in production.");
    throw new Error("Set CHAT_PROVIDER=openai before enabling public chat in production.");
  }
  return new MockAnswerProvider();
}

@Module({
  controllers: [ChatController, HealthController],
  providers: [
    ChatService,
    InMemoryRateLimiter,
    {
      provide: ANSWER_PROVIDER,
      useFactory: () => createAnswerProvider(process.env)
    },
    {
      provide: DATABASE_POOL,
      useFactory: () => {
        const semanticFallback = (process.env.CHAT_SEMANTIC_FALLBACK ?? "false").toLocaleLowerCase();
        return semanticFallback === "true" ? createPgPool() ?? null : null;
      }
    },
    {
      provide: POSTGRES_KNOWLEDGE_STORE,
      useFactory: (pool: KnowledgeSqlPool | null) => pool ? new PostgresKnowledgeStore(pool) : null,
      inject: [DATABASE_POOL]
    },
    {
      provide: KNOWLEDGE_RETRIEVER,
      useFactory: (store: PostgresKnowledgeStore | null) => {
        const semanticFallback = (process.env.CHAT_SEMANTIC_FALLBACK ?? "false").toLocaleLowerCase();
        if (semanticFallback !== "true") return new HybridKnowledgeRetriever();
        if (!process.env.OPENAI_API_KEY) {
          throw new Error("OPENAI_API_KEY is required when CHAT_SEMANTIC_FALLBACK=true.");
        }
        return new HybridKnowledgeRetriever(
          new OpenAiEmbeddingProvider(),
          undefined,
          undefined,
          store ?? undefined
        );
      },
      inject: [POSTGRES_KNOWLEDGE_STORE]
    }
  ]
})
export class AppModule {}
