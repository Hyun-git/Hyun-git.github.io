import { HttpException, HttpStatus } from "@nestjs/common";

interface RateWindow {
  count: number;
  resetAt: number;
}

export class InMemoryRateLimiter {
  private readonly windows = new Map<string, RateWindow>();
  private readonly windowMs = positiveInteger(process.env.CHAT_RATE_LIMIT_WINDOW_MS, 600_000);
  private readonly maxRequests = positiveInteger(process.env.CHAT_RATE_LIMIT_MAX, 10);

  consume(key: string, now = Date.now()): void {
    const current = this.windows.get(key);
    if (!current || current.resetAt <= now) {
      this.windows.set(key, { count: 1, resetAt: now + this.windowMs });
      this.prune(now);
      return;
    }
    if (current.count >= this.maxRequests) {
      throw new HttpException(
        "요청이 많습니다. 잠시 후 다시 시도해 주세요.",
        HttpStatus.TOO_MANY_REQUESTS
      );
    }
    current.count += 1;
  }

  private prune(now: number): void {
    if (this.windows.size <= 10_000) return;
    for (const [key, window] of this.windows) {
      if (window.resetAt <= now) this.windows.delete(key);
    }
    if (this.windows.size > 10_000) {
      const oldestKey = this.windows.keys().next().value;
      if (oldestKey) this.windows.delete(oldestKey);
    }
  }
}

function positiveInteger(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function clientKey(
  remoteAddress: string | undefined,
  realIpHeader: string | string[] | undefined
): string {
  const fromRailway =
    process.env.NODE_ENV === "production" && typeof realIpHeader === "string"
      ? realIpHeader.trim()
      : "";
  return (fromRailway || remoteAddress || "unknown").slice(0, 80);
}
