---
paths:
  - "src/schedules/**/*.ts"
---

# Cron jobs

Read `docs/agents/cron.md`. Every job lives here, has a unique `name`, sets an explicit `timezone` for calendar patterns, and calls a service method from a thin `run`. Log with `logger`.
