@AGENTS.md

## Claude Code harness

AGENTS.md above is the shared source of truth for every coding agent. This section covers what only Claude Code adds on top of it; everything lives in `.claude/`.

**Path rules** (`.claude/rules/`) load automatically when you read or edit matching files, and point you at the right topic guide. Still read the guide itself before a non-trivial change in that area.

**Skills** (`.claude/skills/`) — use them instead of improvising these workflows:

| Skill | Use for |
| --- | --- |
| `/new-module <name>` | A new feature module (CLI scaffold + conventions + tests) |
| `/add-integration <name>` | A new external service under `src/infra/` |
| `/add-env-var <NAME>` | A new configuration value |
| `/add-cron-job <name>` | A scheduled task |
| `/prisma-model <name>` | A new Prisma model + repository |
| `/verify` | Full verification pass, including booting the server and hitting routes |
| `/sync-agent-docs` | Bring AGENTS.md and `docs/agents/` back in line with the code |

**Subagents** (`.claude/agents/`):

- `convention-reviewer` — read-only review of the current diff against AGENTS.md. Run it before reporting a feature as done.
- `test-writer` — writes `bun:test` suites that follow `docs/agents/testing.md`.

**Hooks** (`.claude/settings.json` → `.claude/hooks/*.ts`, run with Bun):

- *SessionStart* reports missing `node_modules`, Prisma client or `.env`.
- *PreToolUse* blocks edits to generated files (`routes.registry.ts`, `src/infra/prisma/generated/`), `bun.lock` and real `.env` files.
- *PostToolUse* regenerates the route registry when a new `routes.ts` appears, runs `prisma generate` after `.prisma` edits, flags `console.log` in `src/`, and flags env vars missing from `.env.example`.
- *Stop* runs `bun test` and a typecheck limited to the files you changed, and sends failures back before you finish. Fix them rather than working around the hook. Pre-existing type errors in untouched files are ignored on purpose.

If a hook blocks you, its message says what to do instead. Do not edit `.claude/settings.json` or the hooks to get past one; ask the user.
