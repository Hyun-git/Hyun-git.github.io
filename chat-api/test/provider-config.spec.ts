import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createAnswerProvider } from "../src/app.module";

describe("answer provider configuration", () => {
  it("selects OpenAI from the key alone and uses the local mock without a usable key", () => {
    assert.equal(createAnswerProvider({ OPENAI_API_KEY: "test-key" }).name, "openai");
    assert.equal(createAnswerProvider({}).name, "mock");
    assert.equal(createAnswerProvider({ OPENAI_API_KEY: "   " }).name, "mock");
  });

  it("honors explicit local selection and rejects unknown providers", () => {
    assert.equal(createAnswerProvider({ CHAT_PROVIDER: "mock", OPENAI_API_KEY: "test-key" }).name, "mock");
    assert.equal(createAnswerProvider({ CHAT_PROVIDER: "openai" }).name, "mock");
    assert.throws(() => createAnswerProvider({ CHAT_PROVIDER: "invalid" }), /CHAT_PROVIDER/u);
  });

  it("allows key-only public production configuration and retains its startup checks", () => {
    const production = { NODE_ENV: "production", PUBLIC_CHAT_ENABLED: "true" };
    assert.equal(createAnswerProvider({ ...production, OPENAI_API_KEY: "test-key" }).name, "openai");
    assert.throws(() => createAnswerProvider(production), /OPENAI_API_KEY/u);
    assert.throws(() => createAnswerProvider({ ...production, CHAT_PROVIDER: "mock", OPENAI_API_KEY: "test-key" }), /CHAT_PROVIDER/u);
  });

  it("requires a key when production chat is enabled with uppercase TRUE", () => {
    const production = { NODE_ENV: "production", PUBLIC_CHAT_ENABLED: "TRUE" };
    assert.throws(() => createAnswerProvider(production), /OPENAI_API_KEY/u);
    assert.throws(() => createAnswerProvider({ ...production, CHAT_PROVIDER: "mock" }), /OPENAI_API_KEY/u);
    assert.equal(createAnswerProvider({ ...production, OPENAI_API_KEY: "test-key" }).name, "openai");
  });
});
