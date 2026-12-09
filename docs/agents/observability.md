# Observability: OpenTelemetry, Sentry, logging

Read this when touching `src/infra/telemetry/`, `src/infra/sentry/`, `src/common/logger.ts`, or the plugin order in `src/modules/index.ts`.

## Plugin order

`registerModules` applies **Sentry**, then **OpenTelemetry**, then OpenAPI, CORS and the response envelope. Register new global plugins **after** `withSentry` / `withOpenTelemetry` so they are part of trace spans. Never register routes before the observability plugins — unmatched routes used to produce broken traces.

## OpenTelemetry

- Wired in `src/infra/telemetry/index.ts` via `@elysiajs/opentelemetry`.
- Uses `BunOtlpTraceExporter` (`src/infra/telemetry/bun-otlp-exporter.ts`) because the default Node OTLP HTTP exporter can hang under Bun.
- At export time, `BunOtlpTraceExporter` normalizes spans for otel-dev:
  - Renames `GET /*` / orphan `Request` spans to `GET /actual-path` using `url.path`.
  - Marks span status **ERROR** when `http.response.status_code >= 400` (the Elysia plugin only marks 5xx).
- Spans are created per request (Root, Request, Parse, Handle, …) by the plugin — do **not** add request-logging middleware.
- The catch-all in `src/modules/index.ts` gives 404s a full span tree; the exporter fixes their name and status.
- Enabled in development by default (`http://localhost:4318/v1/traces`) unless `OTEL_EXPORTER_OTLP_ENDPOINT` is set to empty.
- Local viewing: `bun run otel:view` (terminal 1) + `bun run dev` (terminal 2). Traces appear under `OTEL_SERVICE_NAME` (`kavoru`) within ~1s. Span title uses the route (e.g. `GET /healthz/`).
- Visiting `/help` also traces `GET /help/json`. URL hash fragments never appear in spans.
- Docker alternative: `docker compose up -d otel`.

Do **not** use `@opentelemetry/exporter-trace-otlp-http` directly — use `BunOtlpTraceExporter`. Do **not** add lifecycle plugins to patch span names/status; fix export shaping in `bun-otlp-exporter.ts` instead.

## Sentry

- Wired in `src/infra/sentry/index.ts` via `@sentry/elysia` (alpha SDK). `initSentry()` runs in `src/index.ts` before the server starts; `withSentry` is the first plugin.
- **Spotlight (local):** on in development by default (`SENTRY_SPOTLIGHT`). Uses placeholder DSN `https://spotlight@local/0` when `SENTRY_DSN` is unset; events stay on the machine.
- **Cloud:** set `SENTRY_DSN` to also send to sentry.io.
- Disabled in `test`, and when `SENTRY_SPOTLIGHT=false` with no DSN.
- Captures real **`Error`** instances on **5xx** (or unset status). Does **not** capture `throw status(...)` (`ElysiaCustomStatusResponse`). Use `throw new Error(...)` for faults you want reported and `status()` / `NotAuthorizedError()` for intentional HTTP responses.
- Request tracing uses Sentry spans — separate from OTLP traces. Both can run together.
- `flushSentry()` runs on `SIGINT` / `SIGTERM`.
- Local viewing: `bun run sentry:spotlight` + `bun run dev`, UI at http://localhost:8969 (or `docker compose up -d spotlight`).

## Logging

Use `logger` from `src/common/logger.ts`. No ad-hoc `console.log` in production paths (a Claude Code hook flags them under `src/`).

## Verify telemetry changes

Run `bun run otel:view`, hit a route, and confirm the trace name and status in the UI — 4xx must show **ERROR**, not OK. `__tests__/bun-otlp-exporter.test.ts` and `__tests__/sentry.test.ts` cover the exporter and Sentry wiring.
