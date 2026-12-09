# Prisma

Read this when touching `prisma.config.ts` or anything under `src/infra/prisma/`.

- Config: `prisma.config.ts` reads `process.env.DATABASE_URL`. Do **not** import `src/config` there — the Prisma CLI runs in Node, where `Bun.env` is unavailable.
- Schema: `src/infra/prisma/schemas/` (multi-file). Add models with `kavoru repository <name>`.
- Repositories: `src/infra/prisma/repositories/` (CRUD + transaction examples from `kavoru repository <name>`).
- Client wrapper: `src/infra/prisma/client/index.ts` → `src/infra/prisma/generated/prisma/`.
- Seed: `src/infra/prisma/seed/index.ts` (`bun run seed`).
- Only `src/infra/prisma/generated/` is gitignored (and never hand-edited); schema and wrapper are committed.

**Host dev (schema-first):**

1. `docker compose up -d postgres` (or the full stack).
2. Copy `.env.example` → `.env` (`DATABASE_URL=postgresql://…@localhost:5432/…`).
3. Edit `src/infra/prisma/schemas/*.prisma`.
4. `bunx prisma generate` — the Claude Code after-edit hook runs this automatically when a `.prisma` file changes; `bun run dev` and the Docker build also run it.
5. `bunx --bun prisma db push` to sync the local database (or restart the Docker app, whose entrypoint pushes).

**Optional:** `bunx --bun prisma migrate dev --name <name>` for versioned migrations under `src/infra/prisma/migrations/` (deploy with `prisma migrate deploy`).

**Docker:** the build runs `prisma generate`; `docker/app/docker-entrypoint.sh` runs `prisma db push` once Postgres is healthy. Never `db pull` or `migrate dev` in the Dockerfile.
