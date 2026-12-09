# Testing

Tests use **Bun's built-in runner** (`bun:test`). Files live in `__tests__/` with the `*.test.ts` suffix. Run `bun test` (all) or `bun test __tests__/<file>.test.ts` (one file).

In the test env, Kafka, Redis, Llama, Resend and Sentry are all disabled by `src/config/env.ts`, so tests never need running infrastructure.

## Conventions

- Test HTTP behaviour with `app.handle(new Request(...))` — no listening server.
- Build the app with `registerModules(new Elysia())` for route + middleware integration tests.
- Assert the **API envelope** with `createResponse` from `src/middleware/response.ts`, always passing `statusCode` as the third argument.
- For POST/PUT/PATCH with JSON bodies, set `Content-Type: application/json`.
- Prefer testing services in isolation (static methods) when the logic does not need Elysia context.
- Add tests when changing routes, envelope behaviour, auth flows, CLI scripts or integrations.
- Envelopes include a `timestamp`; when comparing against `createResponse(...)`, build the expected value from the response you got, or compare fields other than `timestamp`, so the test does not flake on a millisecond boundary.

```typescript
import { describe, expect, it } from "bun:test";
import { Elysia } from "elysia";
import { registerModules } from "../src/modules";
import { createResponse } from "../src/middleware/response";

describe("My Feature", () => {
  it("returns success envelope", async () => {
    const app = registerModules(new Elysia());
    const response = await app
      .handle(new Request("http://localhost/my-route"))
      .then((res) => res.json());

    expect(response).toEqual({
      ...createResponse({ id: 1 }, "/my-route", 200),
      timestamp: response.timestamp,
    });
  });
});
```

## Existing suites

| File | Covers |
| --- | --- |
| `controller.test.ts` | `/healthz`, 404 envelope, JSON echo |
| `kafka.test.ts`, `redis.test.ts`, `llama.test.ts` | Integration modules while disabled (status + 503 envelopes) |
| `realtime.test.ts` | `RealtimeService` + `/realtime/stats` |
| `bun-otlp-exporter.test.ts`, `sentry.test.ts` | Telemetry export shaping, Sentry wiring |
| `generate-module.test.ts`, `generate-repository.test.ts`, `kavoru-cli.test.ts`, `link-cli.test.ts` | Project CLI and scaffolders |
