export const OPENAI_EMBEDDING_MODEL = "text-embedding-3-small";
// OpenAI documents 1536 as the model's default. Keep this configurable for
// tests and future store choices; re-evaluate it before adding persistence.
export const DEFAULT_EMBEDDING_DIMENSIONS = 1536;

export interface EmbeddingProvider {
  readonly name: string;
  embed(inputs: string[], signal?: AbortSignal): Promise<number[][]>;
}

interface OpenAiEmbeddingProviderOptions {
  apiKey?: string;
  dimensions?: number;
  fetchImplementation?: typeof fetch;
}

interface EmbeddingResponseItem {
  object?: unknown;
  index?: unknown;
  embedding?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export class OpenAiEmbeddingProvider implements EmbeddingProvider {
  readonly name = "openai-text-embedding-3-small";
  private readonly apiKey: string | undefined;
  private readonly dimensions: number;
  private readonly fetchImplementation: typeof fetch;

  constructor(options: OpenAiEmbeddingProviderOptions = {}) {
    this.apiKey = options.apiKey ?? process.env.OPENAI_API_KEY;
    this.dimensions = options.dimensions ?? DEFAULT_EMBEDDING_DIMENSIONS;
    this.fetchImplementation = options.fetchImplementation ?? fetch;
  }

  async embed(inputs: string[], requestSignal?: AbortSignal): Promise<number[][]> {
    if (
      !Array.isArray(inputs) || inputs.length === 0 ||
      inputs.some((input) => typeof input !== "string" || !input.trim())
    ) {
      throw new Error("Embedding inputs must be a non-empty array of non-empty strings.");
    }
    if (!this.apiKey?.trim()) {
      throw new Error("OPENAI_API_KEY is required for semantic retrieval.");
    }
    if (!Number.isInteger(this.dimensions) || this.dimensions < 1) {
      throw new Error("Embedding dimensions must be a positive integer.");
    }

    const controller = new AbortController();
    const abortFromRequest = () => controller.abort(requestSignal?.reason);
    if (requestSignal?.aborted) abortFromRequest();
    else requestSignal?.addEventListener("abort", abortFromRequest, { once: true });
    const timeout = setTimeout(() => controller.abort(), 20_000);

    try {
      const response = await this.fetchImplementation("https://api.openai.com/v1/embeddings", {
        method: "POST",
        headers: {
          authorization: "Bearer " + this.apiKey,
          "content-type": "application/json"
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: OPENAI_EMBEDDING_MODEL,
          input: inputs,
          dimensions: this.dimensions,
          encoding_format: "float"
        })
      });
      if (!response.ok) {
        throw new Error("OpenAI embeddings API returned status " + response.status);
      }

      const payload = await response.json() as unknown;
      return this.validateResponse(payload, inputs.length);
    } finally {
      clearTimeout(timeout);
      requestSignal?.removeEventListener("abort", abortFromRequest);
    }
  }

  private validateResponse(payload: unknown, expectedCount: number): number[][] {
    if (!isRecord(payload) || payload.object !== "list" || !Array.isArray(payload.data) || payload.data.length !== expectedCount) {
      throw new Error("OpenAI embeddings API returned an unexpected response shape.");
    }

    return payload.data.map((rawItem, index) => {
      if (!isRecord(rawItem)) {
        throw new Error("OpenAI embeddings API returned an invalid embedding item.");
      }
      const item = rawItem as EmbeddingResponseItem;
      if (item.object !== "embedding" || item.index !== index || !Array.isArray(item.embedding)) {
        throw new Error("OpenAI embeddings API returned an invalid embedding item.");
      }
      if (
        item.embedding.length !== this.dimensions ||
        item.embedding.some((value) => typeof value !== "number" || !Number.isFinite(value))
      ) {
        throw new Error("OpenAI embeddings API returned a vector with invalid dimensions or values.");
      }
      return item.embedding as number[];
    });
  }
}
