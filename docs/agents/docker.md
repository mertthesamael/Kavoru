# Docker

Read this when touching `docker-compose.yaml`, anything under `docker/`, or the app image build.

Orchestration lives at the project root; each service has its own folder under `docker/`:

```
docker-compose.yaml          # stack entry point (project root)
docker/
├── app/
│   ├── Dockerfile           # app image — build context is project root
│   ├── docker-entrypoint.sh # runs prisma db push, then starts ./server
│   └── .env                 # Docker-only overrides (loaded after root .env)
├── postgres/                # pins postgres:16-alpine; .env has POSTGRES_USER/PASSWORD/DB
├── kafka/                   # pins confluentinc/cp-kafka:7.6.1; .env has KRaft broker config
├── redis/                   # pins redis:7-alpine; entrypoint creates ACL user from REDIS_USERNAME/PASSWORD
├── llama/                   # Ollama; entrypoint pulls OLLAMA_MODEL (default llama3.2) on start; keep it equal to the app's LLAMA_MODEL (volume llama_data)
├── otel/                    # Bun + otel-dev sidecar
└── spotlight/               # pins ghcr.io/getsentry/spotlight:latest
```

**Env layering for `app`:** root `.env` (optional, copy from `.env.example`) → `docker/app/.env` (non-secret overrides such as `DATABASE_URL=postgresql://…@postgres:5432/…`, `KAFKA_BROKERS=kafka:9092`, `REDIS_URL=redis://redis:6379`, `REDIS_USERNAME` / `REDIS_PASSWORD`, `OTEL_EXPORTER_OTLP_ENDPOINT=http://otel:4318/v1/traces`, `SENTRY_SPOTLIGHT=http://spotlight:8969/stream`). Compose starts without a root `.env` (`required: false`). Files under `docker/<service>/` are infra config — safe to commit. In production each service reads only its `docker/<service>/.env` plus GitHub overrides in `docker/<service>/.env.prod` (no root `.env`); see [deploy.md](deploy.md).

| Service | Host port | In-compose URL (from `app`) |
| --- | --- | --- |
| `app` | `3131` (or `PORT`) | — |
| `postgres` | `5432` (or `POSTGRES_PORT`) | `postgres:5432` |
| `kafka` | `9094` (EXTERNAL) | `kafka:9092` |
| `redis` | `6379` (or `REDIS_PORT`) | `redis:6379` |
| `llama` | `11434` (or `LLAMA_PORT`) | `http://llama:11434` |
| `otel` | `4318` | `http://otel:4318/v1/traces` |
| `spotlight` | `8969` | `http://spotlight:8969/stream` |

- App build: `docker/app/Dockerfile` with `context: .` (needs `package.json`, `src/`, `prisma.config.ts`, etc.). The build runs `bun run build:docker` and `prisma generate`; **startup** (entrypoint) runs `prisma db push` once Postgres is healthy.
- The app image copies `bin/` + `scripts/link-cli.ts` before `bun install` (postinstall links `kavoru` to `/root/.bun/bin`), and the entrypoint re-runs `link-cli` so `kavoru module <name>` works inside the container.
- `app` `depends_on` includes `postgres` (healthcheck), `kafka` (started), and `redis` (healthcheck).
- Other services build from their own folder (`context: docker/<service>`).
- Host-only dev: run Postgres via compose (`docker compose up -d postgres`) or the full stack; run sidecars locally (`bun run otel:view`, `bun run sentry:spotlight`) instead of compose otel/spotlight when preferred.
- Do **not** run `prisma db pull` or `migrate dev` in the Dockerfile.

```bash
docker compose up --build          # full stack; app runs prisma db push on start
docker compose up -d postgres      # just the database for host dev
```
