import { BadRequestException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import {
  OPENAI_EMBEDDING_MODEL,
  EmbeddingProvider
} from "./embeddings";
import { PUBLIC_KNOWLEDGE } from "./knowledge";
import { PublicKnowledgeWriter } from "./postgres-knowledge";

@Injectable()
export class AdminKnowledgeService {
  constructor(
    private readonly store: PublicKnowledgeWriter | null,
    private readonly embeddings: EmbeddingProvider,
    private readonly hasOpenAiKey: boolean
  ) {}

  async reindexPublicKnowledge(): Promise<{ indexedDocuments: number; embeddingModel: string }> {
    if (!this.store) {
      throw new ServiceUnavailableException("DATABASE_URL is required for knowledge reindexing.");
    }
    if (!this.hasOpenAiKey) {
      throw new ServiceUnavailableException("OPENAI_API_KEY is required for knowledge reindexing.");
    }

    const documents = PUBLIC_KNOWLEDGE;
    const inputs = documents.map((document) => [
      document.title,
      document.summary,
      document.content,
      document.individualContribution ?? "",
      document.keywords.join(" ")
    ].filter(Boolean).join("\n"));
    const vectors = await this.embeddings.embed(inputs);
    if (vectors.length !== documents.length) {
      throw new ServiceUnavailableException("Embedding provider returned an unexpected result count.");
    }

    await this.store.upsertPublicDocuments(documents, vectors, OPENAI_EMBEDDING_MODEL);
    return { indexedDocuments: documents.length, embeddingModel: OPENAI_EMBEDDING_MODEL };
  }
}

export function assertEmptyReindexBody(body: unknown): void {
  if (body === undefined || body === null) return;
  if (
    typeof body === "object" && !Array.isArray(body) &&
    Object.keys(body as Record<string, unknown>).length === 0
  ) {
    return;
  }
  throw new BadRequestException("This endpoint reindexes bundled public knowledge and accepts no documents.");
}
