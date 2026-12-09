// SessionStart: prints a short readiness report; stdout becomes session context.
import { existsSync } from "fs";
import path from "path";
import { projectDir, run } from "./lib";

const has = (p: string) => existsSync(path.join(projectDir, p));
const lines: string[] = [];

const branch = run(["git", "branch", "--show-current"]);
const dirty = run(["git", "status", "--porcelain"]);
if (branch.ok) {
  const count = dirty.output ? dirty.output.split("\n").length : 0;
  lines.push(`Git: on ${branch.output || "(detached)"}, ${count} uncommitted change(s).`);
}
if (!has("node_modules")) lines.push("node_modules is missing: run `bun install` before tests or typecheck.");
if (!has("src/infra/prisma/generated")) lines.push("Prisma client not generated: run `bunx prisma generate` (typecheck fails without it).");
if (!has(".env")) lines.push("No root .env: host dev uses defaults; the user can copy .env.example to .env if needed.");

if (lines.length) console.log(`Kavoru harness:\n- ${lines.join("\n- ")}`);
