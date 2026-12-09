---
paths:
  - "__tests__/**/*.ts"
---

# Tests

Read `docs/agents/testing.md`. Use `app.handle(new Request(...))` against `registerModules(new Elysia())`, build expected envelopes with `createResponse(value, path, statusCode)`. The clock is frozen for the run by `__tests__/setup.ts`, so timestamps always match.
