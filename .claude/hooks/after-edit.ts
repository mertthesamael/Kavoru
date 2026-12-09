// PostToolUse (Edit|Write|MultiEdit): keeps generated artifacts in sync and flags
// convention slips right after the edit, while the context is fresh.
import { existsSync, readFileSync } from "fs";
import path from "path";
import { feedback, projectDir, readInput, relativePath, run } from "./lib";

const input = await readInput();
const rel = relativePath(input.tool_input?.file_path);
if (!rel || !existsSync(path.join(projectDir, rel))) process.exit(0);

const notes: string[] = [];
const read = (p: string) => readFileSync(path.join(projectDir, p), "utf8");

// 1. A new module's routes.ts is not in the registry yet → regenerate it.
const routeMatch = rel.match(/^src\/modules\/([^/]+)\/routes\.ts$/);
if (routeMatch) {
  const registry = existsSync(path.join(projectDir, "src/modules/routes.registry.ts"))
    ? read("src/modules/routes.registry.ts")
    : "";
  if (!registry.includes(`"./${routeMatch[1]}/routes"`)) {
    const result = run(["bun", "run", "scripts/generate-route-registry.ts"]);
    notes.push(
      result.ok
        ? `Registered new module "${routeMatch[1]}" in src/modules/routes.registry.ts. Add it to the endpoint table in AGENTS.md (bun run routes:list --markdown).`
        : `Could not regenerate the route registry:\n${result.output}`,
    );
  }
}

// 2. Prisma schema changed → regenerate the client so types line up.
if (/^src\/infra\/prisma\/schemas\/.+\.prisma$/.test(rel)) {
  const result = run(["bunx", "prisma", "generate"], 180_000);
  if (!result.ok) notes.push(`\`bunx prisma generate\` failed after editing ${rel}:\n${result.output.slice(-2000)}`);
}

// 3. console.log in application code.
if (rel.startsWith("src/") && rel.endsWith(".ts") && rel !== "src/common/logger.ts") {
  const lines = read(rel).split("\n");
  const hits = lines
    .map((line, i) => ({ line, n: i + 1 }))
    .filter(({ line }) => /\bconsole\.log\(/.test(line) && !line.trim().startsWith("//"));
  if (hits.length) {
    notes.push(
      `${rel} uses console.log on line(s) ${hits.map((h) => h.n).join(", ")}. Use \`logger\` from src/common/logger.ts instead.`,
    );
  }
}

// 4. Env schema keys missing from .env.example.
if (rel === "src/config/env.ts" && existsSync(path.join(projectDir, ".env.example"))) {
  const schemaBlock = read(rel).match(/const envSchema = t\.Object\(\{([\s\S]*?)\n\}\);/)?.[1] ?? "";
  const keys = [...schemaBlock.matchAll(/^\s{2}([A-Z][A-Z0-9_]*):/gm)].map((m) => m[1]);
  const example = read(".env.example");
  const missing = keys.filter((key) => key !== "NODE_ENV" && !new RegExp(`^#?\\s*${key}=`, "m").test(example));
  if (missing.length) {
    notes.push(
      `These env vars are in envSchema but not in .env.example: ${missing.join(", ")}. Add each (commented out if optional) with a one-line description.`,
    );
  }
}

if (notes.length) feedback(notes.join("\n\n"));
