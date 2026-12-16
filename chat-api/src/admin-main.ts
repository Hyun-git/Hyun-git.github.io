import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { json } from "express";
import { AdminModule } from "./admin.module";
import { assertAdminTokenConfigured } from "./admin-auth.guard";
import { loadLocalEnvironment } from "./local-env";

async function bootstrap(): Promise<void> {
  loadLocalEnvironment();
  assertAdminTokenConfigured();
  const app = await NestFactory.create(AdminModule, { bodyParser: false });
  app.enableShutdownHooks();
  app.use(json({ limit: "16kb" }));
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true
    })
  );
  const port = Number.parseInt(process.env.ADMIN_PORT ?? process.env.PORT ?? "3002", 10);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error("ADMIN_PORT must be a valid TCP port.");
  }
  const host = process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1";
  await app.listen(port, host);
}

void bootstrap();
