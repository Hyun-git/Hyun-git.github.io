import { Module } from "@nestjs/common";
import { AdminAuthGuard } from "./admin-auth.guard";
import { AdminController, AdminHealthController } from "./admin.controller";
import { AdminKnowledgeService } from "./admin-knowledge.service";
import { OpenAiEmbeddingProvider } from "./embeddings";
import {
  createPgPool,
  DATABASE_POOL,
  KnowledgeSqlPool,
  POSTGRES_KNOWLEDGE_STORE,
  PostgresKnowledgeStore
} from "./postgres-knowledge";

@Module({
  controllers: [AdminHealthController, AdminController],
  providers: [
    AdminAuthGuard,
    {
      provide: DATABASE_POOL,
      useFactory: () => createPgPool() ?? null
    },
    {
      provide: POSTGRES_KNOWLEDGE_STORE,
      useFactory: (pool: KnowledgeSqlPool | null) => pool ? new PostgresKnowledgeStore(pool) : null,
      inject: [DATABASE_POOL]
    },
    {
      provide: AdminKnowledgeService,
      useFactory: (store: PostgresKnowledgeStore | null) => new AdminKnowledgeService(
        store,
        new OpenAiEmbeddingProvider(),
        Boolean(process.env.OPENAI_API_KEY?.trim())
      ),
      inject: [POSTGRES_KNOWLEDGE_STORE]
    }
  ]
})
export class AdminModule {}
