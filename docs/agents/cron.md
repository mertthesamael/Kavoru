# Scheduled tasks (cron)

Read this when touching `src/schedules/`. Package: `@elysia/cron` (the imports below use that name, not `@elysiajs/cron`). Plugin docs: [elysiajs.com/plugins/cron](https://elysiajs.com/plugins/cron.html).

All cron jobs live in `src/schedules/index.ts` and are mounted on the root app via `.use(schedules)` in `src/server/index.ts`. Each job is its own `.use(cron({ ... }))` on the exported `schedules` instance:

```typescript
import Elysia from "elysia";
import { cron, Patterns } from "@elysia/cron";
import { SomeService } from "../modules/foo/service";

export const schedules = new Elysia().use(
  cron({
    name: "My Job",
    pattern: Patterns.everyDayAt("03:00"),
    timezone: "Europe/Istanbul",
    run: () => {
      void SomeService.runDailyTask();
    },
  }),
);
```

**Built-in examples:**

| Name | Pattern | Timezone | Notes |
| --- | --- | --- | --- |
| Daily Schedule | `Patterns.everyDayAt("00:00")` | `Europe/Istanbul` | Daily at midnight |
| Spesific Day Schedule | `Patterns.EVERY_1ST_DAY_OF_MONTH_AT_MIDNIGHT` | `UTC` | First day of month |
| Cron Example | `*/10 * * * * *` | server default | Every 10s — dev heartbeat only |

**Conventions:**

- Keep `run` thin: call a **service** static method; no business logic inline.
- Prefer `Patterns.*`; custom strings are 6-field with seconds (`second minute hour day month weekday`).
- Set `timezone` explicitly for calendar-based jobs.
- Give each job a unique `name`.
- Log start/finish/errors with `logger`, not `console.log`.
- Cron runs are not HTTP requests — they produce no route traces unless instrumented manually.
- Avoid sub-second or very frequent crons in production.
- Timers stop when `HttpServer.stop()` runs during graceful shutdown.
- Never define cron jobs inside feature `routes.ts` files.
