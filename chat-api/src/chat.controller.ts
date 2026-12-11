import { Body, Controller, ForbiddenException, Post, Req, Res } from "@nestjs/common";
import { Type } from "class-transformer";
import { Request, Response } from "express";
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested
} from "class-validator";
import { ChatService } from "./chat.service";
import { ConversationMessage } from "./providers";
import { clientKey } from "./rate-limiter";

class HistoryMessageDto implements ConversationMessage {
  @IsIn(["user", "assistant"])
  role!: "user" | "assistant";

  @IsString()
  @MaxLength(2_000)
  content!: string;
}

class PublicChatRequestDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2_000)
  question!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => HistoryMessageDto)
  history?: HistoryMessageDto[];
}

@Controller("api/v1/public/chat")
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post()
  async create(
    @Body() body: PublicChatRequestDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response
  ) {
    const origin = request.get("origin");
    if (origin && !getAllowedOrigins().has(origin)) {
      throw new ForbiddenException("허용되지 않은 Origin입니다.");
    }
    const clientId = clientKey(request.socket.remoteAddress, request.header("x-real-ip"));
    const abortController = new AbortController();
    const abortOnClose = () => {
      if (!response.writableEnded) abortController.abort();
    };
    response.on("close", abortOnClose);
    try {
      return await this.chatService.reply(
        body.question,
        body.history ?? [],
        clientId,
        abortController.signal
      );
    } finally {
      response.off("close", abortOnClose);
    }
  }
}

export function getAllowedOrigins(): Set<string> {
  const configured = process.env.CHAT_ALLOWED_ORIGINS;
  if (configured) {
    return new Set(configured.split(",").map((origin) => origin.trim()).filter(Boolean));
  }
  if (process.env.NODE_ENV === "production") {
    return new Set(["https://hyun-git.github.io"]);
  }
  return new Set(["http://localhost:4000", "http://127.0.0.1:4000"]);
}
