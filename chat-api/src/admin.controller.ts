import { Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { AdminAuthGuard } from "./admin-auth.guard";
import { AdminKnowledgeService, assertEmptyReindexBody } from "./admin-knowledge.service";

@Controller()
export class AdminHealthController {
  @Get("health")
  health() {
    return { status: "ok", service: "admin" };
  }
}

@Controller("api/v1/admin")
@UseGuards(AdminAuthGuard)
export class AdminController {
  constructor(private readonly knowledge: AdminKnowledgeService) {}

  @Post("knowledge/reindex")
  async reindex(@Req() request: Request) {
    assertEmptyReindexBody(request.body);
    return this.knowledge.reindexPublicKnowledge();
  }
}
