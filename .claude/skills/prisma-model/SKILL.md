---
name: prisma-model
description: Add or change a Prisma model, repository and database schema in Kavoru (PostgreSQL, Prisma 7). Use when a feature needs persistence, a new table, relation or field.
argument-hint: <model-name> [fields]
---

# Prisma model: $ARGUMENTS

Read `docs/agents/prisma.md`.

1. **Scaffold** a new model with the CLI:
   ```bash
   ./kavoru repository <name>
   ```
   It creates `src/infra/prisma/schemas/<name>.prisma`, `src/infra/prisma/repositories/<name>.ts` and runs `prisma generate`. For a change to an existing model, edit its `.prisma` file directly.
2. **Model the fields** the user described in the `.prisma` file. Run `bunx prisma format` and `bunx prisma validate`. The after-edit hook re-runs `prisma generate` on every save.
3. **Repository.** Keep queries in the repository; services call repositories, routes never touch the Prisma client. Use transactions for multi-write operations (see the scaffolded example).
4. **Database sync** is the user's call because it changes their local database: ask before running `bunx --bun prisma db push`, or `bunx --bun prisma migrate dev --name <name>` if they use migrations. It needs Postgres running (`docker compose up -d postgres`) and `DATABASE_URL` in their `.env`.
5. **Wire it** into a module service (`/new-module` if it needs routes). Map "not found" to `status(404, …)` and unique-constraint violations to `status(409, …)`.
6. **Tests.** Tests run without a database, so unit-test service logic with the repository stubbed, and keep HTTP tests to paths that do not hit Postgres.
7. **Verify:** `bun run typecheck` and `bun test`.
