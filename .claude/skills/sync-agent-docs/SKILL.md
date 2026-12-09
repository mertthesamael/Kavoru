---
name: sync-agent-docs
description: Bring AGENTS.md, CLAUDE.md and docs/agents/ back in line with the code — endpoint table, env vars, integrations, commands, Docker services. Use after features land, when docs look stale, or when asked to update agent docs.
---

# Sync the agent docs with the code

These docs are what every coding agent relies on, so drift is a real cost. Compare each item against the code and fix only what is wrong.

1. **Endpoints.** Run `bun run routes:list --markdown`. Update "Current endpoints" in AGENTS.md: add missing rows, drop removed ones, keep the existing Notes, and write notes for new rows by reading the handler.
2. **Env vars.** Compare the keys of `envSchema` in `src/config/env.ts` with `.env.example` and the variables named in `docs/agents/integrations.md` / `observability.md`.
3. **Integrations.** Every folder under `src/infra/` that talks to an external service has a section in `docs/agents/integrations.md` and a tech-stack row in AGENTS.md.
4. **Docker.** Services in `docker-compose.yaml` match the tree and port table in `docs/agents/docker.md`.
5. **Commands.** Scripts in `package.json` that agents use match the Commands block in AGENTS.md.
6. **Tests.** The suite table in `docs/agents/testing.md` matches the files in `__tests__/`.
7. **Harness.** Skills in `.claude/skills/`, subagents in `.claude/agents/` and hooks in `.claude/settings.json` match the lists in CLAUDE.md.
8. **Size.** Keep AGENTS.md lean. Detail belongs in a topic guide with a link from the table, not in the root file.

Report what changed, file by file. Do not touch application code.
