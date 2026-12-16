import { Pool } from "pg";
import { OnApplicationShutdown } from "@nestjs/common";
import { KnowledgeDocument } from "./knowledge";
import { OPENAI_EMBEDDING_MODEL } from "./embeddings";

export const DATABASE_POOL = Symbol("DATABASE_POOL");
export const POSTGRES_KNOWLEDGE_STORE = Symbol("POSTGRES_KNOWLEDGE_STORE");

export interface KnowledgeSqlClient {
  query(
    text: string,
    values?: unknown[]
  ): Promise<{ rows: Array<Record<string, unknown>> }>;
  release(): void;
}

export interface KnowledgeSqlPool {
  query(
    text: string,
    values?: unknown[]
  ): Promise<{ rows: Array<Record<string, unknown>> }>;
  connect(): Promise<KnowledgeSqlClient>;
  end(): Promise<void>;
}

export interface SemanticKnowledgeStore {
  searchSimilar(vector: number[], minSimilarity: number, limit: number): Promise<string[]>;
}

export interface PublicKnowledgeWriter {
  upsertPublicDocuments(
    documents: KnowledgeDocument[],
    vectors: number[][],
    embeddingModel: string
  ): Promise<void>;
}

const EMBEDDING_DIMENSIONS = 1536;

export function createPgPool(env: NodeJS.ProcessEnv = process.env): Pool | undefined {
  const connectionString = env.DATABASE_URL?.trim();
  if (!connectionString) return undefined;

  const databaseSsl = (env.DATABASE_SSL ?? "false").toLocaleLowerCase();
  if (databaseSsl !== "true" && databaseSsl !== "false") {
    throw new Error("DATABASE_SSL must be true or false.");
  }

  return new Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 10_000,
    ssl: databaseSsl === "true" ? { rejectUnauthorized: true } : undefined
  });
}

export function toVectorLiteral(vector: number[]): string {
  if (
    vector.length !== EMBEDDING_DIMENSIONS ||
    vector.some((value) => typeof value !== "number" || !Number.isFinite(value))
  ) {
    throw new Error(`Embedding vector must contain ${EMBEDDING_DIMENSIONS} finite numbers.`);
  }
  return `[${vector.join(",")}]`;
}

export function documentEmbeddingText(document: KnowledgeDocument): string {
  return [
    document.title,
    document.summary,
    document.content,
    document.individualContribution ?? "",
    document.keywords.join(" ")
  ].filter(Boolean).join("\n");
}

export class PostgresKnowledgeStore
  implements SemanticKnowledgeStore, PublicKnowledgeWriter, OnApplicationShutdown {
  constructor(private readonly pool: KnowledgeSqlPool) {}

  async upsertPublicDocuments(
    documents: KnowledgeDocument[],
    vectors: number[][],
    embeddingModel: string
  ): Promise<void> {
    if (documents.length !== vectors.length) {
      throw new Error("The number of documents and embedding vectors must match.");
    }
    if (!embeddingModel.trim()) throw new Error("Embedding model is required.");

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      for (let index = 0; index < documents.length; index += 1) {
        const document = documents[index];
        await client.query(
          `INSERT INTO personal_chat_knowledge (
            id, title, url, locator, summary, content, individual_contribution,
            keywords, embedding, embedding_model, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::vector, $10, now())
          ON CONFLICT (id) DO UPDATE SET
            title = EXCLUDED.title,
            url = EXCLUDED.url,
            locator = EXCLUDED.locator,
            summary = EXCLUDED.summary,
            content = EXCLUDED.content,
            individual_contribution = EXCLUDED.individual_contribution,
            keywords = EXCLUDED.keywords,
            embedding = EXCLUDED.embedding,
            embedding_model = EXCLUDED.embedding_model,
            updated_at = now()`,
          [
            document.id,
            document.title,
            document.url,
            document.locator,
            document.summary,
            document.content,
            document.individualContribution,
            document.keywords,
            toVectorLiteral(vectors[index]),
            embeddingModel
          ]
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // Preserve the original database failure if rollback also fails.
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async searchSimilar(vector: number[], minSimilarity: number, limit: number): Promise<string[]> {
    if (!Number.isFinite(minSimilarity) || minSimilarity < 0 || minSimilarity > 1) {
      throw new Error("Minimum similarity must be between zero and one.");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 10) {
      throw new Error("Knowledge search limit must be between one and ten.");
    }

    const result = await this.pool.query(
      `SELECT id
       FROM personal_chat_knowledge
       WHERE embedding_model = $2
         AND 1 - (embedding <=> $1::vector) >= $3
       ORDER BY embedding <=> $1::vector
       LIMIT $4`,
      [toVectorLiteral(vector), OPENAI_EMBEDDING_MODEL, minSimilarity, limit]
    );
    return result.rows
      .map((row) => row.id)
      .filter((id): id is string => typeof id === "string");
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
