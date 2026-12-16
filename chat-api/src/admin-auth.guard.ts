import { createHash, timingSafeEqual } from "node:crypto";
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException
} from "@nestjs/common";

const MIN_ADMIN_TOKEN_LENGTH = 32;

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function isValidAdminAuthorization(
  authorization: string | undefined,
  expectedToken: string | undefined
): boolean {
  if (!expectedToken || expectedToken.length < MIN_ADMIN_TOKEN_LENGTH || !authorization) return false;
  const match = /^Bearer\s+([^\s]+)$/iu.exec(authorization);
  if (!match) return false;
  return timingSafeEqual(digest(match[1]), digest(expectedToken));
}

export function assertAdminTokenConfigured(env: NodeJS.ProcessEnv = process.env): void {
  if ((env.ADMIN_API_TOKEN ?? "").length < MIN_ADMIN_TOKEN_LENGTH) {
    throw new Error("ADMIN_API_TOKEN must contain at least 32 characters before starting the admin API.");
  }
}

@Injectable()
export class AdminAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      headers?: { authorization?: string | string[] };
    }>();
    const authorization = request.headers?.authorization;
    if (
      typeof authorization !== "string" ||
      !isValidAdminAuthorization(authorization, process.env.ADMIN_API_TOKEN)
    ) {
      throw new UnauthorizedException("Unauthorized.");
    }
    return true;
  }
}
