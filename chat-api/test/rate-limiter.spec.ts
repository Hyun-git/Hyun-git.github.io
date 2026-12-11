import assert from "node:assert/strict";
import { HttpException, HttpStatus } from "@nestjs/common";
import { describe, it } from "node:test";
import { InMemoryRateLimiter } from "../src/rate-limiter";

describe("in-memory request limit", () => {
  it("allows requests below the configured limit", () => {
    process.env.CHAT_RATE_LIMIT_WINDOW_MS = "10000";
    process.env.CHAT_RATE_LIMIT_MAX = "2";
    const limiter = new InMemoryRateLimiter();
    assert.doesNotThrow(() => limiter.consume("127.0.0.1", 100));
    assert.doesNotThrow(() => limiter.consume("127.0.0.1", 101));
  });

  it("rejects requests after the configured limit", () => {
    process.env.CHAT_RATE_LIMIT_WINDOW_MS = "10000";
    process.env.CHAT_RATE_LIMIT_MAX = "2";
    const limiter = new InMemoryRateLimiter();
    limiter.consume("127.0.0.1", 100);
    limiter.consume("127.0.0.1", 101);
    assert.throws(
      () => limiter.consume("127.0.0.1", 102),
      (error: unknown) => error instanceof HttpException && error.getStatus() === HttpStatus.TOO_MANY_REQUESTS
    );
  });
});
