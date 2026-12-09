---
paths:
  - "__tests__/**/*.ts"
---

# Tests

Read `docs/agents/testing.md`. Use `app.handle(new Request(...))` against `registerModules(new Elysia())`, build expected envelopes with `createResponse(value, path, statusCode)`, and take `timestamp` from the actual response so the comparison cannot flake.
