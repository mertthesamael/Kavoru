// PreToolUse (Edit|Write|MultiEdit|NotebookEdit): blocks edits to generated files,
// the lockfile and real env files, and says what to do instead.
import { feedback, readInput, relativePath } from "./lib";

const input = await readInput();
const rel = relativePath(input.tool_input?.file_path);
if (!rel) process.exit(0);

const rules: { test: (p: string) => boolean; reason: string }[] = [
  {
    test: (p) => p === "src/modules/routes.registry.ts",
    reason:
      "src/modules/routes.registry.ts is generated from src/modules/*/routes.ts. Create or edit the module's routes.ts and run `bun run routes:registry` instead.",
  },
  {
    test: (p) => p.startsWith("src/infra/prisma/generated/"),
    reason:
      "src/infra/prisma/generated/ is the generated Prisma client. Edit src/infra/prisma/schemas/*.prisma and run `bunx prisma generate` instead.",
  },
  {
    test: (p) => p === "bun.lock",
    reason: "bun.lock is managed by Bun. Use `bun add` / `bun remove` / `bun install` instead of editing it.",
  },
  {
    test: (p) => /^\.env(\..+)?$/.test(p) && p !== ".env.example",
    reason:
      "Real .env files hold local secrets and are off limits. Put new variables in .env.example and src/config/env.ts, and tell the user what to add to their own .env.",
  },
];

const hit = rules.find((rule) => rule.test(rel));
if (hit) feedback(`Blocked edit to ${rel}: ${hit.reason}`);
