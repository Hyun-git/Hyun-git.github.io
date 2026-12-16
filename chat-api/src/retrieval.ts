import { EmbeddingProvider } from "./embeddings";
import {
  KnowledgeDocument,
  mentionsCareerPage,
  mentionsProject,
  PUBLIC_KNOWLEDGE,
  searchKnowledgeWithScores
} from "./knowledge";
import { SemanticKnowledgeStore } from "./postgres-knowledge";

export const KNOWLEDGE_RETRIEVER = Symbol("KNOWLEDGE_RETRIEVER");

// Provisional until evaluated against a larger, labeled question set.
export const KEYWORD_STRONG_SCORE = 4;
export const SEMANTIC_MIN_COSINE_SIMILARITY = 0.35;
const CORPUS_EMBEDDING_TIMEOUT_MS = 20_000;
const PORTFOLIO_OVERVIEW_SCOPE =
  /(?:\bportfolio\b|포트폴리오|주요\s*프로젝트|대표\s*프로젝트|전체\s*프로젝트|프로젝트\s*(?:목록|전체|모두)|주요\s*경력|경력\s*요약|주요\s*업무)/iu;
const PORTFOLIO_OVERVIEW_INTENT =
  /(?:보여\s*(?:줘|주세요|줄래|주실래|줄\s*수\s*있)|알려\s*(?:줘|주세요|줄래|주실래|줄\s*수\s*있)|소개해\s*(?:줘|주세요|줄래|주실래)|정리해\s*(?:줘|주세요|줄래|주실래)|요약해\s*(?:줘|주세요|줄래|주실래)|나열해\s*(?:줘|주세요|줄래|주실래)|뭐(?:야|예요|인가요?|가\s*(?:있|있는가))|무엇(?:이야|인가요?|이\s*(?:있|있는가))|궁금해|show\s+me|tell\s+me|summari[sz]e)/iu;

export interface RetrievalOptions {
  contextText?: string;
  allowSemantic?: boolean;
  signal?: AbortSignal;
}

export interface KnowledgeRetriever {
  retrieve(question: string, options?: RetrievalOptions): Promise<KnowledgeDocument[]>;
}

function documentEmbeddingText(document: KnowledgeDocument): string {
  return [
    document.title,
    document.summary,
    document.content,
    document.individualContribution ?? "",
    document.keywords.join(" ")
  ].filter(Boolean).join("\n");
}

function assertVector(value: unknown, dimension?: number): number[] {
  if (
    !Array.isArray(value) || value.length === 0 ||
    (dimension !== undefined && value.length !== dimension) ||
    value.some((item) => typeof item !== "number" || !Number.isFinite(item))
  ) {
    throw new Error("Embedding provider returned an invalid vector.");
  }
  return value as number[];
}

function cosineSimilarity(left: number[], right: number[]): number {
  if (left.length !== right.length) throw new Error("Embedding vectors have different dimensions.");
  let dot = 0;
  let leftMagnitude = 0;
  let rightMagnitude = 0;
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index] * right[index];
    leftMagnitude += left[index] ** 2;
    rightMagnitude += right[index] ** 2;
  }
  if (leftMagnitude === 0 || rightMagnitude === 0) return 0;
  return dot / Math.sqrt(leftMagnitude * rightMagnitude);
}

function waitForSharedPromise<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(signal.reason ?? new Error("Request aborted."));

  return new Promise((resolve, reject) => {
    const cleanup = () => signal.removeEventListener("abort", abort);
    const abort = () => {
      cleanup();
      reject(signal.reason ?? new Error("Request aborted."));
    };
    signal.addEventListener("abort", abort, { once: true });
    promise.then(
      (value) => {
        cleanup();
        resolve(value);
      },
      (error: unknown) => {
        cleanup();
        reject(error);
      }
    );
  });
}

export class HybridKnowledgeRetriever implements KnowledgeRetriever {
  private corpusVectors: Promise<number[][]> | undefined;

  constructor(
    private readonly embeddings?: EmbeddingProvider,
    private readonly keywordStrongScore = KEYWORD_STRONG_SCORE,
    private readonly semanticMinSimilarity = SEMANTIC_MIN_COSINE_SIMILARITY,
    private readonly semanticStore?: SemanticKnowledgeStore
  ) {}

