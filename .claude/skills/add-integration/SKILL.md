---
name: add-integration
description: Add a new external service integration (queue, cache, API, AI model, email, storage) under src/infra/ following the Kafka/Redis/Llama pattern, with env flags, lifecycle, optional status module, Docker service and tests.
argument-hint: <service-name> [client library or API]
---

# New integration: $ARGUMENTS

Read `docs/agents/integrations.md` — the "shared pattern" table is the checklist. Pick the closest existing integration as a template:

- persistent connection with start/stop → `src/infra/redis/` or `src/infra/kafka/`
- stateless HTTP API → `src/infra/llama/` (fetch) or `src/infra/resend/` (SDK, no HTTP module)

Steps:

1. **Library.** If an SDK is needed, `bun add <package>` (never npm/yarn/pnpm). Prefer `fetch` for a small HTTP API.
2. **Config.** Run `/add-env-var` for `<NAME>_ENABLED` plus connection vars. Resolve the flag with `resolveInfraEnabled()` and expose `config.env.<name>.{enabled,…}` with sensible development defaults.
3. **Infra folder** `src/infra/<name>/`: `client.ts` (lazy singleton), `index.ts` (`is<Name>Enabled()`, `get<Name>Status()`, lifecycle functions), `types.ts`. Errors from the client are plain `Error`.
4. **Lifecycle.** Persistent connections: start after `server.start()` and stop in `shutdown()` in `src/index.ts`, guarded by the enabled flag so a disabled integration is a no-op.
5. **HTTP module** (if the user wants one): `/new-module <name>` with `GET /<name>/status` plus feature routes. The service throws `status(503, "<Name> is disabled")` when off and maps upstream failures to 502.
6. **Docker** (if it runs locally): `docker/<name>/Dockerfile` (+ `.env`), a compose service with a healthcheck where possible, an in-compose URL in `docker/app/.env`, `depends_on` on `app`, and the port table in `docs/agents/docker.md`.
7. **Tests** `__tests__/<name>.test.ts`: in the test env the integration is disabled — assert the status route and the 503 envelope (see `__tests__/llama.test.ts`). Unit-test pure helpers directly.
8. **Docs.** Add a section to `docs/agents/integrations.md`, a row to the tech-stack table in AGENTS.md, and the routes to "Current endpoints".
9. **Verify** with `/verify`.
