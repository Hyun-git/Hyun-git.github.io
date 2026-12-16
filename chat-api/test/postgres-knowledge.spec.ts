import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { PUBLIC_KNOWLEDGE } from "../src/knowledge";
import { createPgPool, KnowledgeSqlClient, KnowledgeSqlPool, PostgresKnowledgeStore } from "../src/postgres-knowledge";

const vector = Array.from({ length: 1536 }, (_, index) => index === 0 ? 1 : 0);

describe("PostgreSQL vector store", () => {
  it("uses a transaction for curated corpus upserts and parameterized values", async () => {
    const statements: Array<{ sql: string; values?: unknown[] }> = [];
    let released = false;
    const client: KnowledgeSqlClient = {
      async query(sql, values) {
        statements.push({ sql, values });
        return { rows: [] };
      },
      release() { released = true; }
    };
    const pool: KnowledgeSqlPool = {
      async query(sql, values) {
        statements.push({ sql, values });
        return { rows: [] };
      },
      async connect() { return client; },
      async end() {}
    };
    const document = { ...PUBLIC_KNOWLEDGE[0], title: "safe'); DROP TABLE personal_chat_knowledge; --" };
    const store = new PostgresKnowledgeStore(pool);

    await store.upsertPublicDocuments([document], [vector], "text-embedding-3-small");

    assert.equal(statements.length, 3);
    assert.equal(statements[0].sql, "BEGIN");
    assert.match(statements[1].sql, /VALUES \(\$1, \$2/u);
    assert.equal(statements[2].sql, "COMMIT");
    assert.equal(statements[1].sql.includes(document.title), false);
    assert.equal(statements[1].values?.[1], document.title);
    assert.equal(statements[1].values?.[8], "[1," + "0,".repeat(1534) + "0]");
    assert.equal(released, true);
  });

  it("rolls back partial writes when an upsert fails", async () => {
    const statements: string[] = [];
    const client: KnowledgeSqlClient = {
      async query(sql) {
        statements.push(sql);
        if (sql.startsWith("INSERT")) throw new Error("write failed");
        return { rows: [] };
      },
      release() {}
    };
    const pool: KnowledgeSqlPool = {
      async query() { return { rows: [] }; },
      async connect() { return client; },
      async end() {}
    };
    const store = new PostgresKnowledgeStore(pool);

    await assert.rejects(store.upsertPublicDocuments([PUBLIC_KNOWLEDGE[0]], [vector], "text-embedding-3-small"));
    assert.equal(statements.length, 3);
    assert.equal(statements[0], "BEGIN");
    assert.match(statements[1], /^INSERT/u);
    assert.equal(statements[2], "ROLLBACK");
  });

  it("retrieves only IDs by cosine threshold and validates vectors", async () => {
    let sql = "";
    let values: unknown[] | undefined;
    const pool: KnowledgeSqlPool = {
      async query(query, queryValues) {
        sql = query;
        values = queryValues;
        return { rows: [{ id: "mcp-sidechat" }, { id: 42 }, { id: "not-in-public-corpus" }] };
      },
      async connect() { throw new Error("not used"); },
      async end() {}
    };
    const store = new PostgresKnowledgeStore(pool);

    assert.deepEqual(await store.searchSimilar(vector, 0.35, 3), ["mcp-sidechat", "not-in-public-corpus"]);
    assert.match(sql, /embedding <=> \$1::vector/u);
    assert.deepEqual(values?.slice(1), ["text-embedding-3-small", 0.35, 3]);
    await assert.rejects(store.searchSimilar([1, 0], 0.35, 3), /1536 finite numbers/u);
  });

  it("keeps the migration repeatable and does not add a tiny-corpus ANN index", () => {
    const migration = readFileSync(resolve(__dirname, "../../migrations/001_personal_chat_knowledge.sql"), "utf8");
    assert.match(migration, /CREATE EXTENSION IF NOT EXISTS vector/u);
    assert.match(migration, /CREATE TABLE IF NOT EXISTS personal_chat_knowledge/u);
    assert.match(migration, /embedding vector\(1536\)/u);
    assert.doesNotMatch(migration, /CREATE INDEX/u);
  });

  it("does not load or connect to a database when DATABASE_URL is absent", () => {
    assert.equal(createPgPool({} as NodeJS.ProcessEnv), undefined);
  });

  it("ends the pool during Nest application shutdown", async () => {
    let ended = false;
    const pool: KnowledgeSqlPool = {
      async query() { return { rows: [] }; },
      async connect() { throw new Error("not used"); },
      async end() { ended = true; }
    };
    await new PostgresKnowledgeStore(pool).onApplicationShutdown();
    assert.equal(ended, true);
  });
});
