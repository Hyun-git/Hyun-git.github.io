import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Load a small, local-only .env file without overwriting values supplied by
 * the process environment. Production configuration should come from the host.
 */
export function loadLocalEnvironment(): void {
  if (process.env.NODE_ENV === "production") return;

  let contents: string;
  try {
    contents = readFileSync(resolve(process.cwd(), ".env"), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }

  for (const line of contents.split(/\r?\n/u)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/u.exec(line);
    if (!match) continue;

    const [, name, rawValue] = match;
    if (process.env[name] !== undefined) continue;

    let value = rawValue;
    if (
      (value.startsWith("\"") && value.endsWith("\"")) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/u, "").trim();
    }
    process.env[name] = value;
  }
}
