# AGENTS.md

Instructions for AI coding agents working in this repository. This file holds the rules that apply everywhere; topic guides in [`docs/agents/`](docs/agents/) go deeper — read the one that matches the area you are changing before you edit it.

## Project overview

Production-ready **ElysiaJS** backend template on **Bun**, **TypeScript**, **Prisma** and **Docker**.

- Entry point: `src/index.ts` → `HttpServer` in `src/server/index.ts`
- Modules: `src/modules/<feature>/`, mounted from `src/modules/routes.registry.ts` (auto-generated from `src/modules/*/routes.ts`)
- Scheduled jobs: `src/schedules/index.ts`
- API docs: OpenAPI UI at `/help` · default port `3131`

| Layer | Choice |
| --- | --- |
| Runtime / package manager | Bun (never npm, pnpm or yarn) |
| HTTP framework | Elysia (latest) — follow [Elysia best practices](https://elysiajs.com/essential/best-practice.html) |
| Validation | Elysia `t` schemas (`src/models/schemas/`) |
| Database | PostgreSQL via Prisma 7 (`prisma.config.ts`) |
| Auth | JWT (`jose`) + `@elysiajs/bearer` |
| Observability | OpenTelemetry (`src/infra/telemetry/`) + Sentry (`src/infra/sentry/`) |
| Integrations | Kafka, Redis, Resend, Llama/Ollama (`src/infra/<name>/`) |
| Real-time / cron | Elysia `.ws()` · `@elysia/cron` |
| Container | Docker (`docker-compose.yaml`, `docker/<service>/`), Caddy in front for HTTPS |

## Commands

```bash
bun install                     # also links the kavoru CLI (postinstall)
bun run dev                     # prisma generate + hot reload
bun test                        # all tests; bun test __tests__/<file>.test.ts for one
bun run typecheck               # tsc --noEmit
bun run routes:list             # every registered route (add --markdown for a table)
bun run routes:registry         # regenerate src/modules/routes.registry.ts
./kavoru module <name>          # scaffold a CRUD module (.\kavoru.cmd on Windows)
./kavoru repository <name>      # scaffold a Prisma model + repository
bunx prisma generate            # regenerate the Prisma client
bunx --bun prisma db push       # sync schema to local Postgres
docker compose up --build       # full stack
bun run otel:view               # local trace UI on :4318
bun run sentry:spotlight        # local Sentry UI on :8969
bun run build                   # compile binary (build:docker for linux-x64)
```

Copy `.env.example` to `.env` before host dev. In the `test` env every integration (Kafka, Redis, Llama, Resend, Sentry) is disabled, so tests need no infrastructure.

## Architecture

```
src/
├── index.ts            # process entry, infra start/stop, graceful shutdown
├── server/index.ts     # HttpServer: registerModules → schedules
├── config/             # env loading (env.ts) + app config
├── modules/            # feature modules: routes.ts / service.ts / types.ts
│   ├── index.ts        # global plugins, registry mount, 404 catch-all
│   └── routes.registry.ts  # GENERATED — never edit by hand
├── middleware/         # auth, response envelope
├── models/schemas/     # Elysia t.* schemas (single source of types)
├── models/errors/      # AppError + HTTP error helpers
├── infra/              # auth, prisma, kafka, redis, resend, llama, telemetry, sentry
├── schedules/          # all cron jobs
├── common/logger.ts    # the only logger
└── constants/
__tests__/              # bun:test suites (*.test.ts)
scripts/                # kavoru CLI, scaffolders, route registry/list
```

**Request flow:** `registerModules` applies Sentry → OpenTelemetry → OpenAPI → CORS → `responseMiddleware`, mounts every module in the registry, and ends with `app.all("/*")` returning a 404 envelope. Register new global plugins *after* Sentry/OTEL and never mount routes before them.

| Layer | Location | Responsibility |
| --- | --- | --- |
| Controller | `modules/<feature>/routes.ts` | Routing, validation hooks, thin handlers |
| Service | `modules/<feature>/service.ts` or `infra/` | Business logic, no Elysia `Context` |
| Types | `modules/<feature>/types.ts` | Feature types (often `export namespace Feature {}`) |
| Model | `models/schemas/` | Types + runtime validation |
| Middleware | `middleware/` | Cross-cutting plugins (auth, response) |

## Core conventions

**Controllers** — one Elysia instance per module with `name`, `prefix` and OpenAPI `tags`. Handlers destructure context, call a service, return data. Never pass the whole `Context` into a service.

```typescript
export default new Elysia({ name: "users", prefix: "/users", tags: ["Users"] })
  .get("/:id", ({ params: { id } }) => UserService.findById(id));
```

**Services** — `abstract class` with `static` methods when stateless; no Elysia/HTTP imports beyond `status`. Throw `status(<code>, "<message>")` (`src/models/errors/http-error.ts`) for intentional HTTP errors, `throw new Error()` for faults (Sentry reports those), `AppError` for startup/config failures.

**Schemas** — define in `src/models/schemas/` with `t.*`, derive types with `typeof schema.static`, wire via `body` / `query` / `params`. No duplicate interfaces. Do **not** put route-level `response` schemas on handlers returning plain data: `responseMiddleware` wraps output, so validation would run against the wrong shape.

**Responses** — return plain data; `responseMiddleware` wraps it:

```json
{ "status": 200, "success": true, "data": {}, "timestamp": "ISO-8601", "path": "/route" }
{ "status": 404, "success": false, "error": { "code": "404", "message": "Not Found" }, "timestamp": "ISO-8601", "path": "/x" }
```

`success` mirrors the status (< 400). Return a raw `Response` only to bypass the envelope on purpose.

**Middleware** — named plugins (`new Elysia({ name })`), `.as("scoped")` for request-scoped ones. **Auth** — protected routes `.use(authMiddleware)` and read `{ user }`; token checks live in `src/infra/auth/service.ts`.

**Environment variables** — only through `src/config/env.ts`: extend `envSchema`, map into the returned config, update `.env.example`. Production values are secrets/variables of the same name on the GitHub `prod` environment ([deploy guide](docs/agents/deploy.md)). Use `format: "uri"` (not `"url"`) for endpoint values with paths. Never read `process.env` / `Bun.env` elsewhere (exception: `prisma.config.ts`).

**Logging** — `logger` from `src/common/logger.ts`; no `console.log` in `src/`.

**Lifecycle** — no request-scoped data on module-level singletons; close watchers, timers, connections and registries on shutdown (`src/index.ts`); `unref()` background watchers.

## Topic guides

| Read before touching | Guide |
| --- | --- |
| `docker-compose.yaml`, `docker/` | [docs/agents/docker.md](docs/agents/docker.md) |
| `.github/workflows/`, `docker-compose.deploy.yml`, production deploys | [docs/agents/deploy.md](docs/agents/deploy.md) |
| `src/infra/telemetry/`, `src/infra/sentry/`, logger, plugin order | [docs/agents/observability.md](docs/agents/observability.md) |
| `src/infra/{kafka,redis,resend,llama}/`, a new external service | [docs/agents/integrations.md](docs/agents/integrations.md) |
| `.ws()` routes, `src/modules/realtime/` | [docs/agents/websocket.md](docs/agents/websocket.md) |
| `src/schedules/` | [docs/agents/cron.md](docs/agents/cron.md) |
| `prisma.config.ts`, `src/infra/prisma/` | [docs/agents/prisma.md](docs/agents/prisma.md) |
| `__tests__/` | [docs/agents/testing.md](docs/agents/testing.md) |
| New modules, `scripts/`, `bin/`, the `kavoru` CLI | [docs/agents/cli.md](docs/agents/cli.md) |

## Boundaries

Do **not**:

- Commit `.env` or secrets, or read the real `.env` (use `.env.example`).
- Hand-edit `src/modules/routes.registry.ts` or `src/infra/prisma/generated/`.
- Pass the Elysia `Context` into services, or duplicate interfaces next to schemas.
- Add custom tracing/logging middleware — OTEL spans already cover requests.
- Define cron jobs in `routes.ts`, or run `prisma db pull` / `migrate dev` in the Dockerfile.
- Touch unrelated files for a scoped fix, or commit / open PRs unless asked.

Do:

- Match the nearest module's import style (`import Elysia from "elysia"` vs named).
- Keep diffs minimal; add or update tests with behaviour changes.
- Update this file and the matching topic guide when you change a convention, a command or a route.

## Verification

Before calling work done:

1. `bun test` passes.
2. `bun run typecheck` reports no errors in files you touched.
3. Routes changed → `bun run routes:list` shows them; spot-check with `bun run dev` + a request, and at `/help`.
4. Errors → envelope has `success: false` and an `error` object for status ≥ 400.
5. Telemetry, Prisma or Docker changes → the checks in the matching topic guide.

## Current endpoints

Regenerate with `bun run routes:list --markdown` after changing routes.

| Method | Path | Module | Notes |
| --- | --- | --- | --- |
| GET | `/healthz` | health | Liveness |
| GET | `/healthz/error` | health | Throws, to exercise Sentry/OTEL error paths |
| POST | `/healthz/echo` | health | Echo body |
| GET | `/healthz/caddy/ask` | caddy | On-demand TLS check (`?domain=`): 200 if in `CADDY_ALLOWED_DOMAINS`, else 403 |
| POST | `/signin` | signin | Returns JWT |
| GET | `/protected` | protected | Requires Bearer token |
| GET | `/kafka/status` | kafka | Enabled flag + last consumed message |
| POST | `/kafka/publish` | kafka | Publish example message |
| GET | `/llama/status` | llama | Enabled flag, model, URL |
| POST | `/llama/chat` | llama | `{ "message" }` → model reply |
| GET | `/redis/status` | redis | Enabled flag + connection state |
| GET | `/redis` | redis | List keys (`?pattern=&limit=`) |
| GET | `/redis/:key` | redis | Get value |
| POST | `/redis` | redis | Set key (`key`, `value`, optional `ttlSeconds`) |
| PUT | `/redis/:key` | redis | Update value |
| DELETE | `/redis/:key` | redis | Delete key |
| GET | `/realtime/stats` | realtime | Active WebSocket connections |
| WS | `/realtime/ws` | realtime | Validated echo (`?room=` optional) |
| GET | `/help` | — | OpenAPI UI (also `GET /help/json`) |
| ALL | `/*` | — | 404 envelope |

Human-oriented setup docs: `README.md`.
