---
name: add-cron-job
description: Add a scheduled/background/recurring job to Kavoru using @elysiajs/cron in src/schedules/index.ts. Use for nightly cleanups, periodic syncs, reminders, digests or any timed task.
argument-hint: <job-name> [schedule and what it does]
---

# Scheduled job: $ARGUMENTS

Read `docs/agents/cron.md`.

1. **Logic first.** Put the work in a static service method (`src/modules/<feature>/service.ts`, or the infra facade). It must be safe to run twice and must log failures with `logger` rather than throw unhandled.
2. **Schedule.** Add one `.use(cron({ name, pattern, timezone, run }))` to `schedules` in `src/schedules/index.ts`:
   - unique, human-readable `name`
   - `Patterns.*` where one fits; otherwise a 6-field string (`sec min hour day month weekday`)
   - explicit `timezone` for anything calendar-based — ask the user if it is unclear
   - `run: () => { void Service.method(); }` — nothing else inline
3. **Tests.** Unit-test the service method in `__tests__/` (no need to wait on cron timers).
4. **Docs.** Add a row to the jobs table in `docs/agents/cron.md`.
5. **Verify:** `bun test`, `bun run typecheck`. For a quick live check, temporarily use a seconds-level pattern under `bun run dev`, confirm the log line, then restore the real pattern.
