# Infrastructure integrations: Kafka, Redis, Resend, Llama

Read this when touching `src/infra/<integration>/`, the matching module, or adding a new external service.

## The shared pattern

Every integration follows the same shape — copy it for new ones:

| Piece | Where | Notes |
| --- | --- | --- |
| Env vars | `src/config/env.ts` | `<NAME>_ENABLED` + connection vars; resolved via `resolveInfraEnabled()` (always off in `test`; on in development by default; on elsewhere when explicitly configured) |
| Client | `src/infra/<name>/client.ts` | Lazy singleton or connection handle |
| Facade | `src/infra/<name>/index.ts` | `is<Name>Enabled()`, `get<Name>Status()`, lifecycle (`start`/`connect`, `stop`) |
| Types | `src/infra/<name>/types.ts` | Integration-level types |
| Lifecycle | `src/index.ts` | Start after `server.start()`, stop in `shutdown()` before `flushSentry()` |
| HTTP module (optional) | `src/modules/<name>/` | `GET /<name>/status` + feature routes; service throws `status(503, "<Name> is disabled")` when off |
| Docker service (optional) | `docker/<name>/` + `docker-compose.yaml` | In-compose URL override in `docker/app/.env` |
| Tests | `__tests__/<name>.test.ts` | Run with the integration disabled (test env); assert the 503 envelope and status route |

## Kafka (`src/infra/kafka/`, `src/modules/kafka/`)

- `kafkajs` producer + consumer; `startKafka()` / `stopKafka()` in `src/index.ts`.
- Env: `KAFKA_ENABLED`, `KAFKA_BROKERS` (defaults to `localhost:9092` in dev), `KAFKA_CLIENT_ID`, `KAFKA_GROUP_ID`, `KAFKA_TOPIC`.
- Routes: `GET /kafka/status` (enabled flag + last consumed message), `POST /kafka/publish`.

## Redis (`src/infra/redis/`, `src/modules/redis/`)

- `ioredis`; `connectRedis()` / `stopRedis()` in `src/index.ts`.
- Env: `REDIS_ENABLED`, `REDIS_URL` (defaults to `redis://localhost:6379` in dev), `REDIS_USERNAME`, `REDIS_PASSWORD`.
- Routes: `GET /redis/status`, CRUD on `/redis` and `/redis/:key` (`?pattern=&limit=` on list, optional `ttlSeconds` on write).

## Resend (`src/infra/resend/`)

- Official `resend` SDK. **Infra-only** — no HTTP module; call `sendEmail()` from feature services.
- Lazy singleton in `client.ts`; no startup/shutdown hooks. `resetResendClient()` exists for tests only.
- Enabled when `RESEND_API_KEY` is set; always **disabled in test**; `RESEND_ENABLED=false` turns it off while keeping the key.
- `RESEND_FROM` is the default sender; per-send `from` overrides it.
- Each send needs `html` or `text` (or both). Build the body object after a runtime guard — do not pass `html: string | undefined` and `text: string | undefined` straight to `client.emails.send()`.
- Throws plain `Error` on failure; map to HTTP in the calling service with `status()`. Guard with `isResendEnabled()`.

```typescript
import { isResendEnabled, sendEmail } from "../../infra/resend";

if (isResendEnabled()) {
  await sendEmail({ to: user.email, subject: "Welcome", html: "<p>Welcome aboard!</p>" });
}
```

## Llama via Ollama (`src/infra/llama/`, `src/modules/llama/`)

- Plain `fetch` to Ollama's `/api/chat` (`stream: false`); no persistent connection, so no lifecycle hooks.
- Env: `LLAMA_ENABLED`, `LLAMA_URL` (defaults to `http://localhost:11434` in dev), `LLAMA_MODEL` (default `llama3.2`).
- `LlamaService.chat()` maps errors: disabled → 503, model not pulled yet → 503, other upstream errors → 502.
- Routes: `GET /llama/status`, `POST /llama/chat` (`{ "message": "..." }`).
- Docker: `docker compose up -d llama`; the container pulls the model on first start.
