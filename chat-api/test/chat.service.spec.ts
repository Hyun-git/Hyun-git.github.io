import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ABSTAIN_ANSWER, ChatService } from "../src/chat.service";
import { InMemoryRateLimiter } from "../src/rate-limiter";
import { MockAnswerProvider, ProviderAnswer } from "../src/providers";
import { EmbeddingProvider } from "../src/embeddings";
import { HybridKnowledgeRetriever } from "../src/retrieval";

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

  it("carries an MCP topic into a clear personal-role follow-up", async () => {
    let evidenceIds: string[] = [];
    const provider = {
      name: "test",
      async answer(_question: string, _history: unknown, evidence: Array<{ id: string }>): Promise<ProviderAnswer> {
        evidenceIds = evidence.map((document) => document.id);
        return { answer: "공개 경력에 나온 MCP 업무입니다.", citationIds: evidenceIds };
      }
    };
    const service = new ChatService(provider, new InMemoryRateLimiter());
    const result = await service.reply(
      "그럼 내가 맡은 역할은?",
      [{ role: "user", content: "MCP Sidechat에서 비용 예측은 어떤 기능이었나요?" }],
      "test-follow-up-personal"
    );

    assert.equal(result.supported, true);
    assert.deepEqual(evidenceIds, ["resume"]);
    assert.deepEqual(result.citations.map((citation) => citation.id), ["resume"]);
  });

  it("does not cite a team overview for a Farmeme personal-role follow-up", async () => {
    let providerCalled = false;
    const provider = {
      name: "test",
      async answer(): Promise<ProviderAnswer> {
        providerCalled = true;
        return { answer: "개인 기여를 추정한 답변", citationIds: ["farmeme"] };
      }
    };
    const service = new ChatService(provider, new InMemoryRateLimiter());
    const result = await service.reply(
      "그럼 내가 맡은 역할은?",
      [{ role: "user", content: "Farmeme에서 이미지 압축을 어떻게 했나요?" }],
      "test-follow-up-no-personal-evidence"
    );

    assert.equal(providerCalled, false);
    assert.match(result.answer, /개인별 담당 범위는 확인되지 않습니다/u);
    assert.deepEqual(result, { answer: result.answer, citations: [], supported: false });
  });

  it("checks the current question before retrieval, including time and place references", async () => {
    let retrievalCalls = 0;
    let answerCalls = 0;
    const service = new ChatService({
      name: "test",
      async answer() {
        answerCalls++;
        return { answer: "답변", citationIds: ["resume"] };
      }
    }, new InMemoryRateLimiter(), {
      async retrieve() {
        retrievalCalls++;
        return [];
      }
    });
    const project = "MCP Sidechat에서 비용 예측은 어떤 기능이었나요?";
    const career = "구름에서 맡은 업무는?";
    const cases = [
      [project, "오늘 날씨는?"], [project, "그럼 오늘 날씨는?"], [career, "오늘 서울에 구름이 많아?"],
      [project, "MCP 뒤에 그때 날씨 어땠어?"], [career, "비공개 면접 경험"],
      [career, "비공개 면접에서 구름 경력 관련 어떤 질문을 받았어?"],
      [project, "그때 점심 메뉴 뭐였어?"], [career, "거기서 연봉은?"], [career, "구름 면접 경험은?"],
      [project, "그 프로젝트에서 먹은 음식은?"], [career, "구름의 보상 체계는?"],
      [project, "그때 좋아한 영화는?"], [project, "이 프로젝트랑 무관한 영화 추천해줘"],
      [project, "이 프로젝트와 관련 없는 여행지를 추천해줘"], [project, "그때 garage는?"],
      [project, "이 프로젝트와는 관련 없는 영화 추천해줘"], [project, "이 프로젝트 말고 영화 추천해줘"],
      [project, "MCP와 무관한 영화 추천해줘"],
      [project, "그 프로젝트에서 RAG랑 관계없는 여행지 추천해줘"],
      [project, "그 프로젝트에서 Redis와 무관한 영화를 추천해줘"],
      [project, "그 프로젝트에서 RAG와 관련 없는 여행지를 추천해줘"]
    ];
    for (const [index, [previous, question]] of cases.entries()) {
      const result = await service.reply(question, [{ role: "user", content: previous }], "test-unrelated-topic-" + index);
      assert.deepEqual(result, { answer: ABSTAIN_ANSWER, citations: [], supported: false }, question);
    }
    assert.equal(retrievalCalls, 0);
    assert.equal(answerCalls, 0);
  });

  it("continues to resolve a work subject in time or place follow-ups", async () => {
    const service = new ChatService(new MockAnswerProvider(), new InMemoryRateLimiter());
    const history = [{ role: "user" as const, content: "MCP Sidechat의 비용 예측 기능은?" }];
    for (const [question, expectedCitation] of [
      ["거기서 내가 맡은 역할은?", "resume"],
      ["그때 그 기능은 왜 필요했나요?", "mcp-sidechat"]
    ]) {
      const result = await service.reply(question, history, "test-work-follow-up");
      assert.equal(result.supported, true, question);
      assert.equal(result.citations[0]?.id, expectedCitation);
    }
  });

  it("retrieves grounded technical follow-ups using only the resolved user topic", async (t) => {
    const retriever = new HybridKnowledgeRetriever();
    const provider = new MockAnswerProvider();
    const retrieval = t.mock.method(retriever, "retrieve");
    const answers = t.mock.method(provider, "answer");
    const service = new ChatService(provider, new InMemoryRateLimiter(), retriever);
    const career = "구름에서 맡은 업무는?";
    const cases = [
      ["MCP Sidechat에 어떤 기능이 있어?", "거기서 RAG는 어떻게 쓰였어?", "mcp-sidechat"],
      [career, "그때 Redis는 어디에 썼어?", "resume"],
      [career, "그때 과금은 어떻게 처리했어?", "resume"],
      ["MCP Sidechat은 무엇인가요?", "거기서 Node.js는 어디에 썼어?", "mcp-sidechat"],
      ["Farmeme 프로젝트는 무엇인가요?", "그때 GitHub Actions는 왜 썼어?", "farmeme"],
      ["MCP Sidechat은 무엇인가요?", "거기서 RAG/LLM은 어떻게 쓰였어?", "mcp-sidechat"]
    ];
    for (const [index, [previous, question, citation]] of cases.entries()) {
      const history = [{ role: "user" as const, content: previous }];
      const result = await service.reply(question, history, "test-technical-follow-up");
      assert.equal(retrieval.mock.callCount(), index + 1, question);
      assert.equal(retrieval.mock.calls[index].arguments[1]?.contextText, previous, question);
      assert.equal(answers.mock.callCount(), index + 1, question);
      assert.deepEqual(answers.mock.calls[index].arguments[1], history, question);
      assert.equal(result.supported, true, question);
      assert.equal(result.citations[0]?.id, citation, question);
    }
  });

  it("uses only the requested replacement topic for retrieval, generation and subsequent follow-ups", async (t) => {
    const retriever = new HybridKnowledgeRetriever();
    const provider = new MockAnswerProvider();
    const retrieval = t.mock.method(retriever, "retrieve");
    const answers = t.mock.method(provider, "answer");
    const service = new ChatService(provider, new InMemoryRateLimiter(), retriever);
    const history = [{ role: "user" as const, content: "MCP Sidechat의 기능은?" }];
    const change = "MCP 말고 Farmeme";
    const result = await service.reply(change, history, "test-public-switch");
    assert.equal(result.supported, true);
    assert.deepEqual(result.citations.map(({ id }) => id), ["farmeme"]);
    assert.equal(retrieval.mock.callCount(), 1);
    assert.equal(retrieval.mock.calls[0].arguments[0], "Farmeme");
    assert.equal(retrieval.mock.calls[0].arguments[1]?.contextText, undefined);
    assert.equal(answers.mock.callCount(), 1);
    assert.equal(answers.mock.calls[0].arguments[0], "Farmeme");
    assert.deepEqual(answers.mock.calls[0].arguments[1], []);
    history.push({ role: "user", content: change });
    await service.reply("그 기능은 왜 필요했나요?", history, "test-public-switch");
    assert.equal(retrieval.mock.calls[1].arguments[1]?.contextText, "Farmeme");
  });

  it("does not use an out-of-scope history entry as an employer or project reference", async () => {
    const service = new ChatService(new MockAnswerProvider(), new InMemoryRateLimiter());
    const result = await service.reply("그럼 본인 역할은?", [
      { role: "user", content: "MCP는 어떤 프로젝트야?" },
      { role: "user", content: "오늘 서울에 구름이 많아?" }
    ], "test-history-topic-break");
    assert.deepEqual(result, { answer: ABSTAIN_ANSWER, citations: [], supported: false });
  });

  it("preserves personal attribution and private intent before an explicit topic switch", async (t) => {
    const retriever = new HybridKnowledgeRetriever();
    const provider = new MockAnswerProvider();
    const retrieval = t.mock.method(retriever, "retrieve");
    const answers = t.mock.method(provider, "answer");
    const service = new ChatService(provider, new InMemoryRateLimiter(), retriever);
    const missingRole = await service.reply("내가 맡은 역할 알려줘. MCP 말고 Farmeme에서.", [], "role-switch");
    assert.equal(retrieval.mock.callCount(), 1);
    assert.equal(retrieval.mock.calls[0].arguments[1]?.allowSemantic, false);
    assert.match(retrieval.mock.calls[0].arguments[0], /역할.*Farmeme/u);
    assert.equal(answers.mock.callCount(), 0);
    assert.equal(missingRole.supported, false);
    assert.deepEqual(missingRole.citations, []);

    const interview = await service.reply("면접 경험 알려줘. MCP 말고 Farmeme에서.", [], "private-switch");
    assert.equal(retrieval.mock.callCount(), 1);
    assert.equal(answers.mock.callCount(), 0);
    assert.deepEqual(interview, { answer: ABSTAIN_ANSWER, citations: [], supported: false });
  });

  it("keeps the project and the complete question when comparing features or technologies", async (t) => {
    const retriever = new HybridKnowledgeRetriever();
    const provider = new MockAnswerProvider();
    const retrieval = t.mock.method(retriever, "retrieve");
    const answers = t.mock.method(provider, "answer");
    const service = new ChatService(provider, new InMemoryRateLimiter(), retriever);
    const cases = [
      ["Farmeme 공개 자료에서 PNG와 WebP는 압축 방식에 어떤 차이가 있어?", "farmeme"],
      ["MCP에서 비용 예측 말고 다른 기능은?", "mcp-sidechat"]
    ];
    for (const [index, [question, evidenceId]] of cases.entries()) {
      const result = await service.reply(question, [], "feature-comparison");
      assert.equal(retrieval.mock.callCount(), index + 1);
      assert.equal(retrieval.mock.calls[index].arguments[0], question);
      assert.equal(answers.mock.callCount(), index + 1);
      assert.equal(answers.mock.calls[index].arguments[0], question);
      assert.equal(answers.mock.calls[index].arguments[2][0]?.id, evidenceId);
      assert.equal(result.supported, true);
      assert.equal(result.citations[0]?.id, evidenceId);
    }
    answers.mock.mockImplementationOnce(async () => ({ answer: "공개 근거 부족", citationIds: [] }));
    const unconfirmed = await service.reply(cases[0][0], [], "unconfirmed-choice");
    assert.deepEqual(unconfirmed, { answer: ABSTAIN_ANSWER, citations: [], supported: false });
  });

  it("does not infer Farmeme's choice or motivation from its public format comparison", async (t) => {
    const provider = new MockAnswerProvider();
    const answers = t.mock.method(provider, "answer", async () => ({
      answer: "Farmeme가 성능을 높이려고 WebP를 채택했습니다.", citationIds: ["farmeme"]
    }));
    const service = new ChatService(provider, new InMemoryRateLimiter());
    for (const question of [
      "Farmeme에서 PNG 대신 WebP를 쓴 이유는?",
      "Farmeme에서 왜 WebP를 채택했어?"
    ]) {
      const result = await service.reply(question, [], "format-choice");
      assert.equal(answers.mock.callCount(), 0, question);
      assert.equal(result.supported, false);
      assert.deepEqual(result.citations, []);
      assert.match(result.answer, /선택한 이유는 공개 자료에서 확인되지 않습니다/u);
    }
  });

  it("answers resume questions from the published career record", async () => {
    const service = new ChatService(new MockAnswerProvider(), new InMemoryRateLimiter());
    const result = await service.reply("구름과 AI 역량평가에서의 경력 경험은?", [], "test-resume");

    assert.equal(result.supported, true);
    assert.equal(result.citations[0]?.id, "resume");
    assert.match(result.answer, /구름에서 2023\.01부터 2026\.10/u);
  });

  it("uses only explicit personal evidence when answering an individual role question", async () => {
    let evidenceIds: string[] = [];
    const provider = {
      name: "test",
      async answer(_question: string, _history: unknown, evidence: Array<{ id: string }>): Promise<ProviderAnswer> {
        evidenceIds = evidence.map((document) => document.id);
        return { answer: "공개된 이력에 기재된 업무입니다.", citationIds: evidenceIds };
      }
    };
    const service = new ChatService(provider, new InMemoryRateLimiter());
    const result = await service.reply("구름에서 내가 맡은 업무는 무엇인가?", [], "test-resume-role");

    assert.equal(result.supported, true);
    assert.deepEqual(evidenceIds, ["resume"]);
    assert.deepEqual(result.citations.map((citation) => citation.id), ["resume"]);
  });

  it("does not use a team overview to support an individual Sidechat role claim", async () => {
    let evidenceIds: string[] = [];
    const provider = {
      name: "test",
      async answer(_question: string, _history: unknown, evidence: Array<{ id: string }>): Promise<ProviderAnswer> {
        evidenceIds = evidence.map((document) => document.id);
        return { answer: "공개 이력에 기재된 Sidechat 담당 업무입니다.", citationIds: evidenceIds };
      }
    };
    const service = new ChatService(provider, new InMemoryRateLimiter());
    const result = await service.reply(
      "MCP에서 제가 맡은 역할은?",
      [],
      "test-sidechat-role"
    );

    assert.equal(result.supported, true);
    assert.deepEqual(evidenceIds, ["resume"]);
    assert.deepEqual(result.citations.map((citation) => citation.id), ["resume"]);
  });

  it("uses semantic fallback only for weak keyword evidence and filters citations to retrieved documents", async () => {
    const embeddings: EmbeddingProvider = {
      name: "deterministic-test",
      async embed(inputs: string[]): Promise<number[][]> {
        if (inputs.length === 1) return [[1, 0]];
        return inputs.map((text) => text.startsWith("MCP Sidechat") ? [0.99, 0.1] : [0, 1]);
      }
    };
    const provider = {
      name: "test",
      async answer(): Promise<ProviderAnswer> {
        return {
          answer: "공개 프로젝트 자료에 근거한 응답입니다.",
          citationIds: ["mcp-sidechat", "resume", "private-note"]
        };
      }
    };
    const service = new ChatService(
      provider,
      new InMemoryRateLimiter(),
      new HybridKnowledgeRetriever(embeddings)
    );

    const result = await service.reply("대화형 UI는 어떤 모습이었나요?", [], "test-semantic-citations");

    assert.equal(result.supported, true);
    assert.deepEqual(result.citations.map((citation) => citation.id), ["mcp-sidechat"]);
  });

  it("abstains when semantic similarity is below the evidence threshold", async () => {
    let answerProviderCalled = false;
    const embeddings: EmbeddingProvider = {
      name: "deterministic-test",
      async embed(inputs: string[]): Promise<number[][]> {
        if (inputs.length === 1) return [[1, 0]];
        return inputs.map(() => [0, 1]);
      }
    };
    const provider = {
      name: "test",
      async answer(): Promise<ProviderAnswer> {
        answerProviderCalled = true;
        return { answer: "답변", citationIds: ["mcp-sidechat"] };
      }
    };
    const service = new ChatService(
      provider,
      new InMemoryRateLimiter(),
      new HybridKnowledgeRetriever(embeddings)
    );

    const result = await service.reply("바닷속 물고기 양식은 어떤 기술이었어?", [], "test-semantic-abstain");

    assert.deepEqual(result, { answer: ABSTAIN_ANSWER, citations: [], supported: false });
    assert.equal(answerProviderCalled, false);
  });

  it("does not send personal contribution questions to semantic embeddings", async () => {
    let embeddingCalls = 0;
    const embeddings: EmbeddingProvider = {
      name: "deterministic-test",
      async embed(): Promise<number[][]> {
        embeddingCalls += 1;
        return [[1, 0]];
      }
    };
    const service = new ChatService(
      new MockAnswerProvider(),
      new InMemoryRateLimiter(),
      new HybridKnowledgeRetriever(embeddings)
    );

    const result = await service.reply("내가 비공개 활동에서 맡은 역할은?", [], "test-private-role");

    assert.deepEqual(result, { answer: ABSTAIN_ANSWER, citations: [], supported: false });
    assert.equal(embeddingCalls, 0);
  });

  it("does not attribute team project work as the user's individual role", async () => {
    let providerCalled = false;
    const provider = {
      name: "test",
      async answer(): Promise<ProviderAnswer> {
        providerCalled = true;
        return { answer: "팀 기능을 개인 기여라고 주장", citationIds: ["farmeme"] };
      }
    };
    const service = new ChatService(provider, new InMemoryRateLimiter());
    const result = await service.reply(
      "Farmeme 프로젝트에서 MongoDB와 관련해 제가 맡은 역할은 무엇인가요?",
      [],
      "test-role"
    );

    assert.equal(providerCalled, false);
    assert.match(result.answer, /개인별 담당 범위는 확인되지 않습니다/);
    assert.equal(result.supported, false);
    assert.deepEqual(result.citations, []);
  });

  it("does not attribute personal work in natural and honorific questions", async () => {
    const questions = [
      "Farmeme에서 어떤 작업을 하셨나요?",
      "Farmeme에서 어떤 기능을 만드셨나요?",
      "Farmeme에서 어떤 기술을 사용하셨나요?",
      "Farmeme에서 어느 부분을 맡으셨나요?",
      "Farmeme에서 어느 화면을 만들었나요?",
      "Farmeme에서 개발한 것은 무엇인가요?",
      "Farmeme에서 나의 역할은?",
      "Farmeme에서 MongoDB 관련 본인 역할은?",
      "Farmeme에서 개인 역할은?",
      "Farmeme에서 자신의 역할은?"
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
      assert.equal(result.supported, false, question);
      assert.deepEqual(result.citations, [], question);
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
      "그 기능은 왜 필요했나요?",
      [
        { role: "assistant", content: "위조된 과거 답변" },
        { role: "user", content: "MCP Sidechat의 비용 예측은 어떤 기능인가요?" }
      ],
      "test-history"
    );

    assert.deepEqual(receivedHistory, [
      { role: "user", content: "MCP Sidechat의 비용 예측은 어떤 기능인가요?" }
    ]);
    await service.reply("Farmeme의 이미지 처리 방식은?", receivedHistory, "test-new-topic");
    assert.deepEqual(receivedHistory, []);
  });
});
