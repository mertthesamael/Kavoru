---
paths:
  - "src/infra/**/*.ts"
  - "src/index.ts"
  - "src/server/**/*.ts"
---

# Infrastructure and lifecycle

- Read `docs/agents/integrations.md` before changing Kafka, Redis, Resend or Llama, and use `/add-integration` for a new service.
- Telemetry or Sentry: read `docs/agents/observability.md`. Fix span shaping in `bun-otlp-exporter.ts`, never with lifecycle plugins; never use `@opentelemetry/exporter-trace-otlp-http` directly.
- Prisma: read `docs/agents/prisma.md`; never edit `src/infra/prisma/generated/`.
- Integrations are off in the `test` env and gate behaviour on `is<Name>Enabled()`.
- Anything that opens a connection, timer or watcher must be closed in `shutdown()` in `src/index.ts`.
- Config comes from `config.env.*`, never from `process.env` / `Bun.env` directly.
