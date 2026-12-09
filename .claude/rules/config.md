---
paths:
  - "src/config/**/*.ts"
  - ".env.example"
---

# Configuration

- Add a variable in three places: `envSchema`, the returned config object in `loadEnv()`, and `.env.example` (commented out if optional). `/add-env-var` walks through it.
- Use `format: "uri"` for endpoint values; give defaults in the schema, not at call sites.
- Integration flags go through `resolveInfraEnabled()` so they stay off in `test`.
- Never read or print the real `.env`.
