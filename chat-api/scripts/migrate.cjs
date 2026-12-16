const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { Pool } = require("pg");
const { loadLocalEnvironment } = require("../dist/local-env.js");

async function main() {
  loadLocalEnvironment();
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) throw new Error("DATABASE_URL is required.");

  const sslSetting = (process.env.DATABASE_SSL ?? "false").toLowerCase();
  if (sslSetting !== "true" && sslSetting !== "false") {
    throw new Error("DATABASE_SSL must be true or false.");
  }

  const pool = new Pool({
    connectionString,
    max: 1,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 5_000,
    ssl: sslSetting === "true" ? { rejectUnauthorized: true } : undefined
  });
  try {
    const migration = readFileSync(
      resolve(__dirname, "../migrations/001_personal_chat_knowledge.sql"),
      "utf8"
    );
    await pool.query(migration);
    console.log("Personal chat knowledge schema is ready.");
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  const code = error && typeof error === "object" && "code" in error
    ? String(error.code)
    : "unknown";
  console.error(`Database migration failed (code ${code}).`);
  process.exitCode = 1;
});
