import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AdminKnowledgeService, assertEmptyReindexBody } from "../src/admin-knowledge.service";
import { EmbeddingProvider } from "../src/embeddings";
import { PUBLIC_KNOWLEDGE } from "../src/knowledge";
import { PublicKnowledgeWriter } from "../src/postgres-knowledge";

describe("admin knowledge reindex", () => {
  it("embeds and upserts only the bundled public corpus", async () => {
    let receivedDocuments: string[] = [];
    let receivedInputs: string[] = [];
    const writer: PublicKnowledgeWriter = {
      async upsertPublicDocuments(documents, vectors, model) {
        receivedDocuments = documents.map(({ id }) => id);
        assert.equal(vectors.length, PUBLIC_KNOWLEDGE.length);
        assert.equal(model, "text-embedding-3-small");
      }
    };
    const embeddings: EmbeddingProvider = {
      name: "test",
      async embed(inputs) {
        receivedInputs = inputs;
        return inputs.map(() => [1, 0]);
      }
    };

    const result = await new AdminKnowledgeService(writer, embeddings, true).reindexPublicKnowledge();

    assert.deepEqual(receivedDocuments, PUBLIC_KNOWLEDGE.map(({ id }) => id));
    assert.equal(receivedInputs.length, PUBLIC_KNOWLEDGE.length);
    assert.equal(result.indexedDocuments, PUBLIC_KNOWLEDGE.length);
  });

  it("rejects arbitrary request documents and requires database and OpenAI configuration", async () => {
    assert.doesNotThrow(() => assertEmptyReindexBody(undefined));
    assert.doesNotThrow(() => assertEmptyReindexBody({}));
    assert.throws(() => assertEmptyReindexBody({ documents: [{ content: "private" }] }), /accepts no documents/u);
    assert.throws(() => assertEmptyReindexBody([]), /accepts no documents/u);

    const embeddings: EmbeddingProvider = {
      name: "test",
      async embed() { throw new Error("must not call without config"); }
    };
    await assert.rejects(
      new AdminKnowledgeService(null, embeddings, true).reindexPublicKnowledge(),
      /DATABASE_URL is required/u
    );
    await assert.rejects(
      new AdminKnowledgeService({ async upsertPublicDocuments() {} }, embeddings, false)
        .reindexPublicKnowledge(),
      /OPENAI_API_KEY is required/u
    );
  });
});