  async retrieve(question: string, options: RetrievalOptions = {}): Promise<KnowledgeDocument[]> {
    const keywordQuery = options.contextText ? options.contextText + " " + question : question;
    const matches = searchKnowledgeWithScores(keywordQuery, PUBLIC_KNOWLEDGE);
    const namedProjects = PUBLIC_KNOWLEDGE.filter((document) => mentionsProject(keywordQuery, document.id));
    const namedProjectsInQuestion = PUBLIC_KNOWLEDGE.filter((document) => mentionsProject(question, document.id));
    const isPortfolioOverview = PORTFOLIO_OVERVIEW_SCOPE.test(question) &&
      PORTFOLIO_OVERVIEW_INTENT.test(question);
    if (isPortfolioOverview && namedProjectsInQuestion.length === 0) {
      return PUBLIC_KNOWLEDGE;
    }
    const strongEvidence = matches
      .filter(({ document, score }) => score >= this.keywordStrongScore ||
        namedProjects.includes(document) || (document.id === "resume" && mentionsCareerPage(keywordQuery)))
      .map(({ document }) => document);
    for (const document of PUBLIC_KNOWLEDGE) {
      // A project may have a personal entry under another name (e.g. Sidechat / 사이드챗).
      if (document.individualContribution && !strongEvidence.includes(document) &&
          namedProjects.some((project) => mentionsProject(document.content, project.id))) {
        strongEvidence.push(document);
      }
    }
    if (strongEvidence.length) return strongEvidence;
    if (!this.embeddings || options.allowSemantic === false) return [];

    try {
      const queryVectors = await this.embeddings.embed([question], options.signal);
      if (queryVectors.length !== 1) throw new Error("Embedding provider returned the wrong number of query vectors.");
      const [queryVector] = queryVectors;
      const validatedQuery = assertVector(queryVector);
      options.signal?.throwIfAborted();

      if (this.semanticStore) {
        const ids = await this.semanticStore.searchSimilar(
          validatedQuery,
          this.semanticMinSimilarity,
          3
        );
        const documentsById = new Map(PUBLIC_KNOWLEDGE.map((document) => [document.id, document]));
        const seen = new Set<string>();
        return ids.flatMap((id) => {
          const document = documentsById.get(id);
          if (!document || seen.has(id)) return [];
          seen.add(id);
          return [document];
        });
      }

      const corpusVectors = await waitForSharedPromise(this.getCorpusVectors(), options.signal);
      if (corpusVectors.length !== PUBLIC_KNOWLEDGE.length) {
        throw new Error("Embedding provider returned the wrong number of corpus vectors.");
      }

      const ranked = corpusVectors
        .map((vector, index) => ({
          document: PUBLIC_KNOWLEDGE[index],
          similarity: cosineSimilarity(validatedQuery, assertVector(vector, validatedQuery.length))
        }))
        .filter(({ similarity }) => similarity >= this.semanticMinSimilarity)
        .sort((left, right) => right.similarity - left.similarity)
        .slice(0, 3);
      return ranked.map(({ document }) => document);
    } catch (error) {
      if (options.signal?.aborted) throw error;
      // Weak lexical matches are not evidence when semantic fallback fails.
      return [];
    }
  }

  private getCorpusVectors(): Promise<number[][]> {
    if (!this.corpusVectors) {
      const controller = new AbortController();
      const timeout = setTimeout(
        () => controller.abort(new Error("Corpus embedding request timed out.")),
        CORPUS_EMBEDDING_TIMEOUT_MS
      );
      const embedded = this.embeddings!.embed(PUBLIC_KNOWLEDGE.map(documentEmbeddingText), controller.signal);
      const pending = waitForSharedPromise(embedded, controller.signal)
        .then((vectors) => {
          if (vectors.length !== PUBLIC_KNOWLEDGE.length) {
            throw new Error("Embedding provider returned the wrong number of corpus vectors.");
          }
          const dimension = vectors[0]?.length;
          return vectors.map((vector) => assertVector(vector, dimension));
        })
        .finally(() => clearTimeout(timeout));
      this.corpusVectors = pending;
      void pending.catch(() => {
        if (this.corpusVectors === pending) this.corpusVectors = undefined;
      });
    }
    return this.corpusVectors;
  }
}
