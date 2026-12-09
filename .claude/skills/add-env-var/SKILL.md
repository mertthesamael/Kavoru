---
name: add-env-var
description: Add or change an environment variable in Kavoru's typed config (src/config/env.ts) and .env.example. Use whenever code needs a new setting, secret, URL, feature flag or tuning value.
argument-hint: <VAR_NAME> [type/default/purpose]
---

# Environment variable: $ARGUMENTS

All configuration flows through `src/config/env.ts`; nothing else reads `process.env` / `Bun.env` (except `prisma.config.ts`).

1. **Schema.** Add the key to `envSchema` with the tightest `t.*` type:
   - text: `t.String({ default })` or `t.Optional(t.String())`
   - numbers: `t.Numeric({ default, minimum, maximum })`
   - URLs with paths: `t.String({ format: "uri" })` — not `"url"`
   - enums: `t.Union([t.Literal(...)])`
   - integration on/off flags: `t.Optional(t.String())`, resolved with `resolveInfraEnabled()`
2. **Mapping.** Expose it from `loadEnv()`'s returned object under the right group (`server`, `database`, `<integration>`). Put derived defaults (dev-only fallbacks) in a small `resolve<Thing>()` helper like `resolveRedisUrl`.
3. **`.env.example`.** Add the variable under the matching section with a one-line comment; comment it out when optional. The after-edit hook warns if you forget.
4. **Docker.** If the in-compose value differs (hostnames such as `redis`, `kafka`), add it to `docker/app/.env`.
5. **Use it** via `config.env.<group>.<field>` from `src/config`.
6. **Never** write to or read the real `.env`. Tell the user which line to add to theirs if a value is required.
   **Production:** values come from the GitHub environment `prod` (secret if sensitive, else variable) with the same name; the deploy writes any `envSchema` key it finds there (`docs/agents/deploy.md`). Tell the user to add it there too if production needs it.
7. **Verify:** `bun test` (the test env must still parse), then `bun run typecheck`.
