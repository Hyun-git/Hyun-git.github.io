import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { citationsFor, PUBLIC_KNOWLEDGE, searchKnowledge } from "../src/knowledge";

describe("public knowledge retrieval", () => {
  it("retrieves Farmeme for image pipeline questions", () => {
    const results = searchKnowledge("Farmeme에서 HEIC 이미지 압축에 사용한 기술은?");
    assert.equal(results[0]?.id, "farmeme");
    assert.equal(results[0]?.url, "https://hyun-git.github.io/projects/farmeme");
  });

  it("retrieves MCP Sidechat for the cost prediction suggestion", () => {
    const results = searchKnowledge("MCP Sidechat에서 비용 예측은 어떤 기능이었나요?");
    assert.equal(results[0]?.id, "mcp-sidechat");
  });

  it("retrieves MCP Sidechat for all public feature suggestions", () => {
    const suggestions = [
      "MCP Sidechat 프로젝트에는 어떤 기능이 있었나요?",
      "MCP Sidechat에서 RAG는 어떤 기능에 사용했나요?"
    ];
    for (const suggestion of suggestions) {
      assert.equal(searchKnowledge(suggestion)[0]?.id, "mcp-sidechat");
    }
  });

  it("retrieves the published resume page for career and experience questions", () => {
    const results = searchKnowledge("구름과 AI 역량평가에서의 경력 경험은?");
    assert.equal(results[0]?.id, "resume");
    assert.equal(results[0]?.url, "https://hyun-git.github.io/resume");
    assert.ok(results[0]?.individualContribution);
  });

  it("does not guess when no public document matches", () => {
    assert.deepEqual(searchKnowledge("개인 면접에서 받은 비공개 질문"), []);
  });

  it("only returns citations that were retrieved", () => {
    const citations = citationsFor(["mcp-sidechat", "private-note", "mcp-sidechat"], PUBLIC_KNOWLEDGE);
    assert.deepEqual(citations.map((citation) => citation.id), ["mcp-sidechat"]);
  });
});
