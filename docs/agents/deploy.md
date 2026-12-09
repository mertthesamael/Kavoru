# Deploy (GitHub Actions → VM)

Read this when touching `.github/workflows/deploy.yml`, `docker-compose.deploy.yml`, or anything about how the app reaches production.

## Pipeline

`.github/workflows/deploy.yml` runs on a push to `master` that touches app, Docker or build files, and on manual dispatch.

| Job | What it does |
| --- | --- |
| `verify` | `bun install --frozen-lockfile` → `prisma generate` → `bun test` → `prisma db push` against a CI Postgres → `bun run build:docker` → boots `./server` with `NODE_ENV=production` and waits for `GET /healthz` |
| `build-and-push` | Builds `docker/app/Dockerfile` (context `.`) and pushes `ghcr.io/<owner>/kavoru:<sha>` and `:latest`, with GHA layer cache |
| `deploy` | Render per-service env overrides from the `prod` environment's secrets and variables, then SSH to the VM (one deploy at a time): fast-forward the checkout, write the overrides, pull `:<sha>`, start the infra the app is configured to use, recreate only `app`, check `/healthz`, roll back to the previous image on failure |

`docker-compose.deploy.yml` overrides `app` to run `APP_IMAGE` instead of building, removes the `./src` bind mount, sets `NODE_ENV=production` and turns Spotlight off. It also points every service at its own env files only (below); the root `.env` is not used in production. It uses `!reset` / `!override`, so the VM needs Docker Compose v2.24+.

## Production env: per-service defaults, GitHub overrides

Each service's env is managed in its own committed file, `docker/<service>/.env`: those are the defaults. Production values live as secrets or variables on the GitHub environment `prod`, under the same names. On each deploy, `scripts/render-prod-env.ts` writes `docker/<service>/.env.prod` on the VM with every GitHub value whose name appears in that service's `.env`, and compose loads it after the committed file:

| Set in GitHub? | Value the service gets |
| --- | --- |
| yes (secret or variable) | the GitHub value (a secret beats a variable of the same name) |
| yes, but empty | empty, which switches a default off (e.g. `OTEL_EXPORTER_OTLP_ENDPOINT`) |
| no | the default from `docker/<service>/.env` |

- **Routing is by name.** `POSTGRES_PASSWORD` reaches `postgres` because `docker/postgres/.env` lists it. A name listed in several files reaches all of them: `REDIS_PASSWORD` goes to both `app` and `redis`, so they stay in sync.
- **The app also accepts every `envSchema` key** (`src/config/env.ts`), so secrets such as `JWT_SECRET` or `SENTRY_DSN` need no placeholder line in `docker/app/.env`.
- **To make a new value overridable** for another service, add its default line to that service's `docker/<service>/.env`.
- **Names no service reads** (`VM_HOST`, `DEPLOY_PATH`, `GITHUB_TOKEN`, ...) are never written, so deploy secrets stay off the VM.
- Each deploy replaces every `.env.prod`, so removing a value from GitHub brings the default back. The files are mode 600 and git-ignored.
- The deploy fails before touching the VM if the app's `JWT_SECRET` (from GitHub, else `docker/app/.env`) is missing or still the default.
- Values are masked in logs and travel as one base64 tarball over the SSH session; the script prints only key names.
- Postgres reads `POSTGRES_*` only when its data volume is first created. To change the password of an existing database, run `ALTER USER` in Postgres, then update `POSTGRES_PASSWORD` and `DATABASE_URL` together.

## Which infra gets started

The deploy recreates only `app` (`--no-deps`), so it first starts the services the app depends on. By default it works them out: `scripts/deploy-services.ts` reads the merged compose config (`docker/app/.env` + `docker/app/.env.prod` + the deploy override) and picks every service whose name or `hostname` the app's env points at, such as `DATABASE_URL=…@postgres:5432` → `postgres` or `KAFKA_BROKERS=kafka:9092` → `kafka`. It skips any service with `<SERVICE>_ENABLED=false`. It runs with Bun from the freshly pulled image, so the VM needs nothing extra, and it prints only service names, never env values.

