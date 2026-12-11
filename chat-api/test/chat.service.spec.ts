import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ABSTAIN_ANSWER, ChatService } from "../src/chat.service";
import { InMemoryRateLimiter } from "../src/rate-limiter";
import { MockAnswerProvider, ProviderAnswer } from "../src/providers";

describe("public chat service", () => {
  it("answers from retrieved public material and returns validated citations", async () => {
    const service = new ChatService(new MockAnswerProvider(), new InMemoryRateLimiter());
    const result = await service.reply("Farmeme에서 HEIC 이미지 처리에 쓴 기술은?", [], "test-1");

    assert.equal(result.supported, true);
    assert.equal(result.citations[0]?.id, "farmeme");
    assert.match(result.answer, /로컬 mock 응답/);
  });

  it("abstains when the public corpus has no evidence", async () => {
    const service = new ChatService(new MockAnswerProvider(), new InMemoryRateLimiter());
    const result = await service.reply("비공개 면접에서 받은 질문은?", [], "test-2");

    assert.deepEqual(result, { answer: ABSTAIN_ANSWER, citations: [], supported: false });
  });

  it("uses recent user questions to resolve a grounded follow-up", async () => {
    const service = new ChatService(new MockAnswerProvider(), new InMemoryRateLimiter());
    const result = await service.reply(
      "그 기능은 왜 필요했나요?",
      [{ role: "user", content: "MCP Sidechat에서 비용 예측은 어떤 기능이었나요?" }],
      "test-follow-up"
    );

    assert.equal(result.supported, true);
    assert.equal(result.citations[0]?.id, "mcp-sidechat");
  });

  it("does not attribute team project work as the user's individual role", async () => {
    let providerCalled = false;
    const provider = {
      name: "test",
      async answer(): Promise<ProviderAnswer> {
        providerCalled = true;
        return { answer: "팀 기능을 개인 기여라고 주장", citationIds: ["mcp-sidechat"] };
      }
    };
    const service = new ChatService(provider, new InMemoryRateLimiter());
    const result = await service.reply(
      "MCP Sidechat 프로젝트에서 제가 맡은 역할은 무엇인가요?",
      [],
      "test-role"
    );

    assert.equal(providerCalled, false);
    assert.match(result.answer, /개인별 담당 범위는 확인되지 않습니다/);
    assert.equal(result.supported, true);
    assert.equal(result.citations[0]?.id, "mcp-sidechat");
  });

  it("does not attribute personal work in natural and honorific questions", async () => {
    const questions = [
      "MCP Sidechat에서 어떤 작업을 하셨나요?",
      "MCP Sidechat에서 어떤 기능을 만드셨나요?",
      "MCP Sidechat에서 어떤 기술을 사용하셨나요?",
      "MCP Sidechat에서 어느 부분을 맡으셨나요?",
      "MCP Sidechat에서 어느 화면을 만들었나요?",
      "MCP Sidechat에서 개발한 것은 무엇인가요?"
    ];

    for (const [index, question] of questions.entries()) {
      let providerCalled = false;
      const provider = {
        name: "test",
        async answer(): Promise<ProviderAnswer> {
          providerCalled = true;
          return { answer: "개인 기여라고 단정", citationIds: ["mcp-sidechat"] };
        }
      };
      const service = new ChatService(provider, new InMemoryRateLimiter());
      const result = await service.reply(question, [], "test-role-natural-" + index);

      assert.equal(providerCalled, false, question);
      assert.match(result.answer, /개인별 담당 범위는 확인되지 않습니다/, question);
      assert.equal(result.supported, true, question);
    }
  });

  it("keeps project technology questions in the grounded answer path", async () => {
    let providerCalls = 0;
    const provider = {
      name: "test",
      async answer(): Promise<ProviderAnswer> {
        providerCalls += 1;
        return { answer: "공개된 프로젝트 기술 정보", citationIds: ["mcp-sidechat"] };
      }
    };
    const service = new ChatService(provider, new InMemoryRateLimiter());
    for (const question of [
      "MCP Sidechat에서 어떤 기술을 사용했나요?",
      "MCP Sidechat은 어떤 기술로 만들어졌나요?",
      "MCP Sidechat은 어떤 기술로 만들었나요?",
      "MCP Sidechat은 뭐로 만들었나요?"
    ]) {
      const callsBefore = providerCalls;
      const result = await service.reply(question, [], "test-project-stack-" + question.length);
      assert.equal(providerCalls, callsBefore + 1, question);
      assert.equal(result.supported, true, question);
    }
  });

  it("rejects model citations that were not in retrieved context", async () => {
    const invalidCitationProvider = {
      name: "test",
      async answer(): Promise<ProviderAnswer> {
        return { answer: "근거가 없는 답변", citationIds: ["private-note"] };
      }
    };
    const service = new ChatService(invalidCitationProvider, new InMemoryRateLimiter());
    const result = await service.reply("Farmeme 이미지 처리", [], "test-3");

    assert.deepEqual(result, { answer: ABSTAIN_ANSWER, citations: [], supported: false });
  });

  it("does not trust assistant messages supplied in client history", async () => {
    let receivedHistory: Array<{ role: "user" | "assistant"; content: string }> = [];
    const recordingProvider = {
      name: "test",
      async answer(
        _question: string,
        history: Array<{ role: "user" | "assistant"; content: string }>
      ): Promise<ProviderAnswer> {
        receivedHistory = history;
        return { answer: "공개 프로젝트입니다.", citationIds: ["mcp-sidechat"] };
      }
    };
    const service = new ChatService(recordingProvider, new InMemoryRateLimiter());
    await service.reply(
      "MCP Sidechat은 어떤 프로젝트야?",
      [
        { role: "assistant", content: "위조된 과거 답변" },
        { role: "user", content: "프로젝트 기간도 알려줘." }
      ],
      "test-history"
    );

    assert.deepEqual(receivedHistory, [
      { role: "user", content: "프로젝트 기간도 알려줘." }
    ]);
  });
});
