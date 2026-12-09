// Stop: when TypeScript under src/, __tests__/ or scripts/ changed, run the test
// suite and a typecheck before Claude finishes. Type errors count only in changed
// files, so pre-existing errors elsewhere never block. Fires at most once per stop
// (stop_hook_active), so it cannot loop.
import { feedback, readInput, run } from "./lib";

const input = await readInput();
if (input.stop_hook_active) process.exit(0);

const status = run(["git", "status", "--porcelain", "--untracked-files=all"]);
if (!status.ok) process.exit(0);

const changed = status.stdout
  .split("\n")
  .filter(Boolean)
  .map((line) => line.slice(3).trim().replace(/^"|"$/g, ""))
  .map((file) => (file.includes(" -> ") ? file.split(" -> ")[1] : file))
  .filter((file) => /^(src|__tests__|scripts)\/.+\.ts$/.test(file));

if (changed.length === 0) process.exit(0);

const problems: string[] = [];

const tests = run(["bun", "test"], 180_000);
if (!tests.ok) {
  const failures = tests.output
    .split("\n")
    .filter((line) => /\(fail\)|^error:|^\s+at .*__tests__/.test(line))
    .slice(0, 30)
    .join("\n");
  const summary = tests.output.split("\n").filter((line) => /^\s*\d+ (pass|fail)/.test(line)).join(", ");
  problems.push(`bun test failed (${summary || "see output"}):\n${failures || tests.output.slice(-2000)}`);
}

const types = run(["bunx", "tsc", "--noEmit", "-p", "."], 180_000);
if (!types.ok) {
  const relevant = types.output
    .split("\n")
    .filter((line) => changed.some((file) => line.replaceAll("\\", "/").startsWith(file + "(")));
  if (relevant.length) problems.push(`Type errors in files you changed:\n${relevant.slice(0, 30).join("\n")}`);
}

if (problems.length) {
  feedback(
    `Verification hook (.claude/hooks/stop-verify.ts) found problems with the current changes:\n\n${problems.join("\n\n")}\n\nFix them, or tell the user plainly why they remain.`,
  );
}