To change what starts, change the app's config in GitHub: set a URL variable to empty (`LLAMA_URL`, `OTEL_EXPORTER_OTLP_ENDPOINT`) or set `<SERVICE>_ENABLED` to `false`. With only the committed defaults, the app points at postgres, redis, kafka, llama and otel, so all of those start. Set the `DEPLOY_SERVICES` variable only to force an exact list.

## Caddy (reverse proxy)

Caddy depends on the app, so it is never part of the infra started before it. Once the new release passes `/healthz`, the deploy runs `compose up -d --no-deps caddy` (a no-op when it already runs unchanged) and `caddy reload`, so Caddyfile edits ship with the release. A failed reload keeps the previous config and does not fail the deploy; it shows as a warning on the run. Certificates live in the `caddy_data` volume; don't delete it, or Let's Encrypt rate limits may bite.

## One-time setup

**VM**

1. Install Docker Engine with the Compose plugin (v2.24+); the SSH user must be able to run `docker` (in the `docker` group).
2. Clone the repository to the deploy path (default `/opt/kavoru`, or set `DEPLOY_PATH`). The workflow fetches with the run's token, so the clone itself can be anonymous for a public repo; for a private repo clone once with a deploy key or token.
3. Nothing else: env overrides are written by the deploy. Keep Postgres and Redis ports closed with a firewall, since compose publishes them on the host.
4. Caddy: open ports 80 and 443 (TCP, and UDP 443 for HTTP/3), point `DOMAIN`'s DNS at the VM, and set the `DOMAIN` variable. Close 3131 on the firewall once traffic goes through Caddy.

**GitHub** (Settings → Environments → `prod`)

| Name | Kind | Required | Notes |
| --- | --- | --- | --- |
| `VM_HOST` | secret | yes | Hostname or IP |
| `VM_USER` | secret | yes | SSH user |
| `VM_SSH_KEY` | secret | one of | Private key (preferred) |
| `VM_PASSWORD` | secret | one of | Used only when no key is set |
| `VM_PORT` | secret | no | Default `22` |
| `DEPLOY_PATH` | variable | no | Default `/opt/kavoru` |
| `DEPLOY_SERVICES` | variable | no | Override for the infra started before the app (e.g. `postgres redis`). Leave unset to detect it |
| `JWT_SECRET` | secret | yes | Long random string |
| `POSTGRES_PASSWORD` | secret | recommended | Overrides `docker/postgres/.env`. Set `DATABASE_URL` (secret) with the same password; optionally `POSTGRES_USER` / `POSTGRES_DB` |
| `REDIS_PASSWORD` | secret | recommended | Used by both Redis and the app; optionally `REDIS_USERNAME` |
| `DOMAIN` | variable | with Caddy | Hostname Caddy gets a certificate for up front (overrides `docker/caddy/.env`) |
| `CADDY_ALLOWED_DOMAINS` | variable | no | Extra hostnames approved for on-demand certificates (`a.com,*.customers.a.com`); unset refuses all |
| any key from a `docker/<service>/.env`, or any `envSchema` key | secret or variable | no | e.g. `SENTRY_DSN` (secret), `OLLAMA_MODEL` (variable, llama), `OTEL_EXPORTER_OTLP_ENDPOINT` (variable, empty to disable) |

Add required reviewers to the `prod` environment if deploys should wait for approval.

## Rules

- The image is the unit of release: never build on the VM or bind-mount `src/` in production.
- The deploy pulls by commit SHA, not `:latest`, so a run always ships what it tested.
- The app container runs `prisma db push` on start (`docker/app/docker-entrypoint.sh`). Destructive schema changes need a manual plan before merging.
- `GITHUB_TOKEN` is passed to the VM only for the fetch and the GHCR pull, and the script logs out of GHCR afterwards; it expires when the job ends.
- Keep the `paths:` filter in step with the files the image or compose stack depends on.
- Roll back by hand: re-run an older successful run's `deploy` job, or on the VM `APP_IMAGE=ghcr.io/<owner>/kavoru:<sha> docker compose -f docker-compose.yaml -f docker-compose.deploy.yml up -d --no-build --no-deps app`.
