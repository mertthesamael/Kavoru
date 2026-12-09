# Project CLI (`kavoru`) and scaffolding

Read this when adding modules or repositories, or touching `bin/`, `scripts/` or the root `kavoru` / `kavoru.cmd` shims.

## Running it

| Entry | Example |
| --- | --- |
| `./kavoru` | Git Bash / macOS / Linux, from the project root |
| `.\kavoru.cmd` | Windows cmd / PowerShell |
| `bun run link-cli` | Writes `~/.bun/bin/kavoru` → `bin/kavoru.js` (also runs on `postinstall`) |
| `bunx kavoru@latest` | Global initializer CLI; delegates to project scripts |

| Command | Result |
| --- | --- |
| `kavoru module <name> [--force]` | CRUD module scaffold (`routes.ts`, `service.ts`, `types.ts`) + `src/models/schemas/<name>.ts` + regenerated `routes.registry.ts` |
| `kavoru repository <name>` | `src/infra/prisma/schemas/<name>.prisma` + `repositories/<name>.ts` + `prisma generate` (postgres only) |
| `kavoru --help` / `--version` | Help / package version |

Implementation: `scripts/kavoru-cli.ts` (commands), `scripts/generate-module.ts`, `scripts/generate-repository.ts`, `scripts/link-cli.ts`, `scripts/generate-route-registry.ts`.

## Adding a module by hand

1. Create `src/modules/<feature>/routes.ts` exporting an `Elysia` instance (default or named export).
2. Add `service.ts` once handlers grow beyond trivial logic; `types.ts` for feature types.
3. Add schemas under `src/models/schemas/<feature>.ts`.
4. Regenerate the registry: `bun run routes:registry`. (The dev watcher and the Claude Code after-edit hook also do this when a new `routes.ts` appears.)
5. Check the route with `bun run routes:list` and at `/help`.

Reference implementations: `src/modules/health/` (simple), `src/modules/signin/` (auth + service), `src/modules/protected/` (protected routes), `src/modules/kafka/`, `src/modules/redis/`, `src/modules/llama/` (integrations), `src/modules/realtime/` (WebSocket).

## Route registry

`src/modules/routes.registry.ts` is generated from `src/modules/*/routes.ts` — never edit it by hand. `bun run build:docker` regenerates it before compiling.
