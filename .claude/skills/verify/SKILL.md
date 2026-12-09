---
name: verify
description: Run Kavoru's full verification pass — tests, typecheck, route listing, booting the dev server and exercising changed endpoints. Use before declaring a feature or fix done, or when the user asks to check, test or validate changes.
argument-hint: "[routes or areas to focus on]"
---

# Verify the current changes $ARGUMENTS

Work out what changed first: `git status` and `git diff --stat`. Then run every step that applies and report each result, including failures, with the relevant output.

1. **Tests:** `bun test`. On a failure, say whether it touches changed code. `__tests__/redis.test.ts` has been seen to flake on a millisecond `timestamp` mismatch; re-run once before treating that as real.
2. **Types:** `bun run typecheck`. Errors in changed files must be fixed. Name any pre-existing errors elsewhere, but don't fix them unasked.
3. **Routes:** `bun run routes:list`. Every new or changed route appears, and the endpoint table in AGENTS.md matches.
4. **Live check** for changed routes:
   - Start the server in the background with `bun run dev` (port 3131, or `PORT` from `.env`). Integrations without infrastructure log warnings; that is fine.
   - Request each changed route with `curl -s` and check the envelope: `success: true` + `data` below 400, `success: false` + `error` at 400 and above. Include one invalid-input request per validated route (expect 422).
   - Protected routes: get a token from `POST /signin` first.
   - Confirm `GET /help/json` includes the new paths.
   - Stop the server afterwards.
5. **Area checks.** Telemetry, Prisma or Docker changes: run the checks listed in the matching `docs/agents/` guide.
6. **Review:** run the `convention-reviewer` subagent on the diff and fix what it finds, or pass it on.

End with a short pass/fail table per step and anything you could not check (for example, no Docker or database available).
