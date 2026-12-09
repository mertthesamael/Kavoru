---
paths:
  - "scripts/**/*.ts"
  - "bin/**"
  - "kavoru"
  - "kavoru.cmd"
---

# CLI and scripts

Read `docs/agents/cli.md`. Scripts must work on Windows (cmd/PowerShell) and POSIX shells — normalise `\` to `/` in paths. CLI changes need matching tests in `__tests__/kavoru-cli.test.ts`, `generate-module.test.ts` or `generate-repository.test.ts`.
