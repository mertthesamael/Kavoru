// Shared helpers for Claude Code hooks. Hooks run as `bun .claude/hooks/<name>.ts`
// with the hook payload as JSON on stdin. Exit 0 = continue, exit 2 = block / send
// stderr back to Claude (meaning depends on the event).
import path from "path";

export type HookInput = {
  hook_event_name?: string;
  cwd?: string;
  tool_name?: string;
  tool_input?: { file_path?: string; content?: string; new_string?: string; edits?: { new_string?: string }[] };
  stop_hook_active?: boolean;
};

export const projectDir = path.resolve(
  process.env.CLAUDE_PROJECT_DIR ?? path.join(import.meta.dir, "..", ".."),
);

export async function readInput(): Promise<HookInput> {
  const raw = await Bun.stdin.text();
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw) as HookInput;
  } catch {
    return {};
  }
}

/** Project-relative path with forward slashes, or null when outside the project. */
export function relativePath(filePath: string | undefined): string | null {
  if (!filePath) return null;
  const rel = path.relative(projectDir, path.resolve(projectDir, filePath)).replaceAll("\\", "/");
  if (rel.startsWith("..") || path.isAbsolute(rel)) return null;
  return rel;
}

/** Ends the hook with exit 2, sending `message` to Claude. */
export function feedback(message: string): never {
  process.stderr.write(message.trim() + "\n");
  process.exit(2);
}

export function run(cmd: string[], timeoutMs = 120_000) {
  const result = Bun.spawnSync({
    cmd,
    cwd: projectDir,
    stdout: "pipe",
    stderr: "pipe",
    timeout: timeoutMs,
    env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" },
  });
  const stdout = result.stdout.toString();
  return {
    ok: result.exitCode === 0,
    /** Untrimmed stdout, for column-sensitive output such as `git status --porcelain`. */
    stdout,
    output: (stdout + result.stderr.toString()).trim(),
  };
}
