---
paths:
  - "src/modules/**/*.ts"
  - "src/models/schemas/**/*.ts"
  - "src/middleware/**/*.ts"
---

# Modules, schemas, middleware

- Controllers stay thin: destructure context → call a static service method → return plain data. Never pass `Context` into a service.
- Every module instance sets `name`, `prefix` and `tags`. Export it as default or named.
- Throw `status(code, message)` for intentional HTTP errors; `throw new Error()` only for real faults.
- No route-level `response` schemas on handlers returning plain data — the envelope middleware would fail validation.
- Types come from schemas (`typeof schema.static`); no parallel interfaces.
- `src/modules/routes.registry.ts` is generated. A new `routes.ts` triggers regeneration automatically; otherwise run `bun run routes:registry`.
- Changing routes means updating the endpoint table in AGENTS.md (`bun run routes:list --markdown`) and adding or adjusting tests.
- New module? Use `/new-module` — details in `docs/agents/cli.md`. WebSocket routes: `docs/agents/websocket.md`.
