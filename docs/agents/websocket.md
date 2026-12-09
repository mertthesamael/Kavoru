# WebSocket

Read this when adding or changing `.ws()` routes. Reference module: `src/modules/realtime/`. See also the [Elysia WebSocket docs](https://elysiajs.com/patterns/websocket.html).

- Keep `.ws()` handlers in `modules/<feature>/routes.ts` next to the feature's HTTP routes.
- Validate frames with `body`, `query`, `params` — schemas live in `src/models/schemas/` like HTTP ones.
- **Do not** return data from `message`/`open`/`close` expecting the HTTP envelope. Send with `ws.send()`.
- Keep lifecycle hooks thin: call static service methods with only what they need (`ws`, parsed message, `ws.data.query`).
- Always `unregister` clients in `close` (and on errors) so registries do not leak. No unbounded in-memory message history.
- Bun WebSocket tuning is on the root app in `src/server/index.ts` (`websocket: { idleTimeout: 120 }`).

```typescript
// src/modules/realtime/routes.ts
import Elysia from "elysia";
import { wsMessageSchema, wsQuerySchema } from "../../models/schemas/realtime";
import { RealtimeService } from "./service";

export default new Elysia({ name: "realtime", prefix: "/realtime", tags: ["WebSocket"] })
  .get("/stats", () => RealtimeService.stats())
  .ws("/ws", {
    body: wsMessageSchema,
    query: wsQuerySchema,
    open(ws) {
      RealtimeService.register(ws, ws.data.query.room);
    },
    message(ws, { message }) {
      RealtimeService.handleMessage(ws, message, ws.data.query.room);
    },
    close(ws) {
      RealtimeService.unregister(ws);
    },
  });
```

**Testing:** cover WebSocket behaviour with service unit tests (`RealtimeService` in `__tests__/realtime.test.ts`); HTTP helpers such as `GET /realtime/stats` go through `app.handle`.

**Manual check:** `bun run dev`, connect to `ws://localhost:3131/realtime/ws?room=lobby`, send `{"message":"ping"}`.
