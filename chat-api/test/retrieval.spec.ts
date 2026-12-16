import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EmbeddingProvider } from "../src/embeddings";
import { PUBLIC_KNOWLEDGE } from "../src/knowledge";
import { SemanticKnowledgeStore } from "../src/postgres-knowledge";
import { HybridKnowledgeRetriever } from "../src/retrieval";

class DeterministicEmbeddingProvider implements EmbeddingProvider {
  readonly name = "deterministic-test";
  calls = 0;
  corpusInputs: string[] = [];

  async embed(inputs: string[]): Promise<number[][]> {
    this.calls += 1;
    if (inputs.length === 1) return [[1, 0]];
    this.corpusInputs = inputs;
    return inputs.map((text) => text.startsWith("MCP Sidechat") ? [0.99, 0.1] : [0, 1]);
  }
}

describe("hybrid public knowledge retrieval", () => {
  it("keeps strong keyword results first and avoids unnecessary embeddings", async () => {
    const embeddings = new DeterministicEmbeddingProvider();
    const retriever = new HybridKnowledgeRetriever(embeddings);

    const result = await retriever.retrieve("MCP Sidechat에서 비용 예측은 어떤 기능이었나요?");

    assert.equal(result[0]?.id, "mcp-sidechat");
    assert.equal(embeddings.calls, 0);
  });

  it("returns the curated portfolio for broad project overviews without widening named project queries", async () => {
    const retriever = new HybridKnowledgeRetriever();

    const portfolio = await retriever.retrieve("내 주요 프로젝트 보여줘", { allowSemantic: false });
    assert.deepEqual(portfolio.map(({ id }) => id), PUBLIC_KNOWLEDGE.map(({ id }) => id));

    const followUpPortfolio = await retriever.retrieve("그럼 전체 프로젝트 보여줘", {
      contextText: "MCP Sidechat에서 비용 예측은 어떤 기능이었나요?",
      allowSemantic: false
    });
    assert.deepEqual(followUpPortfolio.map(({ id }) => id), PUBLIC_KNOWLEDGE.map(({ id }) => id));

    const requestedList = await retriever.retrieve("프로젝트 목록 알려줘", { allowSemantic: false });
    assert.deepEqual(requestedList.map(({ id }) => id), PUBLIC_KNOWLEDGE.map(({ id }) => id));

    const namedProject = await retriever.retrieve("MCP Sidechat 주요 프로젝트 보여줘", { allowSemantic: false });
    assert.ok(namedProject.some(({ id }) => id === "mcp-sidechat"));
    assert.ok(namedProject.some(({ id }) => id === "resume"), "the personal career record remains available");
    assert.ok(namedProject.every(({ id }) => id !== "farmeme"), "unrelated project evidence stays out");

    const unrelatedPortfolio = await retriever.retrieve("포트폴리오 페이지에 어떤 색을 쓰면 좋을까?", {
      allowSemantic: false
    });
    assert.deepEqual(unrelatedPortfolio, []);

    const portfolioLayout = await retriever.retrieve("포트폴리오 페이지에 프로젝트 카드를 어디에 배치할까?", {
      allowSemantic: false
    });
    assert.deepEqual(portfolioLayout, []);

    const portfolioPresentation = await retriever.retrieve("포트폴리오 페이지에서 프로젝트 카드를 어떻게 보여줄까?", {
      allowSemantic: false
    });
    assert.deepEqual(portfolioPresentation, []);

    const projectListLayout = await retriever.retrieve("프로젝트 목록 화면 정렬 기준을 어떻게 정할까?", {
      allowSemantic: false
    });
    assert.deepEqual(projectListLayout, []);
  });

  it("uses persistent vectors only after weak keyword matches and maps IDs to bundled public documents", async () => {
    const embeddings = new DeterministicEmbeddingProvider();
    const calls: Array<{ vector: number[]; threshold: number; limit: number }> = [];
    const store: SemanticKnowledgeStore = {
      async searchSimilar(vector, threshold, limit) {
        calls.push({ vector, threshold, limit });
        return ["farmeme", "mcp-sidechat", "private-row", "farmeme"];
      }
    };
    const retriever = new HybridKnowledgeRetriever(embeddings, undefined, undefined, store);

    const weakKeywordResult = await retriever.retrieve("대화형 UI는 어떤 모습이었나요?");
    assert.deepEqual(weakKeywordResult.map(({ id }) => id), ["farmeme", "mcp-sidechat"]);
    assert.deepEqual(calls, [{ vector: [1, 0], threshold: 0.35, limit: 3 }]);
    assert.equal(embeddings.calls, 1, "the database already contains corpus vectors");

    const strongKeywordResult = await retriever.retrieve("MCP Sidechat에서 비용 예측은 어떤 기능이었나요?");
    assert.equal(strongKeywordResult[0]?.id, "mcp-sidechat");
    assert.equal(calls.length, 1, "strong keyword evidence does not query pgvector");
  });

  it("uses semantic ranking when a keyword match is weak and caches public corpus vectors", async () => {
    const embeddings = new DeterministicEmbeddingProvider();
    const retriever = new HybridKnowledgeRetriever(embeddings);

    const result = await retriever.retrieve("대화형 UI는 어떤 모습이었나요?");

    assert.deepEqual(result.map((document) => document.id), ["mcp-sidechat"]);
    assert.equal(embeddings.calls, 2);
    assert.equal(embeddings.corpusInputs.length, PUBLIC_KNOWLEDGE.length);
    for (const document of PUBLIC_KNOWLEDGE) {
      assert.ok(embeddings.corpusInputs.some((input) => input.startsWith(document.title)));
    }

    await retriever.retrieve("다른 대화형 화면도 알려줘");
    assert.equal(embeddings.calls, 3, "the document vectors are reused for the next query");
  });

  it("discards weak keywords when semantic retrieval is disabled or fails", async () => {
    const question = "비공개 면접 경험";
    const failing: EmbeddingProvider = {
      name: "failing-test",
      async embed() { throw new Error("provider unavailable"); }
    };
    const retriever = new HybridKnowledgeRetriever(failing);
    assert.deepEqual(await retriever.retrieve(question, { allowSemantic: false }), []);
    assert.deepEqual(await retriever.retrieve(question), []);
  });

  it("isolates a cancelled request from the shared corpus batch and reuses the result", async () => {
    let started!: () => void;
    const batchStarted = new Promise<void>((resolve) => { started = resolve; });
    let release!: () => void;
    const batchReady = new Promise<void>((resolve) => { release = resolve; });
    let batches = 0;
    let corpusSignal: AbortSignal | undefined;
    const embeddings: EmbeddingProvider = {
      name: "deferred-test",
      async embed(inputs, signal) {
        if (inputs.length === 1) return [[1, 0]];
        batches += 1;
        corpusSignal = signal;
        started();
        await batchReady;
        signal?.throwIfAborted();
        return inputs.map((_, index) => index === 0 ? [1, 0] : [0, 1]);
      }
    };
    const retriever = new HybridKnowledgeRetriever(embeddings);
    const firstClient = new AbortController();
    const first = retriever.retrieve("질문 하나", { signal: firstClient.signal });
    await batchStarted;
    const second = retriever.retrieve("질문 둘");
    await Promise.resolve();
    firstClient.abort(new Error("client disconnected"));
    try {
      await assert.rejects(first, /client disconnected/);
      assert.ok(corpusSignal && !corpusSignal.aborted);
    } finally {
      release();
    }
    assert.deepEqual((await second).map(({ id }) => id), ["mcp-sidechat"]);
    assert.deepEqual((await retriever.retrieve("질문 셋")).map(({ id }) => id), ["mcp-sidechat"]);
    assert.equal(batches, 1);
  });
});
