import { Module } from "@nestjs/common";
import { ChatController } from "./chat.controller";
import { ChatService } from "./chat.service";
import { HealthController } from "./health.controller";
import {
  ANSWER_PROVIDER,
  MockAnswerProvider,
  OpenAiAnswerProvider
} from "./providers";
import { InMemoryRateLimiter } from "./rate-limiter";

@Module({
  controllers: [ChatController, HealthController],
  providers: [
    ChatService,
    InMemoryRateLimiter,
    {
      provide: ANSWER_PROVIDER,
      useFactory: () => {
        const provider = (
          process.env.CHAT_PROVIDER ??
          (process.env.OPENAI_API_KEY ? "openai" : "mock")
        ).toLocaleLowerCase();
        const publicChatEnabled = process.env.PUBLIC_CHAT_ENABLED === "true";
        const production = process.env.NODE_ENV === "production";

        if (provider === "openai") return new OpenAiAnswerProvider();
        if (provider !== "mock") {
          throw new Error("CHAT_PROVIDER must be mock or openai.");
        }
        if (production && publicChatEnabled) {
          throw new Error("Set CHAT_PROVIDER=openai before enabling public chat in production.");
        }
        return new MockAnswerProvider();
      }
    }
  ]
})
export class AppModule {}
