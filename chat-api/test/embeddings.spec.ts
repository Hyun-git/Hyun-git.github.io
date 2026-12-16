import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { OpenAiEmbeddingProvider } from "../src/embeddings";

function embeddingResponse(vectors: number[][]): object {
  return {
    object: "list",
    data: vectors.map((embedding, index) => ({ object: "embedding", index, embedding }))
  };
}

describe("OpenAI embedding adapter", () => {
  it("sends only explicit text inputs and validates the returned vector shape", async () => {
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    const fetchImplementation: typeof fetch = async (input, init) => {
      requests.push({ url: String(input), init });
      return new Response(JSON.stringify(embeddingResponse([[0.25, 0.75], [1, 0]])), {
        status: 200,
        headers: { "content-type": "application/json" }
      });
    };
    const provider = new OpenAiEmbeddingProvider({
      apiKey: "test-key",
      dimensions: 2,
      fetchImplementation
    });

    assert.deepEqual(await provider.embed(["query text", "published text"]), [[0.25, 0.75], [1, 0]]);
    assert.equal(requests[0]?.url, "https://api.openai.com/v1/embeddings");
    assert.equal(requests[0]?.init?.method, "POST");
    assert.equal(new Headers(requests[0]?.init?.headers).get("authorization"), "Bearer test-key");
    assert.deepEqual(JSON.parse(String(requests[0]?.init?.body)), {
      model: "text-embedding-3-small",
      input: ["query text", "published text"],
      dimensions: 2,
      encoding_format: "float"
    });
  });

  it("rejects malformed response shape and dimensions without network access", async () => {
    const malformedShapeProvider = new OpenAiEmbeddingProvider({
      apiKey: "test-key",
      dimensions: 2,
      fetchImplementation: async () => new Response(JSON.stringify({ object: "list", data: [] }), {
        status: 200,
        headers: { "content-type": "application/json" }
      })
    });
    await assert.rejects(malformedShapeProvider.embed(["query text"]), /unexpected response shape/u);

    const fetchImplementation: typeof fetch = async () => new Response(JSON.stringify({
      object: "list",
      data: [{ object: "embedding", index: 0, embedding: [0.5] }]
    }), { status: 200, headers: { "content-type": "application/json" } });
    const provider = new OpenAiEmbeddingProvider({ apiKey: "test-key", dimensions: 2, fetchImplementation });

    await assert.rejects(provider.embed(["query text"]), /invalid dimensions or values/u);
  });
});
